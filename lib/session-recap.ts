// Bilan de fin de séance : ce qui a monté depuis la dernière fois, et les mots
// du ressenti. Sert à l'écran (SessionRecap) et à l'email envoyé au coach.

export interface RecapSet { weight: number | null; reps: number | null }
export interface RecapLift { name: string; from: RecapSet; to: RecapSet }

/** De 1 à 5. Des mots plutôt qu'une note : personne ne sait ce que vaut un 3 sur 5. */
export const FEELING_WORDS = ["Dur", "Bof", "Correct", "Bien", "Super"] as const;
export const ENERGY_WORDS = ["À plat", "Faible", "Moyenne", "Bonne", "À fond"] as const;

export function wordFor(words: readonly string[], value: number | null | undefined): string | null {
  return value == null ? null : words[Math.min(words.length, Math.max(1, Math.round(value))) - 1];
}

/** La meilleure série : la plus lourde, puis celle qui a le plus de répétitions. */
export function bestSet(sets: RecapSet[]): RecapSet | null {
  return sets.reduce<RecapSet | null>((best, s) => {
    if (s.weight == null && s.reps == null) return best;
    if (!best) return s;
    const diff = (s.weight ?? 0) - (best.weight ?? 0);
    return diff > 0 || (diff === 0 && (s.reps ?? 0) > (best.reps ?? 0)) ? s : best;
  }, null);
}

/**
 * Les exercices où elle fait mieux que la dernière fois : plus lourd, ou le
 * même poids avec plus de répétitions. Ce qui a baissé n'est jamais montré.
 */
export function liftsSinceLast(
  exercises: { name: string; sets: RecapSet[] }[],
  previous: (name: string) => RecapSet[]
): RecapLift[] {
  return exercises.flatMap(({ name, sets }) => {
    const to = bestSet(sets);
    const from = bestSet(previous(name));
    if (!to || !from) return [];
    const heavier = (to.weight ?? 0) > (from.weight ?? 0);
    const sameWeight = (to.weight ?? 0) === (from.weight ?? 0);
    const more = to.reps != null && from.reps != null && to.reps > from.reps;
    return heavier || (sameWeight && more) ? [{ name, from, to }] : [];
  });
}
