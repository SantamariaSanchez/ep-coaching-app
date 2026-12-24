/**
 * Prochaine action d'un lead (chantier Notion 48 : « chaque demande entrante a
 * un statut et une prochaine action »). Si le coach n'a rien écrit, on lui
 * propose une action par défaut selon le statut ; elle reste une suggestion
 * tant qu'il ne l'a pas enregistrée.
 */
import { FOLLOW_UP_MAX_DAYS, inFollowUpWindow } from "./lead-followup";

// Clé d'étape du pipeline configurable (lib/lead-pipeline.ts).
export type NextActionStatus = string;

const SUGGESTIONS: Record<string, string | null> = {
  nouveau: "Envoyer le premier message",
  contacte: "Relancer si pas de réponse",
  interesse: "Proposer l'Audit Stratégique",
  converti: null,
  perdu: null,
};

export function suggestedNextAction(status: NextActionStatus | null | undefined): string | null {
  return SUGGESTIONS[status ?? "nouveau"] ?? null;
}

export interface NextActionLead {
  status: NextActionStatus | null;
  next_action?: string | null;
  next_action_on?: string | null;
}

/** Lead encore ouvert (ni converti ni perdu). */
export function isOpenLead(l: NextActionLead): boolean {
  return l.status !== "converti" && l.status !== "perdu";
}

/** À faire aujourd'hui ou en retard (date au format AAAA-MM-JJ, heure de Paris). */
export function isNextActionDue(l: NextActionLead, today: string): boolean {
  return isOpenLead(l) && !!l.next_action_on && l.next_action_on <= today;
}

/** Leads ouverts sans prochaine action datée : à planifier. */
export function needsNextAction(l: NextActionLead): boolean {
  return isOpenLead(l) && !l.next_action_on;
}

export function validNextActionDate(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(`${v}T12:00:00Z`).getTime());
}

export interface MorningLead extends NextActionLead {
  created_at: string;
  status_updated_at: string | null;
}

/**
 * Rappel du matin au fondateur (suite intégrée, CRM : automatisations).
 * Réunit les actions planifiées arrivées à échéance et les leads restés
 * immobiles sans action planifiée. Une action datée dans le futur fait foi :
 * le lead n'est pas compté « à relancer » avant sa date. null si rien à faire.
 */
export function leadMorningReminder<L extends MorningLead>(
  leads: L[],
  today: string,
  now: Date,
  followUpDays = 3,
): { title: string; body: string; url: string; due: L[]; stale: L[] } | null {
  const due = leads.filter((l) => isNextActionDue(l, today));
  const stale = leads.filter(
    (l) =>
      !l.next_action_on &&
      (l.status === "contacte" || l.status === "interesse") &&
      inFollowUpWindow(l.status_updated_at ?? l.created_at, now, followUpDays),
  );
  if (due.length === 0 && stale.length === 0) return null;
  const parts: string[] = [];
  if (due.length) parts.push(due.length === 1 ? "Une action prévue aujourd'hui" : `${due.length} actions prévues aujourd'hui`);
  if (stale.length) parts.push(stale.length === 1 ? "1 lead à relancer" : `${stale.length} leads à relancer`);
  const first = due[0]?.next_action?.trim();
  const body = first
    ? `Première : « ${first} ». Tout est listé dans Leads, les actions du jour en haut.`
    : `Sans nouvelles depuis ${followUpDays} jours ou plus. Le message de relance est prêt dans Leads, tu n'as qu'à le relire et l'envoyer. Une seule relance : après ${FOLLOW_UP_MAX_DAYS} jours de silence, on la laisse revenir d'elle-même.`;
  return { title: parts.join(" · "), body, url: "/dashboard/coach/admin/leads", due, stale };
}
