/**
 * Prochaine action d'un lead (chantier Notion 48 : « chaque demande entrante a
 * un statut et une prochaine action »). Si le coach n'a rien écrit, on lui
 * propose une action par défaut selon le statut ; elle reste une suggestion
 * tant qu'il ne l'a pas enregistrée.
 */
export type NextActionStatus = "nouveau" | "contacte" | "interesse" | "converti" | "perdu";

const SUGGESTIONS: Record<NextActionStatus, string | null> = {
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
