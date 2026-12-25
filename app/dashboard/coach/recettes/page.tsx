import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getCommunityRecipes } from "@/utils/community-recipes";
import { getAllFoods } from "@/utils/nutrition";
import { getClientIntake } from "@/utils/client-intake";
import RecipesClient from "@/components/recipes/RecipesClient";
import { getRecipeCollections } from "@/utils/recipe-collections";
import { createCommunityRecipe, updateCommunityRecipe, deleteCommunityRecipe, saveRecipeCollections } from "@/app/dashboard/client/recettes/actions";
import { createCustomFood, createSavedMeal } from "@/app/dashboard/client/nutrition/actions";

export default async function CoachRecettesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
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
    <div className="page-transition ep-page-medium" style={{ padding: "20px 16px 110px" }}>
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
        intake={intake}
        keepMeal={createSavedMeal}
        initialSearch={q}
        initialCollections={collections}
        saveCollections={saveRecipeCollections}
      />
    </div>
  );
}
