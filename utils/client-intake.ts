import { cache } from "react";
import { createAdminClient } from "@/lib/supabase-admin";
import type { Allergen } from "@/lib/recipes-data";

export interface ClientIntake {
  id: string;
  client_id: string;
  date_of_birth: string | null;
  gender: "Homme" | "Femme" | "Autre" | null;
  height_cm: number | null;
  occupation: string | null;
  work_hours: string | null;
  schedule_type: "fixe" | "variable" | null;
  goal_3_months: string | null;
  goal_12_months: string | null;
  how_coach_can_help: string | null;
  avg_daily_steps: number | null;
  wearable_device: string | null;
  stress_level: number | null;
  sleep_quality: number | null;
  sleep_hours: number | null;
  health_issues: string | null;
  injuries: string | null;
  meals_current: number | null;
  meals_ideal: number | null;
  typical_day: string | null;
  known_calories: number | null;
  known_protein: number | null;
  known_carbs: number | null;
  known_fat: number | null;
  cheat_meals_per_week: number | null;
  cheat_meal_impact: string | null;
  supplement_budget: number | null;
  disliked_foods: string | null;
  liked_foods: string | null;
  dietary_restrictions: string | null;
  diet_type: "omnivore" | "vegetarien" | "vegan" | "pescetarien" | null;
  allergens: Allergen[];
  plan_preference: "fixe" | "flexible" | null;
  calorie_preference: "lineaire" | "variable" | null;
  sessions_current: number | null;
  sessions_desired: number | null;
  session_duration: string | null;
  availability: string | null;
  cardio_preference: string | null;
  current_routine: string | null;
  exercises_that_work: string | null;
  exercises_problematic: string | null;
  preferred_split: string | null;
  disliked_equipment: string | null;
  // Où le client s'entraîne réellement — conditionne quel matériel peut lui
  // être suggéré/utilisé sans que ça reste au hasard (voir lib/plan-generator).
  training_access: "salle" | "domicile_equipe" | "domicile_minimal" | null;
  gym_name: string | null;
  gym_link: string | null;
  additional_notes: string | null;
  /** Ce qui a donné envie au client de rejoindre le coach (contenu, hésitation) : alimente la création de contenu. */
  why_joined?: string | null;
  why_me?: string | null;
  /** Ce qui l'a fait hésiter avant de se lancer : les objections à traiter dans le contenu. */
  why_hesitated?: string | null;
  resting_heart_rate: number | null;
  cycle_length_days: number | null;
  hormonal_contraceptive: string | null;
  known_nutrition_text: string | null;
  gym_photo_paths: string[];
  physique_photo_paths: string[];
  updated_at: string;
}

export type ClientIntakeInput = Omit<ClientIntake, "id" | "client_id" | "updated_at">;

// Client admin (bypass RLS) — le client lié aux cookies (RLS) renvoyait
// systématiquement une ligne vide en lecture, faisant croire que la fiche
// client ne s'enregistrait jamais alors que l'écriture (déjà en admin,
// voir intake/actions.ts) fonctionnait bien.
export async function getClientIntake(clientId: string): Promise<ClientIntake | null> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("client_intake")
      .select("*")
      .eq("client_id", clientId)
      .maybeSingle();
    if (error) {
      console.error("getClientIntake:", error.message);
      return null;
    }
    if (!data) return null;
    // Une liste vide peut être NULL en base : une fiche jamais ouverte faisait planter la page de la cliente.
    const intake = data as ClientIntake;
    return { ...intake, allergens: intake.allergens ?? [], gym_photo_paths: intake.gym_photo_paths ?? [], physique_photo_paths: intake.physique_photo_paths ?? [] };
  } catch (e) {
    console.error("getClientIntake:", e);
    return null;
  }
}

/** Son régime seul, pour les photos de ses repas. Lu une fois par page. */
export const getDietType = cache(async (userId: string): Promise<string | null> => {
  const { data } = await createAdminClient().from("client_intake").select("diet_type").eq("client_id", userId).maybeSingle();
  return (data as { diet_type?: string | null } | null)?.diet_type ?? null;
});

/** Questionnaire de coaching vraiment rempli : une ligne peut exister avec seulement sa taille ou sa salle. */
export function intakeComplete(intake: Pick<ClientIntake, "goal_3_months"> | null): boolean {
  return !!intake?.goal_3_months?.trim();
}

// Pour la liste des clients (item 14 du chantier 50 idées) : repérer d'un
// coup d'œil qui n'a jamais terminé sa fiche. "Complète" ne veut pas dire
// "toutes les colonnes remplies" — goal_3_months est rempli tard dans le
// formulaire d'onboarding, donc sa présence suffit à distinguer une fiche
// vraiment terminée d'une ligne vide créée puis abandonnée en route (vu en
// base : un profil avec seulement `gender` renseigné).
export async function getClientsIntakeCompletion(clientIds: string[]): Promise<Record<string, boolean>> {
  if (clientIds.length === 0) return {};
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("client_intake")
      .select("client_id, goal_3_months")
      .in("client_id", clientIds);

    const complete = new Set(
      ((data as { client_id: string; goal_3_months: string | null }[] | null) ?? [])
        .filter((r) => r.goal_3_months != null && r.goal_3_months.trim() !== "")
        .map((r) => r.client_id)
    );
    const result: Record<string, boolean> = {};
    for (const id of clientIds) result[id] = complete.has(id);
    return result;
  } catch {
    return {};
  }
}
