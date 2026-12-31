// « Un bon programme, ça se lit » : si elle a choisi ses fessiers en priorité,
// ses fessiers ne peuvent pas avoir 4 séries quand son dos en a 10. À
// l'inscription, l'appli promet « plus de séries » sur les muscles choisis.

export interface FocusGap {
  muscle: string;
  sets: number;
  other: string;
  otherSets: number;
}

/** Un programme en cours d'écriture n'est pas encore à juger. */
const MIN_TOTAL_SETS = 12;
/** 1 ou 2 séries d'écart ne changent rien. */
const MIN_GAP = 3;

/** La priorité la plus en retard sur un muscle qu'elle n'a pas choisi, sinon null. */
export function focusGap(volume: Record<string, number>, priority: string[]): FocusGap | null {
  const all = Object.entries(volume);
  if (!priority.length || all.reduce((n, [, s]) => n + s, 0) < MIN_TOTAL_SETS) return null;
  const [other, otherSets] = all.filter(([m]) => !priority.includes(m)).sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  const late = priority.map((muscle) => ({ muscle, sets: volume[muscle] ?? 0 })).sort((a, b) => a.sets - b.sets)[0];
  return otherSets - late.sets >= MIN_GAP ? { ...late, other, otherSets } : null;
}
