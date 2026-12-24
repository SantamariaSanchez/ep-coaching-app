// La bibliothèque officielle : exactement le catalogue de mouvements
// (lib/exercise-catalogue.ts). Avant le 24/12/2026 elle comptait plus de 700
// lignes, doublons et marques compris : elles sont archivées en base, plus
// jamais proposées.
import { MOVEMENTS } from "@/lib/exercise-catalogue";
import type { ExerciseCategory, ExerciseDifficulty } from "@/utils/exercise-library";

export interface SeedExercise {
  name: string;
  muscle_group: string;
  muscle_subgroup: string | null;
  equipment: string | null;
  category: ExerciseCategory | null;
  difficulty: ExerciseDifficulty | null;
  instructions: string | null;
  brand: string | null;
}

export const EXERCISE_LIBRARY_SEED: SeedExercise[] = MOVEMENTS.map((m) => ({
  name: m.name,
  muscle_group: m.group,
  muscle_subgroup: m.zone,
  equipment: m.equipment,
  category: m.category,
  difficulty: "debutant",
  instructions: m.how,
  brand: null,
}));
