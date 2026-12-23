// Corbeille du Studio (demande d'Emmanuel, 23/12/2026) : un script publié
// disparaît de ses listes, reste récupérable cinq jours, puis s'efface.

export const TRASH_DAYS = 5;
const DAY = 86_400_000;

/** Date en dessous de laquelle un script publié est à effacer. */
export const trashCutoff = (now: Date): string => new Date(now.getTime() - TRASH_DAYS * DAY).toISOString();

export function isInTrash(s: { status: string; updated_at: string }, now: Date): boolean {
  return s.status === "publie" && s.updated_at > trashCutoff(now);
}

/** Jours restants avant l'effacement, arrondis au jour entamé (1 = aujourd'hui ou demain). */
export function trashDaysLeft(updatedAt: string, now: Date): number {
  return Math.max(1, Math.min(TRASH_DAYS, Math.ceil(TRASH_DAYS - (now.getTime() - new Date(updatedAt).getTime()) / DAY)));
}
