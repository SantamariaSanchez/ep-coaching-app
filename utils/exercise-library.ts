import { createAdminClient } from "@/lib/supabase-admin";
import { unstable_cache } from "next/cache";
import { MOVEMENTS } from "@/lib/exercise-catalogue";

export type ExerciseCategory = "compose" | "isolation";
export type ExerciseDifficulty = "debutant" | "intermediaire" | "avance";

export interface LibraryExercise {
  id: string;
  name: string;
  muscle_group: string;
  muscle_subgroup: string | null;
  equipment: string | null;
  brand: string | null;
  category: ExerciseCategory | null;
  difficulty: ExerciseDifficulty | null;
  instructions: string | null;
  video_url: string | null;
  /** Photo (bucket exercise-images ou lien). Avec video_url : la démonstration montrée au client. */
  image_url: string | null;
  created_by: string | null;
  is_official: boolean;
  created_at: string;
  // Attributs de classification — visibles/filtrables uniquement côté coach
  // dans le constructeur de programme, jamais affichés au client en séance.
  position: string | null;
  freedom_of_movement: string | null;
  is_unilateral: boolean | null;
  microloadable: boolean | null;
  easy_to_replicate: string | null;
  learning_difficulty: string | null;
  stability_demand: string | null;
  accessibility: string | null;
  // Adaptations/accessoires/installation — distinct des instructions
  // d'exécution du mouvement (voir migration 20260808b).
  setup_notes: string | null;
  // Bagage d'accessoires choisi explicitement par le coach pour CET
  // exercice (noms tirés de ACCESSORY_CATALOG, lib/session-accessories.ts)
  // — voir migration 20260910a. Vide = pas encore renseigné : depuis le
  // 2026-09-10 rien ne s'affiche en séance dans ce cas (plus de devinette
  // par mots-clés utilisée comme filet, voir accessoriesForSession).
  accessories: string[];
  /** Ancienne ligne, gardée pour les programmes déjà écrits, jamais proposée. */
  archived_at?: string | null;
}

// Quasi identique d'un chargement à l'autre (référence partagée, voir
// commentaire ci-dessous). Mise en cache 1h ; createExercise/
// updateExercise/archiveExercise
// (app/dashboard/client/exercises/actions.ts) purgent le tag
// "exercise-library" dès qu'un exercice change.
const ORDER = new Map(MOVEMENTS.map((m, i) => [m.name, i]));

/** Tout, anciennes lignes comprises : pour retrouver la photo ou le matériel d'un programme déjà écrit. */
export const getExerciseArchive = unstable_cache(
  async (): Promise<LibraryExercise[]> => {
    try {
      // Shared reference content (not user-scoped) — read via the admin client
      // so display never depends on RLS being configured a particular way on
      // this table (it's meant to be world-readable for every signed-in member).
      const supabase = createAdminClient();
      const { data } = await supabase
        .from("exercise_library")
        .select("*")
        .order("muscle_group")
        .order("name");
      return (data as LibraryExercise[]) ?? [];
    } catch {
      return [];
    }
  },
  ["exercise-library", "v2"],
  { tags: ["exercise-library"], revalidate: 3600 }
);

/**
 * Un mouvement ajouté au catalogue sert tout de suite, sans attendre sa ligne
 * en base. Base illisible (liste vide) : rien, comme avant.
 */
export function withCatalogue(rows: LibraryExercise[], known: ReadonlySet<string>): LibraryExercise[] {
  if (known.size === 0) return rows;
  const missing = MOVEMENTS.filter((m) => !known.has(m.name)).map((m): LibraryExercise => ({
    id: `mouvement:${m.name}`, name: m.name, muscle_group: m.group, muscle_subgroup: m.zone, equipment: m.equipment, brand: null,
    category: m.category, difficulty: "debutant", instructions: m.how, video_url: null, image_url: null, created_by: null, is_official: true,
    created_at: "", position: null, freedom_of_movement: null, is_unilateral: null, microloadable: null, easy_to_replicate: null,
    learning_difficulty: null, stability_demand: null, accessibility: null, setup_notes: null, accessories: [], archived_at: null,
  }));
  return [...rows, ...missing];
}

/** Ce qui est proposé : le catalogue, dans son ordre, puis les exercices créés à la main. */
export async function getExerciseLibrary(): Promise<LibraryExercise[]> {
  const all = await getExerciseArchive();
  const rows = withCatalogue(all.filter((r) => !r.archived_at), new Set(all.map((r) => r.name)));
  return rows.sort((a, b) => (ORDER.get(a.name) ?? 999) - (ORDER.get(b.name) ?? 999));
}

// Carte nom -> bagage d'accessoires choisi, pour accessoriesForSession
// (lib/session-accessories.ts). Un seul point d'appel plutôt que de refaire
// le Object.fromEntries à chaque page qui affiche "à prévoir" (Programme,
// Logbook, séance en cours, aperçu du jour côté coach).
export async function getAccessoriesByExerciseName(): Promise<Record<string, string[]>> {
  const library = await getExerciseArchive();
  // Sans les vides : 740 anciens noms partaient pour rien vers le téléphone.
  return Object.fromEntries(library.filter((ex) => ex.accessories?.length).map((ex) => [ex.name, ex.accessories]));
}
