import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import { getCommunityRecipes } from "@/utils/community-recipes";
import { getAllFoods } from "@/utils/nutrition";
import { getTotalPoints } from "@/lib/gamification";
import { getClientIntake } from "@/utils/client-intake";
import { goalToPhase } from "@/lib/recipes-data";
import RecipesClient from "@/components/recipes/RecipesClient";
import { getRecipeCollections } from "@/utils/recipe-collections";
import { createCommunityRecipe, updateCommunityRecipe, deleteCommunityRecipe, checkRecipeGenerationQuota, saveRecipeCollections } from "./actions";
import { createCustomFood, addFoodLog } from "@/app/dashboard/client/nutrition/actions";

export default async function ClientRecettesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const { q } = await searchParams;

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/recettes");

  const [communityRecipes, foods, points, intake, collections] = await Promise.all([
    getCommunityRecipes(),
    getAllFoods(),
    getTotalPoints(user.id),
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
        isCoach={false}
        points={points}
        isSubscribed={isSubscribed(profile)}
        createRecipe={createCommunityRecipe}
        updateRecipe={updateCommunityRecipe}
        deleteRecipe={deleteCommunityRecipe}
        checkGenerationQuota={checkRecipeGenerationQuota}
        createCustomFood={createCustomFood}
        addFoodLog={addFoodLog}
        presetDiet={intake?.diet_type ?? null}
        presetAllergens={intake ? intake.allergens : null}
        recommendedPhase={goalToPhase(profile?.goal)}
        initialSearch={q}
        initialCollections={collections}
        saveCollections={saveRecipeCollections}
      />
    </div>
  );
}
