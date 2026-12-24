import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-guards";
import { getExerciseLibrary } from "@/utils/exercise-library";
import { getTrainingPlace } from "@/utils/training-gyms";
import { shownExercises } from "@/lib/exercise-view";
import { enforceRateLimit, PRESETS } from "@/lib/rate-limit";

// Lecture seule, ouverte à tout membre connecté — sert le picker d'exercice
// de la séance (recherche + sélection) sans exposer utils/exercise-library.ts
// (client admin Supabase) au bundle client.
export async function GET(req: Request) {
  const guard = await requireAuth();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: 403 });

  // La route renvoie la bibliotheque entiere : sans quota, elle sert de
  // robinet pour recopier tout le contenu de l'appli.
  const limited = await enforceRateLimit(
    `exercise-library:${guard.userId}`,
    PRESETS.expensiveRead.limit,
    PRESETS.expensiveRead.windowSeconds
  );
  if (limited) return limited;

  // ?here=1 : seulement ce qui se fait là où elle s'entraîne.
  const here = new URL(req.url).searchParams.has("here");
  const [all, place] = await Promise.all([getExerciseLibrary(), here ? getTrainingPlace(guard.userId) : null]);
  const exercises = here ? shownExercises(all, place) : all;
  return NextResponse.json({ exercises });
}
