import { redirect } from "next/navigation";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import { getCommunityRecipes } from "@/utils/community-recipes";
import { getNutritionProfile } from "@/utils/nutrition";
import { getEatingRelation } from "@/lib/eating-safety-server";
import { eatingSafetyLevel } from "@/lib/eating-safety";
import { getTotalPoints } from "@/lib/gamification";
import { getClientIntake } from "@/utils/client-intake";
import { goalToPhase, type Phase } from "@/lib/recipes-data";
import { nowInParis, todayInParis } from "@/lib/dates";
import RecipesClient from "@/components/recipes/RecipesClient";
import { getRecipeCollections } from "@/utils/recipe-collections";
import { createCommunityRecipe, updateCommunityRecipe, deleteCommunityRecipe, saveRecipeCollections } from "./actions";
import { createCustomFood, addFoodLog, createSavedMeal } from "@/app/dashboard/client/nutrition/actions";
import { logPortion } from "@/app/dashboard/client/nutrition/tracker-actions";

export default async function ClientRecettesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/");

  const { q } = await searchParams;

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/recettes");

  const [communityRecipes, points, intake, collections, needs, relation] = await Promise.all([
    getCommunityRecipes(),
    getTotalPoints(user.id),
    getClientIntake(user.id),
    getRecipeCollections(user.id),
    getNutritionProfile(user.id),
    getEatingRelation(user.id),
  ]);

  // Relation compliquée à la nourriture : des portions courantes, aucun chiffre visé.
  const aim = needs?.calories_target && eatingSafetyLevel(relation) !== "stop"
    ? { calories: needs.calories_target, proteins: needs.proteins_target ?? 0, carbs: needs.carbs_target ?? 0, fats: needs.fats_target ?? 0 }
    : null;

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "20px 16px 110px" }}>
      <RecipesClient
        communityRecipes={communityRecipes}
        currentUserId={user.id}
        isCoach={false}
        points={points}
        isSubscribed={isSubscribed(profile)}
        createRecipe={createCommunityRecipe}
        updateRecipe={updateCommunityRecipe}
        deleteRecipe={deleteCommunityRecipe}
        createCustomFood={createCustomFood}
        addFoodLog={addFoodLog}
        logPortion={logPortion}
        presetDiet={intake?.diet_type ?? null}
        intake={intake}
        aim={aim}
        keepMeal={createSavedMeal}
        recommendedPhase={(needs?.phase as Phase | null | undefined) ?? goalToPhase(profile?.goal)}
        now={{ day: todayInParis(), hour: Number(nowInParis().hhmm.slice(0, 2)) }}
        initialSearch={q}
        initialCollections={collections}
        saveCollections={saveRecipeCollections}
      />
    </div>
  );
}
