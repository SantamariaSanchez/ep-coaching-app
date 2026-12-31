"use server";
import { requireOwnClientOrSelf } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { revalidatePath } from "next/cache";
import type { ClientIntakeInput } from "@/utils/client-intake";
import { notifyUser } from "@/lib/notify";
import { sanitizePeriodInput } from "@/lib/period-input";
import { todayInParis } from "@/lib/dates";
import { stripProtected } from "@/lib/safe-row";

export async function saveClientIntake(
  clientId: string,
  data: ClientIntakeInput
): Promise<{ error?: string }> {
  const guard = await requireOwnClientOrSelf(clientId);
  if (!guard.ok) return { error: guard.error };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("client_intake")
    .upsert({ ...stripProtected(data), client_id: clientId, updated_at: new Date().toISOString() }, { onConflict: "client_id" });

  if (error) return { error: "Impossible d'enregistrer la fiche. Réessaie." };

  // clientId est parfois l'id du coach lui-meme (fiche perso, voir
  // /dashboard/coach/profile) — les deux chemins sont revalidated sans
  // savoir lequel s'applique, l'autre est un no-op.
  revalidatePath(`/dashboard/coach/clients/${clientId}`);
  revalidatePath("/dashboard/coach/profile");
  return {};
}

// L'objectif de pas quotidien est desormais fixe par le coach depuis la
// fiche client (le client ne peut plus le modifier lui-meme, voir
// StepsClient/steps page) — admin bypass RLS car step_settings n'autorise
// en ecriture que auth.uid() = client_id.
export async function updateClientStepGoal(
  clientId: string,
  dailyGoal: number
): Promise<{ error?: string }> {
  const guard = await requireOwnClientOrSelf(clientId);
  if (!guard.ok) return { error: guard.error };
  if (dailyGoal <= 0) return { error: "Objectif invalide." };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("step_settings")
    .upsert({ client_id: clientId, daily_goal: dailyGoal, updated_at: new Date().toISOString() });

  if (error) return { error: "Impossible d'enregistrer l'objectif de pas. Réessaie." };

  revalidatePath(`/dashboard/coach/clients/${clientId}`);
  revalidatePath("/dashboard/client/steps");
  return {};
}

// Relance manuelle, bouton "Renvoyer une notification" affiché tant que la
// fiche du client est vide (voir IntakeWaitingState dans ClientProfileTabs).
export async function sendIntakeReminder(clientId: string): Promise<{ error?: string }> {
  const guard = await requireOwnClientOrSelf(clientId);
  if (!guard.ok) return { error: guard.error };

  await notifyUser(clientId, {
    type: "intake_required",
    title: "📋 Ta fiche client t'attend",
    body: "Prends 10 minutes pour remplir ton questionnaire d'onboarding, indispensable pour ton programme sur mesure.",
    url: "/onboarding/intake",
    senderId: guard.userId,
  });

  return {};
}

export async function addPeriodLog(
  clientId: string,
  data: { start_date: string; end_date: string | null; flow: string | null; symptoms: string[]; notes: string | null }
): Promise<{ error?: string; id?: string }> {
  const guard = await requireOwnClientOrSelf(clientId);
  if (!guard.ok) return { error: guard.error };

  const clean = sanitizePeriodInput(data, todayInParis());
  if (!clean.ok) return { error: clean.error };

  const supabase = createAdminClient();
  const { data: row, error } = await supabase
    .from("period_logs")
    .insert({ ...clean.value, client_id: clientId })
    .select()
    .single();

  if (error || !row) return { error: "Impossible d'enregistrer ce cycle. Réessaie." };

  revalidatePath(`/dashboard/coach/clients/${clientId}`);
  return { id: row.id };
}

export async function deletePeriodLog(clientId: string, logId: string): Promise<{ error?: string }> {
  const guard = await requireOwnClientOrSelf(clientId);
  if (!guard.ok) return { error: guard.error };

  const supabase = createAdminClient();
  const { error } = await supabase.from("period_logs").delete().eq("id", logId).eq("client_id", clientId);

  if (error) return { error: "Impossible de supprimer ce cycle. Réessaie." };

  revalidatePath(`/dashboard/coach/clients/${clientId}`);
  return {};
}
