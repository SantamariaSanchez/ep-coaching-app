import { isHomeMovement, movementOf } from "@/lib/exercise-catalogue";
import { equipmentFilterFor, exerciseFeasible, hasGymStations, templateFor, type GymLike } from "@/lib/gym-equipment";

// La liste des exercices (24/12/2026) : ce qui se montre selon l'endroit où elle
// s'entraîne, et par quoi remplacer un mouvement. Fichier pur, testé dans
// lib/__tests__/exercise-view.test.ts.

interface Listed { name: string; muscle_group: string; muscle_subgroup: string | null; equipment: string | null; category: string | null }

export const CARDIO_GROUP = "Full Body / Cardio";

/** L'endroit où elle s'entraîne, quand aucune salle n'est enregistrée. */
export function placeFrom(access: string | null | undefined): GymLike | null {
  if (access === "domicile_equipe") return { kind: "home_gym", equipment: templateFor("home_gym")?.equipment ?? [] };
  if (access === "domicile_minimal") return { kind: "poids_du_corps", equipment: [] };
  return null;
}

/** En salle, jamais d'exercice de maison ; ailleurs, seulement ce qui se fait avec son matériel. */
export function shownExercises<T extends Listed>(list: T[], place: GymLike | null): T[] {
  const equipment = equipmentFilterFor(place);
  const inGym = hasGymStations(equipment);
  return list.filter((e) => !(inGym && isHomeMovement(e.name)) && exerciseFeasible(e, equipment));
}

/** 3 mouvements pour quand la machine est prise : même muscle, la même zone d'abord, puis le même genre d'effort. */
export function standIns<T extends Listed>(ex: Listed, list: T[], limit = 3): T[] {
  if (ex.muscle_group === CARDIO_GROUP) return [];
  const score = (e: T) => (e.muscle_subgroup === ex.muscle_subgroup ? 0 : 2) + (e.category === ex.category ? 0 : 1);
  return list
    .filter((e) => e.name !== ex.name && e.muscle_group === ex.muscle_group)
    .sort((a, b) => score(a) - score(b))
    .slice(0, limit);
}

export interface Best { kg: number; reps: number | null }

/** Sa meilleure série par mouvement : « Tirage vertical prise serrée » compte pour « Tirage vertical ». */
export function bestByMovement(records: { exercise_name: string; weight_kg: number; reps: number | null }[]): Record<string, Best> {
  const out: Record<string, Best> = {};
  for (const r of records) {
    const key = movementOf(r.exercise_name)?.name ?? r.exercise_name;
    const was = out[key];
    if (!was || r.weight_kg > was.kg || (r.weight_kg === was.kg && (r.reps ?? 0) > (was.reps ?? 0))) out[key] = { kg: r.weight_kg, reps: r.reps };
  }
  return out;
}

/** Une recherche YouTube toute prête, pour voir le geste. */
export function demoSearchUrl(name: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} exécution technique musculation`)}`;
}
