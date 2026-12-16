import { BREVO_API, brevoHeaders } from "@/lib/brevo-mailing";
import { createAdminClient } from "@/lib/supabase-admin";
import { scheduledOutcome } from "@/lib/mailing-schedule";

/**
 * Vérifie auprès de Brevo les envois programmés de ce coach dont l'heure est
 * passée, et met à jour leur statut. Silencieux en cas d'erreur : la page
 * mailing ne doit jamais casser à cause de Brevo. Au plus 5 appels.
 */
export async function confirmDueScheduledMailings(coachId: string): Promise<number> {
  try {
    const admin = createAdminClient();
    const now = new Date();
    const { data } = await admin
      .from("coach_mailings")
      .select("id, brevo_campaign_id, scheduled_at")
      .eq("coach_id", coachId)
      .eq("status", "scheduled")
      .lte("scheduled_at", now.toISOString())
      .not("brevo_campaign_id", "is", null)
      .limit(5);
    const rows = (data ?? []) as { id: string; brevo_campaign_id: number; scheduled_at: string }[];
    let changed = 0;
    for (const r of rows) {
      const res = await fetch(`${BREVO_API}/emailCampaigns/${r.brevo_campaign_id}`, { headers: brevoHeaders() });
      if (!res.ok) continue;
      const body = (await res.json()) as { status?: string };
      const outcome = scheduledOutcome(body.status, r.scheduled_at, now);
      if (outcome === "scheduled") continue;
      const { error } = await admin.from("coach_mailings").update({ status: outcome }).eq("id", r.id).eq("coach_id", coachId);
      if (!error) changed++;
    }
    return changed;
  } catch {
    return 0;
  }
}
