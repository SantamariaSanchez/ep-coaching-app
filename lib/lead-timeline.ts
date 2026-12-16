/**
 * Historique chronologique d'un lead (chantier Notion 48) : ce qui s'est passé,
 * du plus récent au plus ancien. Mélange les événements enregistrés
 * (table lead_events) et ceux qu'on déduit des colonnes du lead (arrivée,
 * e-mail de qualification), pour que l'historique ne soit jamais vide, même
 * pour un lead arrivé avant la migration.
 */
export type LeadEventKind = "status" | "action_planned" | "action_done" | "note" | "sale" | "payment";

export const LEAD_EVENT_KINDS: LeadEventKind[] = ["status", "action_planned", "action_done", "note", "sale", "payment"];

export interface LeadEvent {
  lead_id: string;
  kind: LeadEventKind;
  detail: string | null;
  created_at: string;
}

export interface TimelineLead {
  created_at: string;
  qualification_sent_at?: string | null;
}

export interface TimelineItem {
  at: string;
  label: string;
}

const STATUS_LABELS: Record<string, string> = {
  nouveau: "Nouveau",
  contacte: "Contacté",
  interesse: "Intéressé",
  converti: "Converti",
  perdu: "Perdu",
};

export function isLeadEventKind(v: string): v is LeadEventKind {
  return (LEAD_EVENT_KINDS as string[]).includes(v);
}

export function eventLabel(e: Pick<LeadEvent, "kind" | "detail">, labels?: Record<string, string>): string {
  const d = (e.detail ?? "").trim();
  switch (e.kind) {
    case "status":
      return `Statut : ${labels?.[d] ?? STATUS_LABELS[d] ?? d}`;
    case "action_planned":
      return d ? `Action planifiée : ${d}` : "Prochaine action retirée";
    case "action_done":
      return d ? `Fait : ${d}` : "Action faite";
    case "note":
      return d ? `Note : ${d}` : "Note effacée";
    case "sale":
      return d ? `Vente : ${d}` : "Vente retirée";
    case "payment":
      return d ? `Paiement : ${d}` : "Paiement enregistré";
  }
}

/** labels : noms des étapes du pipeline configuré (lib/lead-pipeline.ts). */
export function leadTimeline(lead: TimelineLead, events: LeadEvent[], labels?: Record<string, string>): TimelineItem[] {
  const items: TimelineItem[] = [{ at: lead.created_at, label: "Arrivée du lead" }];
  if (lead.qualification_sent_at) items.push({ at: lead.qualification_sent_at, label: "E-mail de qualification envoyé" });
  for (const e of events) items.push({ at: e.created_at, label: eventLabel(e, labels) });
  return items.sort((a, b) => b.at.localeCompare(a.at));
}

/** Regroupe les événements par lead (pour la page Leads, une seule requête). */
export function groupEventsByLead(events: LeadEvent[]): Record<string, LeadEvent[]> {
  const out: Record<string, LeadEvent[]> = {};
  for (const e of events) (out[e.lead_id] ??= []).push(e);
  return out;
}
