// L'exercice qu'elle passe à chaque fois. Le reproche ne sert à rien et l'envie
// ne viendra pas : on propose de l'enlever ou de le remplacer, elle décide.
// Fichier pur, testé dans lib/__tests__/skipped-exercise.test.ts.

export const SKIP_TIMES = 3;

type Day = { day_label: string; exercises: { name: string }[] };
/** Une séance terminée, avec le nom des exercices où au moins une série a été faite. */
export type DoneSession = { day_label: string | null; names: string[] };

const key = (s: string) => s.trim().toLowerCase();

/**
 * Le premier exercice du programme jamais fait dans les 3 dernières séances où
 * il était prévu, ou null. Une séance où elle a pris un autre mouvement ne
 * compte pas : elle l'a peut-être remplacé parce que la machine était prise.
 */
export function skippedExercise(days: Day[], sessions: DoneSession[]): string | null {
  const plans = new Map(days.map((d) => [key(d.day_label), new Set(d.exercises.map((e) => key(e.name)))]));
  const clean = sessions.flatMap((s) => {
    const plan = plans.get(key(s.day_label ?? ""));
    const done = new Set(s.names.map(key));
    return plan && done.size && [...done].every((n) => plan.has(n)) ? [{ plan, done }] : [];
  });
  for (const d of days) {
    if (d.exercises.length < 2) continue;
    for (const e of d.exercises) {
      const n = key(e.name);
      const planned = clean.filter((s) => s.plan.has(n)).slice(0, SKIP_TIMES);
      if (planned.length === SKIP_TIMES && planned.every((s) => !s.done.has(n))) return e.name;
    }
  }
  return null;
}
