import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getCommunityRecipes } from "@/utils/community-recipes";
import { getAllFoods } from "@/utils/nutrition";
import { getClientIntake } from "@/utils/client-intake";
import RecipesClient from "@/components/recipes/RecipesClient";
import { getRecipeCollections } from "@/utils/recipe-collections";
import { createCommunityRecipe, updateCommunityRecipe, deleteCommunityRecipe, saveRecipeCollections } from "@/app/dashboard/client/recettes/actions";
import { createCustomFood } from "@/app/dashboard/client/nutrition/actions";

export default async function CoachRecettesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const { q } = await searchParams;

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client/recettes");

  const [communityRecipes, foods, intake, collections] = await Promise.all([
    getCommunityRecipes(),
    getAllFoods(),
    getClientIntake(user.id),
    getRecipeCollections(user.id),
  ]);

  return (
    <div className="px-4 sm:px-6 py-8 max-w-6xl mx-auto pb-24 md:pb-8 page-transition">
      <h1 className="sr-only">{t("Recettes & idées repas")}</h1>

      <RecipesClient
        communityRecipes={communityRecipes}
        foods={foods}
        currentUserId={user.id}
        isCoach={true}
        points={0}
        isSubscribed={false}
        createRecipe={createCommunityRecipe}
        updateRecipe={updateCommunityRecipe}
        deleteRecipe={deleteCommunityRecipe}
        createCustomFood={createCustomFood}
        presetDiet={intake?.diet_type ?? null}
        presetAllergens={intake ? intake.allergens : null}
        initialSearch={q}
        initialCollections={collections}
        saveCollections={saveRecipeCollections}
      />
    </div>
  );
}
