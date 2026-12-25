"use server";

import { createServerSupabase } from "@/lib/supabase-server";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth-guards";
import { getProfile, isSubscribed } from "@/utils/auth";
import { getCoachForClient, alreadyNotifiedToday } from "@/utils/insert-notification";
import { notifyUser } from "@/lib/notify";
import { createAdminClient } from "@/lib/supabase-admin";
import { todayInParis, isWithinBilanBackfillWindow } from "@/lib/dates";
import { checkRateLimit } from "@/lib/rate-limit";
import { getStepsSyncStatus, type StepsSyncStatus } from "@/utils/steps";
import { hashStepsToken, isMissingTable, isWellFormedStepsToken, MAX_STEPS, newStepsToken, tokenHint, upsertStepTotal } from "@/lib/steps-sync";
import { after } from "next/server";
import { frNumber } from "@/lib/fr-number";

// Les pas sont suivis côté client (/dashboard/client/steps) comme côté coach
// pour lui-même (/dashboard/coach/moi/steps), d'où requireAuth() plutôt qu'un
// guard de rôle. Le guard applique aussi la 2FA quand le compte l'a activée,
// ce que l'ancien getUser() maison ne faisait pas.
export async function updateStepGoal(dailyGoal: number): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const userId = guard.userId;
  if (dailyGoal <= 0) return { error: "Objectif invalide." };

  try {
    const supabase = await createServerSupabase();
    const { error } = await supabase
      .from("step_settings")
      .upsert({ client_id: userId, daily_goal: dailyGoal, updated_at: new Date().toISOString() });
    if (error) return { error: "Erreur lors de la sauvegarde." };
    revalidatePath("/dashboard/client/steps");
    revalidatePath("/dashboard/coach/moi/steps");
    return {};
  } catch (e) {
    console.error("updateStepGoal error:", e);
    return { error: "Erreur inattendue." };
  }
}

export async function addRoutineItem(
  label: string,
  timeLabel: string
): Promise<{ error?: string; id?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const userId = guard.userId;
  if (!label.trim()) return { error: "Le libellé est requis." };

  try {
    const supabase = await createServerSupabase();
    const { count } = await supabase
      .from("step_routine_items")
      .select("id", { count: "exact", head: true })
      .eq("client_id", userId);

    const { data, error } = await supabase
      .from("step_routine_items")
      .insert({ client_id: userId, label: label.trim(), time_label: timeLabel.trim() || null, position: count ?? 0 })
      .select("id")
      .single();

    if (error) return { error: "Erreur lors de l'ajout." };
    revalidatePath("/dashboard/client/steps");
    revalidatePath("/dashboard/coach/moi/steps");
    return { id: data.id };
  } catch (e) {
    console.error("addRoutineItem error:", e);
    return { error: "Erreur inattendue." };
  }
}

export async function deleteRoutineItem(id: string): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const userId = guard.userId;

  try {
    const supabase = await createServerSupabase();
    const { error } = await supabase
      .from("step_routine_items")
      .delete()
      .eq("id", id)
      .eq("client_id", userId);
    if (error) return { error: "Erreur lors de la suppression." };
    revalidatePath("/dashboard/client/steps");
    revalidatePath("/dashboard/coach/moi/steps");
    return {};
  } catch (e) {
    console.error("deleteRoutineItem error:", e);
    return { error: "Erreur inattendue." };
  }
}

export async function logSteps(
  logDate: string,
  stepsActual: number,
  completedItems: string[]
): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const userId = guard.userId;

  try {
    const supabase = await createServerSupabase();
    const { error } = await supabase
      .from("step_logs")
      .upsert(
        { client_id: userId, log_date: logDate, steps_actual: Math.max(0, stepsActual), completed_items: completedItems },
        { onConflict: "client_id,log_date" }
      );
    if (error) return { error: "Erreur lors de l'enregistrement." };
    revalidatePath("/dashboard/client/steps");
    revalidatePath("/dashboard/coach/moi/steps");

    // Fire-and-forget — un client qui remonte au-dessus de son objectif (ex.
    // en éditant son chiffre plus tard dans la journée) ne doit pas relancer
    // une notification, d'où le garde-fou "une fois par jour".
    after(() => notifyCoachIfGoalReached(userId, logDate, stepsActual).catch(() => {}));

    return {};
  } catch (e) {
    console.error("logSteps error:", e);
    return { error: "Erreur inattendue." };
  }
}

// Réservé aux clients coachés — voir la même remarque dans
// app/dashboard/client/nutrition/actions.ts. Un coach qui logue ses propres
// pas (page Moi > Pas) n'a normalement pas de coach_id, donc getCoachForClient
// renvoie null et ce garde ne fait rien : pas d'auto-notification.
async function notifyCoachIfGoalReached(clientId: string, logDate: string, stepsActual: number): Promise<void> {
  const profile = await getProfile(clientId);
  if (!isSubscribed(profile)) return;

  const coach = await getCoachForClient(clientId);
  if (!coach) return;

  if (await alreadyNotifiedToday(coach.id, "steps_goal_reached", clientId)) return;

  const supabase = await createServerSupabase();
  const { data: settings } = await supabase
    .from("step_settings")
    .select("daily_goal")
    .eq("client_id", clientId)
    .maybeSingle();

  const goal = (settings as { daily_goal: number | null } | null)?.daily_goal;
  if (!goal || goal <= 0 || stepsActual < goal) return;

  const clientName = profile?.full_name ?? "Un client";
  await notifyUser(coach.id, {
    type: "steps_goal_reached",
    title: "🚶 Objectif de pas atteint",
    body: `${clientName} a atteint son objectif de pas le ${logDate} (${frNumber(stepsActual)} pas).`,
    // Pas de vue pas-à-pas dédiée côté coach pour l'instant (le suivi des
    // pas est aujourd'hui self-serve côté client) — on renvoie vers la
    // fiche client, la destination la plus utile disponible.
    url: `/dashboard/coach/clients/${clientId}`,
    senderId: clientId,
  });
}

// Transforme une habitude de routine en rappel push quotidien, en un tap —
// même table et même cron que "Mes rappels" (app/api/cron/send-reminders),
// aucune nouvelle infra. Utilisable par n'importe quel rôle (requireAuth,
// comme le reste de ce fichier) : "Mes rappels" existe désormais aussi côté
// coach (app/dashboard/coach/moi/reminders, ajouté après avoir constaté que
// le bouton de ce fichier ne s'affichait jamais côté coach faute de page —
// voir components/steps/StepsClient.tsx, createReminderFromRoutine optionnel).
export async function createReminderFromRoutine(label: string, time: string): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  if (!label.trim() || !time) return { error: "Rappel invalide." };

  try {
    const supabase = await createServerSupabase();
    const { error } = await supabase.from("reminders").insert({
      client_id: guard.userId,
      label: `🚶 ${label.trim()}`,
      time,
      days: ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"],
    });
    if (error) return { error: "Erreur lors de la création du rappel." };
    revalidatePath("/dashboard/client/reminders");
    revalidatePath("/dashboard/coach/moi/reminders");
    return {};
  } catch (e) {
    console.error("createReminderFromRoutine error:", e);
    return { error: "Erreur inattendue." };
  }
}

// ── Synchro automatique (2026-10-14) ─────────────────────────────────────
// Retour direct du fondateur : « l'onglet steps met de la friction, c'est un
// truc à remplir qui est chiant ». Une clé personnelle permet à un Raccourci
// iOS (Santé) ou à une appli Android (Health Connect) d'envoyer le total du
// jour tout seul, voir app/api/steps/ingest/route.ts.

function revalidateSteps() {
  revalidatePath("/dashboard/client/steps");
  revalidatePath("/dashboard/coach/moi/steps");
  revalidatePath("/dashboard/client/steps/synchro");
  revalidatePath("/dashboard/coach/moi/steps/synchro");
}

/** Crée (ou remplace) la clé de synchro. La clé en clair n'est renvoyée qu'ici, une seule fois. */
export async function createStepsSyncToken(): Promise<{ error?: string; token?: string; status?: StepsSyncStatus }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const limit = await checkRateLimit(`steps-token:${guard.userId}`, 10, 3600);
  if (!limit.allowed) return { error: "Trop de clés créées d'un coup. Réessaie dans un moment." };

  const token = newStepsToken();
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("step_sync_tokens").upsert(
      { user_id: guard.userId, token_hash: hashStepsToken(token), token_hint: tokenHint(token), created_at: new Date().toISOString(), last_used_at: null, last_source: null },
      { onConflict: "user_id" }
    );
    if (error) {
      if (isMissingTable(error)) return { error: "La synchro automatique n'est pas encore activée. Réessaie un peu plus tard." };
      console.error("createStepsSyncToken error:", error);
      return { error: "Impossible de créer ta clé, réessaie." };
    }
    revalidateSteps();
    return { token, status: await getStepsSyncStatus(guard.userId) };
  } catch (e) {
    console.error("createStepsSyncToken error:", e);
    return { error: "Erreur inattendue." };
  }
}

/**
 * Relie l'appli Android : la clé est née sur le téléphone, on n'en garde que
 * l'empreinte. Toujours après un toucher sur « Relier », jamais tout seul.
 */
export async function linkPhone(token: string): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  if (!isWellFormedStepsToken(token)) return { error: "Relance la connexion depuis l'appli." };
  if (!(await checkRateLimit(`steps-token:${guard.userId}`, 10, 3600)).allowed) return { error: "Réessaie dans un moment." };
  const { error } = await createAdminClient().from("step_sync_tokens").upsert(
    { user_id: guard.userId, token_hash: hashStepsToken(token), token_hint: tokenHint(token), created_at: new Date().toISOString(), last_used_at: null, last_source: "android" },
    { onConflict: "user_id" }
  );
  if (error) return { error: "Impossible de relier ce téléphone, réessaie." };
  revalidateSteps();
  revalidatePath("/dashboard/client/applis");
  revalidatePath("/dashboard/coach/moi/applis");
  return {};
}

/** Supprime la clé : le raccourci ou l'appli qui l'utilise est aussitôt refusé. */
export async function revokeStepsSyncToken(): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("step_sync_tokens").delete().eq("user_id", guard.userId);
    if (error && !isMissingTable(error)) return { error: "Impossible de supprimer ta clé, réessaie." };
    revalidateSteps();
    return {};
  } catch (e) {
    console.error("revokeStepsSyncToken error:", e);
    return { error: "Erreur inattendue." };
  }
}

/** Total du jour tel qu'il est en base, pour afficher une synchro arrivée pendant que la page est ouverte. */
export async function getTodayStepsLive(): Promise<{ steps: number | null; source: string | null; syncedAt: string | null }> {
  const guard = await requireAuth();
  if (!guard.ok) return { steps: null, source: null, syncedAt: null };
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("step_logs")
      .select("*")
      .eq("client_id", guard.userId)
      .eq("log_date", todayInParis())
      .maybeSingle();
    if (error || !data) return { steps: null, source: null, syncedAt: null };
    const row = data as { steps_actual: number; source?: string | null; synced_at?: string | null };
    return { steps: row.steps_actual, source: row.source ?? null, syncedAt: row.synced_at ?? null };
  } catch {
    return { steps: null, source: null, syncedAt: null };
  }
}

/** Saisie rapide (+1000, ou un total tapé) : écrit le nouveau total du jour, routine conservée. */
export async function setManualStepsTotal(logDate: string, total: number): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(logDate) || !isWithinBilanBackfillWindow(logDate)) return { error: "Date invalide." };
  if (!Number.isFinite(total) || total < 0 || total > MAX_STEPS) return { error: "Nombre de pas invalide." };
  try {
    const admin = createAdminClient();
    const res = await upsertStepTotal(admin, guard.userId, logDate, Math.round(total), "manuel");
    if (res.error) return { error: "Erreur lors de l'enregistrement." };
    revalidateSteps();
    after(() => notifyCoachIfGoalReached(guard.userId, logDate, Math.round(total)).catch(() => {}));
    return {};
  } catch (e) {
    console.error("setManualStepsTotal error:", e);
    return { error: "Erreur inattendue." };
  }
}
