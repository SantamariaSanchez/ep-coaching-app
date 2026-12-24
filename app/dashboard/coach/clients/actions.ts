"use server";
import { requireOwnClient } from "@/lib/auth-guards";

import { createAdminClient } from "@/lib/supabase-admin";
import { revalidatePath } from "next/cache";
import { startCalibrationPhase, endCoachingPhaseTracking } from "@/lib/coaching-phase";
import { startEngagement } from "@/lib/engagement-server";
import { notifyUser } from "@/lib/notify";
import { getClientIntake, intakeComplete } from "@/utils/client-intake";
import { notifyAdmin } from "@/lib/admin-notify";
import { escapeHtml } from "@/lib/sanitize";
import { after } from "next/server";

// Activer/désactiver le coaching individuel d'un client manuellement, avec
// plan/échéance/note optionnels journalisés dans subscription_events. Le
// webhook Stripe (app/api/webhooks/stripe/route.ts) sait mettre à jour ce
// même champ, mais rien dans l'app ne crée jamais de Checkout Session avec
// le client_reference_id attendu — en pratique un client ne peut donc devenir
// "actif" que si le coach l'active ici lui-même (paiement réglé par ailleurs :
// virement, espèces, lien Stripe envoyé à la main...).
export async function setClientSubscriptionStatus(
  clientId: string,
  status: "free" | "active" | "canceled",
  options?: { plan?: string | null; nextBillingDate?: string | null; note?: string | null }
): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireOwnClient(clientId);
  if (!guard.ok) return { error: guard.error };

  const admin = createAdminClient();

  // Statut avant écriture — nécessaire pour ne déclencher le calibrage que
  // sur une vraie transition vers "active" (pas un simple ré-enregistrement
  // du plan alors que le client est déjà actif).
  const { data: before } = await admin
    .from("profiles")
    .select("subscription_status")
    .eq("id", clientId)
    .maybeSingle();
  const wasActive = before?.subscription_status === "active";

  const { error } = await admin
    .from("profiles")
    .update({
      subscription_status: status,
      ...(options?.plan !== undefined ? { subscription_plan: options.plan } : {}),
      ...(options?.nextBillingDate !== undefined ? { next_billing_date: options.nextBillingDate } : {}),
    })
    .eq("id", clientId);

  if (error) return { error: error.message };

  await admin.from("subscription_events").insert({
    client_id: clientId,
    changed_by: guard.userId,
    status,
    plan: options?.plan ?? null,
    next_billing_date: options?.nextBillingDate || null,
    note: options?.note?.trim() || null,
  });

  // Phase de coaching : jamais pour un membre gratuit, toujours en
  // "calibrage" au tout début d'un coaching payant (voir lib/coaching-phase.ts).
  if (!wasActive && status === "active") {
    await startCalibrationPhase(clientId, guard.userId);
    await startEngagement(clientId, guard.userId);

    // Le client remplit lui-même sa fiche via le questionnaire d'onboarding
    // (voir /onboarding/intake) — le coach ne la voit/modifie qu'une fois
    // remplie (voir ClientProfileTabs). On ne le notifie que s'il n'a pas
    // déjà une fiche (ex. réactivation après une pause, déjà rempli avant).
    const existingIntake = await getClientIntake(clientId);
    if (!intakeComplete(existingIntake)) {
      await notifyUser(clientId, {
        type: "intake_required",
        title: "🎉 Ton coaching est activé !",
        body: "Remplis ton questionnaire d'onboarding (10 min) pour que ton coach puisse te construire un programme sur mesure.",
        url: "/onboarding/intake",
        senderId: guard.userId,
      });
    }
  } else if (wasActive && status !== "active") {
    await endCoachingPhaseTracking(clientId, guard.userId);
  }

  // Le fondateur suit en direct les clients que les coachs ajoutent ou
  // retirent de leur coaching (ses propres clients ne le notifient pas).
  if (wasActive !== (status === "active")) {
    const { data: people } = await admin.from("profiles").select("id, full_name, email, is_platform_owner").in("id", [clientId, guard.userId]);
    const coach = people?.find((p) => p.id === guard.userId);
    const client = people?.find((p) => p.id === clientId);
    if (coach && !coach.is_platform_owner) {
      const coachName = escapeHtml(coach.full_name ?? coach.email ?? "Un coach");
      const clientName = escapeHtml(client?.full_name ?? client?.email ?? "un client");
      void notifyAdmin(
        status === "active" ? `${coach.full_name ?? "Un coach"} a ajouté un client en coaching` : `${coach.full_name ?? "Un coach"} a arrêté un coaching`,
        [
          `<strong>${coachName}</strong> ${status === "active" ? "a activé le coaching de" : "a arrêté le coaching de"} <strong>${clientName}</strong>`,
          options?.plan ? `Formule : ${escapeHtml(options.plan)}` : "",
          options?.note?.trim() ? `Note : ${escapeHtml(options.note.trim())}` : "",
        ].filter(Boolean),
        { url: "/dashboard/coach/admin" }
      );
    }
  }

  revalidatePath("/dashboard/coach/clients");
  revalidatePath(`/dashboard/coach/clients/${clientId}`);
  revalidatePath(`/dashboard/coach/profile/${clientId}`);
  revalidatePath("/dashboard/coach/communaute/membres");
  return { success: true };
}

// Item 43 : essai coaching limité dans le temps — mêmes accès qu'un
// coaching payant (réutilise setClientSubscriptionStatus tel quel, donc
// calibrage/notif d'onboarding déjà gérés), avec juste une date de fin en
// plus. Le cron expire-trials repasse le client en gratuit à l'échéance.
export async function startCoachingTrial(
  clientId: string,
  days: number
): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireOwnClient(clientId);
  if (!guard.ok) return { error: guard.error };

  if (!Number.isFinite(days) || days < 1 || days > 60) {
    return { error: "Durée d'essai invalide (1 à 60 jours)." };
  }

  const activation = await setClientSubscriptionStatus(clientId, "active", {
    note: `Essai gratuit ${days} jours`,
  });
  if (activation.error) return activation;

  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + days);

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ trial_ends_at: trialEndsAt.toISOString() })
    .eq("id", clientId);
  if (error) return { error: error.message };

  after(() => notifyUser(clientId, {
    type: "trial_started",
    title: "🎁 Essai coaching activé",
    body: `Tu as accès à tout le coaching pendant ${days} jours, sans engagement.`,
    url: "/dashboard/client",
    senderId: guard.userId,
  }).catch(() => {}));

  revalidatePath(`/dashboard/coach/clients/${clientId}`);
  return { success: true };
}

export async function getSubscriptionHistory(clientId: string): Promise<
  { id: string; status: string; plan: string | null; next_billing_date: string | null; note: string | null; created_at: string }[]
> {
  const guard = await requireOwnClient(clientId);
  if (!guard.ok) return [];

  const admin = createAdminClient();
  const { data } = await admin
    .from("subscription_events")
    .select("id, status, plan, next_billing_date, note, created_at")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false })
    .limit(10);

  return data ?? [];
}
