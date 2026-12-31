// La première séance, telle que l'appli la fabrique : montrée avant le compte
// (exemple pour quelqu'un qui débute) et à la fin des questions (la sienne).
// Un seul calcul, le même que pour le programme enregistré.

import { MOVEMENTS, movementOf } from "@/lib/exercise-catalogue";
import { priorityFirst } from "@/lib/first-plans";
import { num, painText, programLevel } from "@/lib/onboarding-map";
import { many, one, type Answers } from "@/lib/onboarding-questions";
import { generateProgramPlan, type GeneratedDay, type TrainingAccess } from "@/lib/plan-generator";
import { withCatalogue, type LibraryExercise } from "@/utils/exercise-library";

export type SessionLine = { name: string; sets: string; reps: string; how: string };

export function firstProgramDays(a: Answers, library: LibraryExercise[]): GeneratedDay[] {
  const plan = generateProgramPlan(num(a, "seances") ?? 3, library, null, null, (one(a, "lieu") || "salle") as TrainingAccess, painText(a), {
    level: programLevel(a), sessionMinutes: num(a, "duree") ?? 60, priorityGroups: many(a, "muscles"),
  });
  return priorityFirst(plan.days.filter((d) => d.exercises.length > 0), many(a, "muscles"));
}

export function sessionLines(day: GeneratedDay | undefined): SessionLine[] {
  return (day?.exercises ?? []).map((e) => ({
    name: e.name, sets: e.sets, reps: e.reps, how: (MOVEMENTS.find((m) => m.name === e.name) ?? movementOf(e.name))?.how ?? "",
  }));
}

/** Avant le compte : ce que reçoit quelqu'un qui débute, en salle ou chez soi. Sans lire la base. */
export function sampleSessions(): { salle: SessionLine[]; maison: SessionLine[] } {
  const library = withCatalogue([], new Set(["catalogue"]));
  const of = (lieu: TrainingAccess) => sessionLines(firstProgramDays({ annees: "jamais", seances: "3", duree: "45", lieu }, library)[0]);
  return { salle: of("salle"), maison: of("domicile_minimal") };
}

/** Une semaine montrée sur l'accueil : le nom de chaque séance et ses exercices, « 2 × 8-12 ». */
export type SampleWeek = { day: string; lines: [name: string, dose: string][] }[];
export const WEEK_COUNTS = ["2", "3", "4"] as const;
export const WEEK_PLACES = ["salle", "domicile_minimal"] as const;

/** Toutes les semaines qu'une personne qui débute peut voir avant son compte. */
export function sampleWeeks(): Record<string, SampleWeek> {
  const library = withCatalogue([], new Set(["catalogue"]));
  return Object.fromEntries(WEEK_PLACES.flatMap((lieu) => WEEK_COUNTS.map((seances) => [
    `${lieu}-${seances}`,
    firstProgramDays({ annees: "jamais", seances, duree: "45", lieu }, library).map((d) => ({
      day: d.dayLabel, lines: d.exercises.map((e): [string, string] => [e.name, `${e.sets} × ${e.reps}`]),
    })),
  ])));
}
