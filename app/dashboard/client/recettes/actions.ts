"use server";

import { createServerSupabase } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth-guards";
import { getUser, getProfile } from "@/utils/auth";
import { getAccessType } from "@/utils/auth-client";
import { checkRateLimit } from "@/lib/rate-limit";
import { FREE_RECIPE_GENERATIONS_PER_MONTH } from "@/lib/free-tier";
import { validateRecipeDraft } from "@/lib/recipe-validation";
import type {
  Allergen,
  Diet,
  MealType,
  Phase,
  Season,
  Temp,
} from "@/lib/recipes-data";

const RECIPE_GENERATION_WINDOW_SECONDS = 30 * 24 * 60 * 60;

// Quota du créateur de recette pour un membre gratuit (voir lib/free-tier.ts,
// demande du 2026-09-08 : "des limites sur par exemple la génération de
// recette"). Un coach ou un client accompagné n'a jamais de limite.
// Consomme un jeton à chaque appel : le composant n'appelle cette action
// qu'au moment réel de générer une recette, jamais en boucle.
export async function checkRecipeGenerationQuota(): Promise<{ allowed: boolean; message?: string }> {
  const user = await getUser();
  if (!user) return { allowed: false, message: "Connecte-toi pour créer une recette." };

  const profile = await getProfile(user.id);
  const accessType = getAccessType(profile);
  if (accessType !== "membre_gratuit") return { allowed: true };

  const result = await checkRateLimit(
    `recipe-gen:${user.id}`,
    FREE_RECIPE_GENERATIONS_PER_MONTH,
    RECIPE_GENERATION_WINDOW_SECONDS
  );
  if (result.allowed) return { allowed: true };

  return {
    allowed: false,
    message: `Tu as utilisé tes ${FREE_RECIPE_GENERATIONS_PER_MONTH} générations gratuites de ce mois-ci. Passe en accompagnement pour un accès illimité.`,
  };
}

export interface CommunityRecipeInput {
  name: string;
  meal: MealType;
  diet: Diet[];
  phases: Phase[];
  season: Season[];
  temp: Temp;
  texture: string[];
  price: 1 | 2 | 3;
  region: string;
  prep_minutes: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  allergens: Allergen[];
  ingredients: string[];
  steps: string[];
  tip: string;
  // Présent seulement pour les recettes issues du créateur de repas (voir
  // migration 20260808b) — permet le bouton "Loguer aujourd'hui".
  foods_used?: { food_id: string; grams: number }[];
}

export async function createCommunityRecipe(
  input: CommunityRecipeInput
): Promise<{ error?: string; id?: string }> {
  try {
    // requireAuth() plutôt qu'un getUser() nu : la publication est ouverte
    // aux clients comme au coach, mais reste une écriture, donc soumise à la
    // 2FA quand le compte l'a activée.
    const guard = await requireAuth();
    if (!guard.ok) return { error: guard.error };
    const supabase = await createServerSupabase();

    const hasFoods = Boolean(input.foods_used && input.foods_used.length > 0);
    const checked = validateRecipeDraft(input, { kcalFromCatalog: hasFoods });
    if (!checked.ok) return { error: checked.error };
    const r = checked.value;

    const { data, error } = await supabase
      .from("community_recipes")
      .insert({
        author_id: guard.userId,
        ...r,
        region: r.region || null,
        tip: r.tip || null,
        foods_used: hasFoods ? input.foods_used : null,
      })
      .select("id")
      .single();

    if (error) return { error: "Erreur lors de la publication de la recette." };

    revalidatePath("/dashboard/client/recettes");
    revalidatePath("/dashboard/coach/recettes");
    return { id: data.id };
  } catch (e) {
    console.error("createCommunityRecipe error:", e);
    return { error: "Erreur inattendue." };
  }
}

export async function deleteCommunityRecipe(id: string): Promise<{ error?: string }> {
  try {
    const guard = await requireAuth();
    if (!guard.ok) return { error: guard.error };

    // Défense en profondeur : la RLS autorise déjà l'auteur ou un coach,
    // on redit la même règle ici plutôt que de dépendre d'elle seule.
    const admin = createAdminClient();
    const { data: recipe } = await admin
      .from("community_recipes")
      .select("author_id")
      .eq("id", id)
      .maybeSingle();
    if (!recipe) return { error: "Recette introuvable." };
    if (recipe.author_id !== guard.userId && guard.role !== "coach") {
      return { error: "Tu ne peux supprimer que tes propres recettes." };
    }

    const supabase = await createServerSupabase();
    const { error } = await supabase.from("community_recipes").delete().eq("id", id);
    if (error) return { error: "Erreur lors de la suppression." };

    revalidatePath("/dashboard/client/recettes");
    revalidatePath("/dashboard/coach/recettes");
    return {};
  } catch (e) {
    console.error("deleteCommunityRecipe error:", e);
    return { error: "Erreur inattendue." };
  }
}
