// Semaine allégée (24/12, « je tiens pas mes entraînements, l'appli doit
// s'adapter »). Quand le programme prévoit plus de séances que ce que la
// personne tient, on lui propose le même programme en 2 ou 3 séances corps
// entier : SES exercices, SES répétitions, ses repos. Aucun exercice inventé.
//
// Règles (Base de connaissances Mastermind, lib/coaching-knowledge.ts) :
// - à basse fréquence, le corps entier est le plus pratique : chaque grand
//   muscle revient à chaque séance ;
// - les mouvements polyarticulaires d'abord, l'isolation ensuite ;
// - proposé, jamais appliqué sans la personne, et réversible.
//
// Fichier pur, testé dans lib/__tests__/lighter-program.test.ts.

import { SESSION_TIME_RULES } from "@/lib/coaching-knowledge";
import { isCompoundName } from "@/lib/short-session";
import { estimateMinutes } from "@/lib/program-week";
import type { Exercise, ExerciseInput, ProgramInput, ProgramWithDays } from "@/utils/programs";

const BIG = ["Quadriceps", "Dos", "Pectoraux", "Ischio-jambiers", "Épaules", "Fessiers"];
const SMALL = ["Biceps", "Triceps", "Mollets", "Abdominaux", "Adducteurs", "Trapèzes", "Avant-bras"];
const MAX_EXERCISES = 7;
const MIN_EXERCISES = 5;
const MIN_SETS = 2;
const MAX_SETS = 3;
const LIGHT_NAME = /, version (\d) séances$/;

/** Nom du programme complet si celui-ci est une version allégée, sinon null. */
export function fullProgramName(name: string): string | null {
  return LIGHT_NAME.test(name) ? name.replace(LIGHT_NAME, "") : null;
}

export function lighterChoices(dayCount: number): number[] {
  return [2, 3].filter((n) => n < dayCount);
}

/** Jours les plus espacés possible, choisis parmi ceux où elle s'entraîne déjà. */
export function spreadWeekdays(days: (number | null)[], n: number): (number | null)[] {
  const pool = [...new Set(days.filter((d): d is number => d != null))].sort((a, b) => a - b);
  if (pool.length < n) return Array.from({ length: n }, () => null);
  let best: number[] = pool.slice(0, n);
  let bestGap = -1;
  const walk = (start: number, acc: number[]) => {
    if (acc.length === n) {
      const gap = Math.min(...acc.map((d, i) => (i + 1 < n ? acc[i + 1] - d : acc[0] + 7 - d)));
      if (gap > bestGap) [best, bestGap] = [acc, gap];
      return;
    }
    for (let i = start; i < pool.length; i++) walk(i + 1, [...acc, pool[i]]);
  };
  walk(0, []);
  return best;
}

function toInput(e: Exercise): ExerciseInput {
  return {
    ...e,
    sets: Math.min(MAX_SETS, Math.max(MIN_SETS, e.sets ?? MAX_SETS)),
    superset_group: null,
  };
}

export function buildLighterProgram(program: ProgramWithDays, sessions: number): ProgramInput {
  // Exercices par muscle, sans doublon, polyarticulaires d'abord puis ordre du programme.
  const byGroup = new Map<string, Exercise[]>();
  for (const d of program.days)
    for (const e of d.exercises) {
      const g = e.muscle_group ?? "";
      const list = byGroup.get(g) ?? byGroup.set(g, []).get(g)!;
      if (!list.some((x) => x.name === e.name)) list.push(e);
    }
  for (const [g, list] of byGroup) byGroup.set(g, [...list.filter((e) => isCompoundName(e.name)), ...list.filter((e) => !isCompoundName(e.name))]);

  const big = BIG.filter((g) => byGroup.has(g));
  const small = [...SMALL.filter((g) => byGroup.has(g)), ...[...byGroup.keys()].filter((g) => !BIG.includes(g) && !SMALL.includes(g))];
  const taken = new Map<string, number>();
  const take = (g: string): Exercise => {
    const list = byGroup.get(g)!;
    const i = taken.get(g) ?? 0;
    taken.set(g, i + 1);
    return list[i % list.length];
  };
  const weekdays = spreadWeekdays(program.days.map((d) => d.weekday ?? null), sessions);
  const gym = program.days.find((d) => d.gym_id)?.gym_id ?? null;
  let nextSmall = 0;

  const days = Array.from({ length: sessions }, (_, s) => {
    // Chaque séance commence par un autre grand muscle.
    const order = [...big.slice(s % Math.max(1, big.length)), ...big.slice(0, s % Math.max(1, big.length))];
    const main = order.map(take);
    const picked = [...main.filter((e) => isCompoundName(e.name)), ...main.filter((e) => !isCompoundName(e.name))];
    for (let k = 0; k < small.length && picked.length < MAX_EXERCISES; k++) picked.push(take(small[nextSmall++ % small.length]));
    let exercises = picked.map(toInput);
    const limit = SESSION_TIME_RULES.defaultMinutes;
    while (exercises.length > MIN_EXERCISES && (estimateMinutes(exercises as unknown as Exercise[]) ?? 0) > limit) exercises = exercises.slice(0, -1);
    return { day_label: `Full body ${String.fromCharCode(65 + s)}`, weekday: weekdays[s], gym_id: gym, notes: null, exercises };
  });

  return {
    name: `${fullProgramName(program.name) ?? program.name}, version ${sessions} séances`,
    type: "Full Body",
    frequency: sessions,
    objective: program.objective ?? null,
    coach_notes: program.coach_notes ?? null,
    volume_targets: null,
    days,
  };
}
