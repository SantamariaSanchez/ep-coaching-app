"use server";

import { createAdminClient } from "@/lib/supabase-admin";
import { canEditSharedEntry, SHARED_EDIT_DENIED } from "@/lib/shared-library-guard";
import { requireAuth } from "@/lib/auth-guards";
import { revalidatePath, updateTag } from "next/cache";
import type { ExerciseCategory, ExerciseDifficulty } from "@/utils/exercise-library";

export interface CreateExerciseInput {
  name: string;
  muscle_group: string;
  muscle_subgroup: string | null;
  equipment: string | null;
  brand: string | null;
  category: ExerciseCategory | null;
  difficulty: ExerciseDifficulty | null;
  instructions: string | null;
  // Attributs de classification — coach only, jamais montrés au client.
  position?: string | null;
  freedom_of_movement?: string | null;
  is_unilateral?: boolean | null;
  microloadable?: boolean | null;
  easy_to_replicate?: string | null;
  learning_difficulty?: string | null;
  stability_demand?: string | null;
  accessibility?: string | null;
  // Adaptations/accessoires/installation — voir migration 20260808b.
  setup_notes?: string | null;
  // Bagage d'accessoires choisi explicitement (voir migration 20260910a).
  accessories?: string[];
  // Médias (coach uniquement) : vidéo (lien ou fichier) et photo.
  video_url?: string | null;
  image_url?: string | null;
}

// Open to every authenticated member (free or paying client, or coach) —
// the whole point is to let the community enrich the library together.
export async function createExercise(input: CreateExerciseInput): Promise<{ error?: string; id?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  if (!input.name.trim()) return { error: "Le nom de l'exercice est requis." };
  if (!input.muscle_group) return { error: "Le groupe musculaire est requis." };

  try {
    // Admin client — bypasses RLS regardless of how the table was set up,
    // since this is shared reference content, not user-scoped data.
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("exercise_library")
      .insert({
        name: input.name.trim(),
        muscle_group: input.muscle_group,
        muscle_subgroup: input.muscle_subgroup,
        equipment: input.equipment,
        brand: input.brand,
        category: input.category,
        difficulty: input.difficulty,
        instructions: input.instructions?.trim() || null,
        position: input.position ?? null,
        freedom_of_movement: input.freedom_of_movement ?? null,
        is_unilateral: input.is_unilateral ?? null,
        microloadable: input.microloadable ?? null,
        easy_to_replicate: input.easy_to_replicate ?? null,
        learning_difficulty: input.learning_difficulty ?? null,
        stability_demand: input.stability_demand ?? null,
        accessibility: input.accessibility ?? null,
        ...(guard.role === "coach"
          ? { video_url: input.video_url?.trim() || null, image_url: input.image_url?.trim() || null }
          : {}),
        created_by: guard.userId,
        is_official: false,
      })
      .select("id")
      .single();

    if (error || !data) return { error: "Erreur lors de la création." };

    revalidatePath("/dashboard/client/exercises");
    revalidatePath("/dashboard/coach/exercises");
    updateTag("exercise-library");
    return { id: data.id };
  } catch (e) {
    console.error("createExercise error:", e);
    return { error: "Erreur inattendue." };
  }
}

// Chacun corrige les exercices qu'il a créés ; les autres sont au fondateur
// (canEditSharedEntry). Photo et vidéo : le coach seulement.
export async function updateExercise(
  id: string,
  fields: Partial<CreateExerciseInput>
): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  if (!(await canEditSharedEntry(guard.userId, "exercise_library", id))) return { error: SHARED_EDIT_DENIED };

  try {
    const supabase = createAdminClient();
    const updateData: Record<string, unknown> = {};
    if (fields.name !== undefined) updateData.name = fields.name.trim();
    if (fields.muscle_group !== undefined) updateData.muscle_group = fields.muscle_group;
    if (fields.muscle_subgroup !== undefined) updateData.muscle_subgroup = fields.muscle_subgroup;
    if (fields.equipment !== undefined) updateData.equipment = fields.equipment;
    if (fields.brand !== undefined) updateData.brand = fields.brand;
    if (fields.category !== undefined) updateData.category = fields.category;
    if (fields.difficulty !== undefined) updateData.difficulty = fields.difficulty;
    if (fields.instructions !== undefined) updateData.instructions = fields.instructions?.trim() || null;
    if (guard.role === "coach" && fields.video_url !== undefined) updateData.video_url = fields.video_url?.trim() || null;
    if (guard.role === "coach" && fields.image_url !== undefined) updateData.image_url = fields.image_url?.trim() || null;
    if (fields.position !== undefined) updateData.position = fields.position;
    if (fields.freedom_of_movement !== undefined) updateData.freedom_of_movement = fields.freedom_of_movement;
    if (fields.is_unilateral !== undefined) updateData.is_unilateral = fields.is_unilateral;
    if (fields.microloadable !== undefined) updateData.microloadable = fields.microloadable;
    if (fields.easy_to_replicate !== undefined) updateData.easy_to_replicate = fields.easy_to_replicate;
    if (fields.learning_difficulty !== undefined) updateData.learning_difficulty = fields.learning_difficulty;
    if (fields.stability_demand !== undefined) updateData.stability_demand = fields.stability_demand;
    if (fields.accessibility !== undefined) updateData.accessibility = fields.accessibility;
    if (fields.setup_notes !== undefined) updateData.setup_notes = fields.setup_notes?.trim() || null;
    if (fields.accessories !== undefined) updateData.accessories = fields.accessories;

    const { error } = await supabase.from("exercise_library").update(updateData).eq("id", id);
    if (error) return { error: "Erreur lors de la mise à jour." };

    revalidatePath("/dashboard/client/exercises");
    revalidatePath("/dashboard/coach/exercises");
    updateTag("exercise-library");
    return {};
  } catch (e) {
    console.error("updateExercise error:", e);
    return { error: "Erreur inattendue." };
  }
}

/**
 * Retiré de la liste, jamais effacé : un programme déjà écrit garde sa photo et
 * son matériel. `gone: false` le remet (bouton « Annuler »).
 */
export async function archiveExercise(id: string, gone: boolean): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  if (!(await canEditSharedEntry(guard.userId, "exercise_library", id))) return { error: SHARED_EDIT_DENIED };

  try {
    const { error } = await createAdminClient().from("exercise_library").update({ archived_at: gone ? new Date().toISOString() : null }).eq("id", id);
    if (error) return { error: "Erreur lors de la suppression." };

    revalidatePath("/dashboard/client/exercises");
    revalidatePath("/dashboard/coach/exercises");
    updateTag("exercise-library");
    return {};
  } catch (e) {
    console.error("archiveExercise error:", e);
    return { error: "Erreur inattendue." };
  }
}
