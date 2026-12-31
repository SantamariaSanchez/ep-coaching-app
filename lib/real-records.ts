// Un record, c'est une charge qui en bat une autre. La toute première charge
// notée sur un exercice sert de point de départ : elle est gardée en base, mais
// jamais fêtée (25/12/2026 : une première séance affichait 5 trophées, et le
// coach recevait « 5 nouveaux records »). Même règle en séance, sur Progrès,
// dans le bilan de semaine, pour le coach et dans le connecteur.

export interface RecordRow {
  exercise_name: string;
  weight_kg: number | null;
  achieved_at: string;
}

const key = (name: string) => name.trim().toLowerCase();

/**
 * Les vrais records, du plus ancien au plus récent. Demande tout l'historique
 * de la personne. Un même jour, la plus lourde passe d'abord : une charge plus
 * légère notée après elle n'est pas un record.
 */
export function realRecords<T extends RecordRow>(rows: T[]): T[] {
  const best = new Map<string, number>();
  const kept: T[] = [];
  const chronological = rows
    .filter((r) => r.weight_kg != null)
    .sort((a, b) => a.achieved_at.localeCompare(b.achieved_at) || Number(b.weight_kg) - Number(a.weight_kg));
  for (const r of chronological) {
    const w = Number(r.weight_kg);
    const before = best.get(key(r.exercise_name));
    if (before != null && w <= before) continue;
    best.set(key(r.exercise_name), w);
    if (before != null) kept.push(r);
  }
  return kept;
}

/** Bat-elle vraiment quelque chose ? `before` : la meilleure charge d'une séance d'avant, null si c'est la première fois. */
export const beatsRecord = (weight: number | null, before: number | null | undefined): boolean =>
  weight != null && weight > 0 && before != null && weight > before;
