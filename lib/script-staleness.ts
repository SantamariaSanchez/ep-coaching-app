// Un script « à tourner » qui n'a pas bougé depuis quelques jours est à corriger :
// « si je ne tourne pas un reel, c'est qu'il est pas bon » (Emmanuel). Le nombre
// de jours se règle dans le Studio (lib/studio-rules.ts), le même partout.

import { DEFAULT_RULES } from "@/lib/studio-rules";

/** Jours entiers depuis la dernière mise à jour, ou null si inconnu. */
export function daysSince(iso: string | null | undefined, now: Date): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / 86400000));
}

type StaleRow = { status: string; updated_at?: string | null };

/** À tourner, et inchangé depuis `days` jours. */
export function isStaleScript(row: StaleRow, now: Date, days: number = DEFAULT_RULES.fix): boolean {
  if (row.status !== "a_tourner") return false;
  const d = daysSince(row.updated_at, now);
  return d !== null && d >= days;
}

/** Les scripts à corriger, du plus ancien au plus récent. */
export function staleScripts<T extends StaleRow>(rows: T[], now: Date, days?: number): T[] {
  return rows
    .filter((r) => isStaleScript(r, now, days))
    .sort((a, b) => new Date(a.updated_at ?? 0).getTime() - new Date(b.updated_at ?? 0).getTime());
}
