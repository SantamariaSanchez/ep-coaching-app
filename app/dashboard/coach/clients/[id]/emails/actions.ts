"use server";

import { requireOwnClient } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { BREVO_API, brevoHeaders } from "@/lib/brevo-mailing";
import { buildContactEmailHistory, type BrevoContactStats, type ContactEmail, type MailingRow } from "@/lib/contact-email-history";

// Lu à la demande (bouton), jamais au chargement de la fiche : un appel Brevo
// par ouverture de fiche serait inutile la plupart du temps.
export async function getClientEmailHistory(clientId: string): Promise<{ emails?: ContactEmail[]; brevoOk?: boolean; error?: string }> {
  const guard = await requireOwnClient(clientId);
  if (!guard.ok) return { error: guard.error };
  try {
    const admin = createAdminClient();
    const [{ data: client }, { data: mailings }] = await Promise.all([
      admin.from("profiles").select("email").eq("id", clientId).maybeSingle(),
      admin
        .from("coach_mailings")
        .select("id, subject, audience, status, created_at, brevo_campaign_id")
        .eq("coach_id", guard.userId)
        .order("created_at", { ascending: false })
        .limit(200),
    ]);
    const email = (client as { email: string | null } | null)?.email;

    let stats: BrevoContactStats | null = null;
    let brevoOk = false;
    if (email) {
      const res = await fetch(`${BREVO_API}/contacts/${encodeURIComponent(email)}`, { headers: brevoHeaders() });
      if (res.ok) {
        const body = (await res.json()) as { statistics?: BrevoContactStats };
        stats = body.statistics ?? null;
        brevoOk = true;
      } else if (res.status === 404) {
        brevoOk = true; // contact absent de Brevo : aucune campagne reçue
      }
    }
    return { emails: buildContactEmailHistory(clientId, (mailings ?? []) as MailingRow[], stats), brevoOk };
  } catch {
    return { error: "Impossible de charger l'historique des emails pour le moment." };
  }
}
