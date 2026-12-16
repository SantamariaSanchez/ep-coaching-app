// Mailing lot 2 (chantier « Suite intégrée », 16/12/2026) : confirmer les
// envois programmés. Jusqu'ici une campagne programmée restait « Programmé »
// pour toujours dans l'historique, même une fois partie (ou jamais partie).
// Fonction pure ici, testée ; l'appel Brevo vit dans lib/mailing-schedule-server.ts.

export type ScheduledOutcome = "sent" | "failed" | "scheduled";

/** Marge avant de déclarer un envoi programmé « échoué » s'il n'est toujours pas parti. */
export const SCHEDULE_GRACE_MS = 30 * 60 * 1000;

/**
 * Statut Brevo d'une campagne (GET /v3/emailCampaigns/{id}, champ `status` :
 * draft, sent, archive, queued, suspended, in_process) → statut de l'historique.
 */
export function scheduledOutcome(brevoStatus: string | undefined, scheduledAt: string, now: Date): ScheduledOutcome {
  const s = (brevoStatus ?? "").toLowerCase();
  if (s === "sent" || s === "archive") return "sent";
  const late = now.getTime() - new Date(scheduledAt).getTime() > SCHEDULE_GRACE_MS;
  if ((s === "suspended" || s === "draft") && late) return "failed";
  return "scheduled";
}
