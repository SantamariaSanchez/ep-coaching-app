// Règle d'Emmanuel (15/12/2026) : « si je ne tourne pas un reel sous 4 jours,
// c'est qu'il est pas bon, le script doit être mis à jour et corrigé ».
// Un script « à tourner » qui n'a pas bougé depuis 4 jours est donc à
// corriger en priorité. Fichier pur (testé dans lib/__tests__/script-staleness.test.ts).

export const SCRIPT_STALE_DAYS = 4;

/** Jours entiers depuis la dernière mise à jour, ou null si inconnu. */
export function daysSince(iso: string | null | undefined, now: Date): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / 86400000));
}

/** Script à tourner, inchangé depuis au moins 4 jours : il doit être corrigé. */
export function isStaleScript(row: { status: string; updated_at?: string | null }, now: Date): boolean {
  if (row.status !== "a_tourner") return false;
  const d = daysSince(row.updated_at, now);
  return d !== null && d >= SCRIPT_STALE_DAYS;
}

/** Les scripts à corriger, du plus ancien au plus récent. */
export function staleScripts<T extends { status: string; updated_at?: string | null }>(rows: T[], now: Date): T[] {
  return rows
    .filter((r) => isStaleScript(r, now))
    .sort((a, b) => new Date(a.updated_at ?? 0).getTime() - new Date(b.updated_at ?? 0).getTime());
}
