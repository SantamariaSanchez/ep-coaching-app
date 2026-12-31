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

/** Avant 3 semaines, « la 1re fois » est encore la dernière fois. */
export const FIRST_TIME_MIN_DAYS = 21;
const FIRST_TIME_SHOWN = 3;

export interface FirstLift extends RecapLift { days: number }

/**
 * Le jour où rien n'a monté, on pense « je progresse pas » sans avoir regardé.
 * On montre d'où elle part, sur les exercices de la séance, les plus gros
 * écarts d'abord. Rien n'a bougé depuis le début : on ne montre rien.
 */
export function liftsSinceFirst(
  exercises: { name: string; sets: RecapSet[] }[],
  first: (name: string) => { days: number; sets: RecapSet[] } | null
): FirstLift[] {
  const gain = (l: FirstLift) => ((l.to.weight ?? 0) - (l.from.weight ?? 0)) / Math.max(1, l.from.weight ?? 0);
  return exercises
    .flatMap((ex) => {
      const start = first(ex.name);
      if (!start) return [];
      return liftsSinceLast([ex], () => start.sets).map((l) => ({ ...l, days: start.days }));
    })
    .sort((a, b) => gain(b) - gain(a))
    .slice(0, FIRST_TIME_SHOWN);
}

/** 5 semaines, puis 4 mois : le temps qu'il a fallu. Le mot se traduit à l'écran. */
export function spanOf(days: number): { count: number; unit: "semaines" | "mois" } {
  const weeks = Math.floor(days / 7);
  return weeks < 9 ? { count: weeks, unit: "semaines" } : { count: Math.floor(days / 30), unit: "mois" };
}
