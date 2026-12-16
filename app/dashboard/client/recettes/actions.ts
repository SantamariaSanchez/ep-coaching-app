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

// Aliments réels envoyés par le client : forme vérifiée, quantités bornées.
function cleanFoodsUsed(v: unknown): { food_id: string; grams: number }[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > 40) return null;
  const out: { food_id: string; grams: number }[] = [];
  for (const x of v) {
    const id = typeof x?.food_id === "string" ? x.food_id : "";
    const g = Number(x?.grams);
    if (!id || id.length > 64 || !Number.isFinite(g) || g <= 0 || g > 2000) return null;
    out.push({ food_id: id, grams: Math.round(g * 10) / 10 });
  }
  return out;
}

export async function createCommunityRecipe(
  input: CommunityRecipeInput
): Promise<{ error?: string; id?: string; kcal?: number }> {
  try {
    // requireAuth() plutôt qu'un getUser() nu : la publication est ouverte
    // aux clients comme au coach, mais reste une écriture, donc soumise à la
    // 2FA quand le compte l'a activée.
    const guard = await requireAuth();
    if (!guard.ok) return { error: guard.error };
    const supabase = await createServerSupabase();

    const foodsUsed = cleanFoodsUsed(input.foods_used);
    const hasFoods = Boolean(foodsUsed);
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
        foods_used: foodsUsed,
      })
      .select("id")
      .single();

    if (error) return { error: "Erreur lors de la publication de la recette." };

    revalidatePath("/dashboard/client/recettes");
    revalidatePath("/dashboard/coach/recettes");
    return { id: data.id, kcal: r.kcal };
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

// Modifier sa recette (chantier Recettes, 15/12/2026) : jusqu'ici on ne
// pouvait que la supprimer et la republier. Réservé à l'auteur : un coach
// modère en supprimant, il ne réécrit pas la recette d'un membre. Pas de
// policy RLS « update » sur community_recipes : on vérifie l'auteur ici puis
// on écrit avec le client admin, filtré sur id ET author_id.
export async function updateCommunityRecipe(
  id: string,
  input: CommunityRecipeInput
): Promise<{ error?: string; id?: string; kcal?: number; foodsKept?: boolean }> {
  try {
    const guard = await requireAuth();
    if (!guard.ok) return { error: guard.error };

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("community_recipes")
      .select("author_id, ingredients, foods_used")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return { error: "Recette introuvable." };
    if (existing.author_id !== guard.userId) {
      return { error: "Tu ne peux modifier que tes propres recettes." };
    }

    // Les aliments réels (bouton « Loguer aujourd'hui ») ne restent valables
    // que si la liste d'ingrédients n'a pas bougé.
    const sameIngredients =
      JSON.stringify((existing.ingredients ?? []).map((x: string) => x.trim()).filter(Boolean)) ===
      JSON.stringify(input.ingredients.map((x) => x.trim()).filter(Boolean));
    const keepFoods = sameIngredients && Array.isArray(existing.foods_used) && existing.foods_used.length > 0;
    // Valeurs recalculées depuis les ingrédients dans le formulaire : on
    // enregistre les nouveaux aliments réels à la place des anciens.
    const newFoods = cleanFoodsUsed(input.foods_used);

    const checked = validateRecipeDraft(input, { kcalFromCatalog: keepFoods || !!newFoods });
    if (!checked.ok) return { error: checked.error };
    const r = checked.value;

    const { error } = await admin
      .from("community_recipes")
      .update({
        ...r,
        region: r.region || null,
        tip: r.tip || null,
        foods_used: newFoods ?? (keepFoods ? existing.foods_used : null),
      })
      .eq("id", id)
      .eq("author_id", guard.userId);
    if (error) return { error: "Erreur lors de l'enregistrement." };

    revalidatePath("/dashboard/client/recettes");
    revalidatePath("/dashboard/coach/recettes");
    return { id, kcal: r.kcal, foodsKept: keepFoods || !!newFoods };
  } catch (e) {
    console.error("updateCommunityRecipe error:", e);
    return { error: "Erreur inattendue." };
  }
}

// Collections de recettes (table recipe_collections, migration
// 20261216_recipe_collections.sql). Le client envoie l'état complet de SES
// collections ; on le nettoie puis on remplace ses lignes.
export async function saveRecipeCollections(collections: unknown): Promise<{ error?: string }> {
  try {
    const guard = await requireAuth();
    if (!guard.ok) return { error: guard.error };
    const { cleanCollections, collectionsToRows } = await import("@/lib/recipe-collections");
    const rows = collectionsToRows(guard.userId, cleanCollections(collections));
    const admin = createAdminClient();
    const { error: delError } = await admin.from("recipe_collections").delete().eq("user_id", guard.userId);
    if (delError) return { error: "Impossible d'enregistrer ta collection." };
    if (rows.length > 0) {
      const { error } = await admin.from("recipe_collections").insert(rows);
      if (error) return { error: "Impossible d'enregistrer ta collection." };
    }
    return {};
  } catch {
    return { error: "Erreur inattendue." };
  }
}
