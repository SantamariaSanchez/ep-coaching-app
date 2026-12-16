import { createAdminClient } from "@/lib/supabase-admin";
import { rowsToCollections, type RecipeCollections } from "@/lib/recipe-collections";

/** null quand la table n'existe pas encore (migration 20261216 pas lancée) : le bouton reste caché. */
export async function getRecipeCollections(userId: string): Promise<RecipeCollections | null> {
  try {
    const { data, error } = await createAdminClient()
      .from("recipe_collections")
      .select("collection, recipe_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(2000);
    if (error) return null;
    return rowsToCollections((data ?? []) as { collection: string; recipe_id: string }[]);
  } catch {
    return null;
  }
}
