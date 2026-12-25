// « J'ai mal au genou » dit après l'inscription (25/12). La personne qui fait
// son programme elle-même met de côté les exercices qui appuient sur la zone, et ceux qu'elle touche elle-même.
// On retire, on ne remplace pas : la règle Douleur de lib/coaching-knowledge.ts
// interdit de proposer un autre mouvement qui pourrait la réveiller, et de
// fixer une date de reprise. Elle voit la liste avant, « Remettre » après.
//
// Fichier pur, testé dans lib/__tests__/pain-program.test.ts.

import { injuryAvoidKeywords } from "@/lib/exercise-selection";
import { PAIN_ZONES, painText } from "@/lib/onboarding-map";
import type { ProgramInput, ProgramWithDays } from "@/utils/programs";

export type PainZone = keyof typeof PAIN_ZONES;
export const PAIN_ZONE_KEYS = Object.keys(PAIN_ZONES) as PainZone[];
const PAIN_NAME = /, exercices mis de côté$/;

/** Nom du programme complet si celui-ci a des exercices mis de côté, sinon null. */
export function programBeforePain(name: string): string | null {
  return PAIN_NAME.test(name) ? name.replace(PAIN_NAME, "") : null;
}

/** Les zones déjà écrites dans sa fiche. */
export function painZonesIn(text: string | null | undefined): PainZone[] {
  const s = (text ?? "").toLowerCase();
  return PAIN_ZONE_KEYS.filter((z) => s.includes(PAIN_ZONES[z]));
}

/** Change les zones de sa fiche sans toucher à ce qu'elle a écrit avec ses mots. */
export function withPainZones(text: string | null | undefined, zones: PainZone[]): string | null {
  const own = (text ?? "").split(/\n/).map((line) => line.split(",").map((p) => p.trim())
    .filter((p) => p && p !== "Aucune" && !PAIN_ZONE_KEYS.some((z) => p.toLowerCase() === PAIN_ZONES[z])).join(", ")).filter(Boolean);
  return [zones.length ? painText({ douleurs: zones }) : null, ...own].filter(Boolean).join("\n") || null;
}

/** Les exercices du programme connus pour appuyer sur ces zones. Une aide : elle coche elle-même les autres. */
export function exercisesOn(program: ProgramWithDays, zones: PainZone[]): string[] {
  const words = injuryAvoidKeywords(zones.map((z) => PAIN_ZONES[z]).join(", "));
  return allExercises(program).filter((n) => words.some((w) => n.toLowerCase().includes(w)));
}

export function allExercises(program: ProgramWithDays): string[] {
  return [...new Set(program.days.flatMap((d) => d.exercises.map((e) => e.name)))];
}

/** Le même programme sans ces exercices. Null si rien ne change ou s'il ne reste plus rien. */
export function withoutExercises(program: ProgramWithDays, names: string[]): ProgramInput | null {
  const days = program.days.map((d) => {
    const exercises = d.exercises.filter((e) => !names.includes(e.name));
    // Un exercice en superset resté seul n'est plus en superset.
    const pairs = exercises.map((e) => e.superset_group).filter(Boolean);
    return {
      day_label: d.day_label, weekday: d.weekday ?? null, gym_id: d.gym_id ?? null, notes: d.notes ?? null,
      exercises: exercises.map((e) => ({ ...e, superset_group: pairs.filter((p) => p === e.superset_group).length > 1 ? e.superset_group : null })),
    };
  }).filter((d) => d.exercises.length > 0);
  const count = (list: { exercises: unknown[] }[]) => list.reduce((n, d) => n + d.exercises.length, 0);
  if (!days.length || count(days) === count(program.days)) return null;
  return {
    name: `${programBeforePain(program.name) ?? program.name}, exercices mis de côté`,
    type: program.type, frequency: days.length, objective: program.objective ?? null, coach_notes: program.coach_notes ?? null, volume_targets: program.volume_targets ?? null, days,
  };
}
