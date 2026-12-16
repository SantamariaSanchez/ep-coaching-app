// Mailing lot 2 (chantier « Suite intégrée », 16/12/2026) : historique des
// emails par contact, sur la fiche client du coach. Deux sources exactes :
// - les envois directs à cette personne (coach_mailings, audience
//   « contact_<id>:… »), avec leur statut ;
// - les campagnes réellement reçues, d'après Brevo (statistiques du contact :
//   messagesSent / opened / clicked), reliées aux campagnes du coach.
// Pas de déduction « elle faisait partie de l'audience » : seul ce que Brevo
// a enregistré pour cette adresse est affiché.

export interface MailingRow {
  id: string;
  subject: string;
  audience: string;
  status: string;
  created_at: string;
  brevo_campaign_id: number | null;
}

export interface BrevoContactStats {
  messagesSent?: { campaignId: number; eventTime: string }[];
  opened?: { campaignId: number; eventTime: string }[];
  clicked?: { campaignId: number }[];
}

export interface ContactEmail {
  subject: string;
  date: string;
  kind: "direct" | "campagne";
  status: "envoye" | "echec";
  /** undefined : Brevo ne suit pas les ouvertures des envois directs ici. */
  opened?: boolean;
  clicked?: boolean;
}

export function buildContactEmailHistory(
  clientId: string,
  mailings: MailingRow[],
  stats: BrevoContactStats | null
): ContactEmail[] {
  const out: ContactEmail[] = [];
  const prefix = `contact_${clientId}:`;
  for (const m of mailings) {
    if (m.audience.startsWith(prefix)) {
      out.push({ subject: m.subject, date: m.created_at, kind: "direct", status: m.status === "failed" ? "echec" : "envoye" });
    }
  }
  if (stats?.messagesSent?.length) {
    const byCampaign = new Map(
      mailings.filter((m) => m.brevo_campaign_id != null).map((m) => [m.brevo_campaign_id as number, m])
    );
    const opened = new Set((stats.opened ?? []).map((o) => o.campaignId));
    const clicked = new Set((stats.clicked ?? []).map((c) => c.campaignId));
    const seen = new Set<number>();
    for (const s of stats.messagesSent) {
      const m = byCampaign.get(s.campaignId);
      if (!m || seen.has(s.campaignId)) continue;
      seen.add(s.campaignId);
      out.push({
        subject: m.subject,
        date: s.eventTime || m.created_at,
        kind: "campagne",
        status: "envoye",
        opened: opened.has(s.campaignId),
        clicked: clicked.has(s.campaignId),
      });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
