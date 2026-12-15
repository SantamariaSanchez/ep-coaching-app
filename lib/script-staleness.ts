// Règle d'Emmanuel (15/12/2026) : « si je ne tourne pas un reel sous 4 jours,
// c'est qu'il est pas bon, le script doit être mis à jour et corrigé ».
// Un script « à tourner » qui n'a pas bougé depuis 4 jours est donc à
// corriger en priorité. Fichier pur (testé dans lib/__tests__/script-staleness.test.ts).

export const SCRIPT_STALE_DAYS = 4;

// La règle vise les reels. Une vidéo YouTube longue (15 min et plus) demande
// une journée de tournage et de montage : 4 jours n'est pas un signal de
// mauvais script. Décision produit (15/12/2026) : 14 jours pour YouTube.
export const SCRIPT_STALE_DAYS_YOUTUBE = 14;

/** Seuil en jours selon la plateforme du script. */
export function staleDaysFor(platform: string | null | undefined): number {
  return platform === "youtube" ? SCRIPT_STALE_DAYS_YOUTUBE : SCRIPT_STALE_DAYS;
}

/** Jours entiers depuis la dernière mise à jour, ou null si inconnu. */
export function daysSince(iso: string | null | undefined, now: Date): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / 86400000));
}

type StaleRow = { status: string; updated_at?: string | null; platform?: string | null };

/** Script à tourner, inchangé depuis le seuil de sa plateforme : il doit être corrigé. */
export function isStaleScript(row: StaleRow, now: Date): boolean {
  if (row.status !== "a_tourner") return false;
  const d = daysSince(row.updated_at, now);
  return d !== null && d >= staleDaysFor(row.platform);
}

/** Les scripts à corriger, du plus ancien au plus récent. */
export function staleScripts<T extends StaleRow>(rows: T[], now: Date): T[] {
  return rows
    .filter((r) => isStaleScript(r, now))
    .sort((a, b) => new Date(a.updated_at ?? 0).getTime() - new Date(b.updated_at ?? 0).getTime());
}
