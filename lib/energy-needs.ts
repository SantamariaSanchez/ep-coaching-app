// Dépense estimée d'une personne, à partir de sa fiche. Une seule formule pour
// tout le calcul (le formulaire du coach et l'espace diète). Les ajustements
// de phase et les macros viennent de lib/coaching-knowledge.ts.

export const TRAINING_TYPES = [
  { label: "Musculation", kcal_per_hour: 45 },
  { label: "Cardio léger", kcal_per_hour: 200 },
  { label: "Cardio modéré", kcal_per_hour: 350 },
  { label: "Cardio intense", kcal_per_hour: 500 },
];

export interface EnergyInput {
  gender: string;
  weight: number;
  height: number;
  age: number;
  trainingType?: string | null;
  sessionsPerWeek?: number | null;
  sessionMinutes?: number | null;
  stepsPerDay?: number | null;
  /** Activité au travail en kcal, sans les pas (comptés à part). */
  activityKcal?: number | null;
}

/** Métabolisme de base (Mifflin-St Jeor), séances, quotidien et digestion. Null si la fiche est incomplète. */
export function estimateEnergy(i: EnergyInput): { bmr: number; eat: number; neat: number; tef: number; tdee: number } | null {
  if (!(i.weight > 0) || !(i.height > 0) || !(i.age > 0)) return null;
  const bmr = 10 * i.weight + 6.25 * i.height - 5 * i.age + (i.gender === "Homme" ? 5 : -161);
  const perHour = TRAINING_TYPES.find((t) => t.label === i.trainingType)?.kcal_per_hour ?? 45;
  const eat = (perHour * ((i.sessionMinutes || 0) / 60) * (i.sessionsPerWeek || 0)) / 7;
  const neat = (i.stepsPerDay || 0) * 0.04 + (i.activityKcal || 0);
  const tef = 0.1 * (bmr + eat + neat);
  return { bmr, eat, neat, tef, tdee: bmr + eat + neat + tef };
}
