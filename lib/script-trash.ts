// Ce qui est posté reste dans « Postés » (29/12/2026, « où sont ceux postés ? »).
// Avant, tout partait à la corbeille et s'effaçait au bout de 5 jours. Une vidéo
// postée ne s'efface plus ; un post écrit (20 par jour) s'efface après 30 jours.

export const POSTED_DAYS = 30;
/** Ce que le Studio charge au plus, les plus récents d'abord. */
export const POSTED_SHOWN = 100;
const DAY = 86_400_000;

/** Date en dessous de laquelle un post écrit déjà publié est à effacer. */
export const postedCutoff = (now: Date): string => new Date(now.getTime() - POSTED_DAYS * DAY).toISOString();

/** Jours écoulés à l'heure de Paris : 0 = aujourd'hui, 1 = hier. */
export function postedDaysAgo(updatedAt: string, now: Date): number {
  const day = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", { timeZone: "Europe/Paris" }));
  return Math.max(0, Math.round((day(now) - day(new Date(updatedAt))) / DAY));
}
