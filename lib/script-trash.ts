// Un script posté reste 30 jours dans la corbeille du Studio (lib/script-bin.ts),
// le temps de se rendre compte qu'on s'est trompé de bouton, puis il s'efface.

export const POSTED_DAYS = 30;
const DAY = 86_400_000;

/** Date en dessous de laquelle un script posté est à effacer. */
export const postedCutoff = (now: Date): string => new Date(now.getTime() - POSTED_DAYS * DAY).toISOString();

/** Jours écoulés à l'heure de Paris : 0 = aujourd'hui, 1 = hier. */
export function postedDaysAgo(updatedAt: string, now: Date): number {
  const day = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", { timeZone: "Europe/Paris" }));
  return Math.max(0, Math.round((day(now) - day(new Date(updatedAt))) / DAY));
}
