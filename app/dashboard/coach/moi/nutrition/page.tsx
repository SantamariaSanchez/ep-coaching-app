import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n-server";
import { todayInParis } from "@/lib/dates";
import { mealTimesForDate } from "@/lib/meal-times";
import { getFoodFlame } from "@/lib/food-streak-server";
import { getTrackingProfile } from "@/lib/tracking-profile-server";
import ClientNutritionView from "@/components/ui/ClientNutritionView";
import SupplementsSection from "@/components/ui/SupplementsSection";
import { getProfile, getUser } from "@/utils/auth";
import { getScheduleBlocks } from "@/utils/agenda";
import { getActiveDietPlan, getAllFoods, getLast30DaysLogs, getNutritionProfile, getTodayLogs } from "@/utils/nutrition";
import { getSavedMeals } from "@/utils/saved-meals";
import { getClientSupplements } from "@/utils/supplements";
import { getTrainingDays } from "@/utils/training-days";
import { addFoodLog, createCustomFood, createSavedMeal, deleteSavedMeal, importPlanMealsAsSavedMeals, logMealItems, removeFoodLog } from "@/app/dashboard/client/nutrition/actions";
import { deleteSupplement, setSupplementStatus, suggestSupplement } from "@/app/dashboard/coach/clients/[id]/nutrition/actions";
import { updateDietPlanMode } from "@/app/dashboard/coach/clients/[id]/nutrition/diet-plan-actions";

export const dynamic = "force-dynamic";

// La nutrition du coach : la même page que ses clientes. Le crayon ouvre l'espace diète.
export default async function CoachMonNutritionPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/auth/coach");
  const profile = await getProfile(user.id);
  if (profile?.role !== "coach") redirect("/dashboard/client");

  const today = todayInParis();
  const [nutritionProfile, todayLogs, historyLogs, foods, activePlan, supplements, savedMeals, lowAdherence, agendaMealTimes, trainingDays, flame] = await Promise.all([
    getNutritionProfile(user.id),
    getTodayLogs(user.id, today),
    getLast30DaysLogs(user.id),
    getAllFoods(),
    getActiveDietPlan(user.id),
    getClientSupplements(user.id),
    getSavedMeals(user.id),
    // Repas peu notés ces 14 jours : un suivi plus léger est proposé.
    getTrackingProfile(user.id).then((p) => p.nutrition.lowAdherence).catch(() => null),
    getScheduleBlocks(user.id).then((blocks) => mealTimesForDate(blocks, today)).catch(() => ({}) as Record<string, string>),
    getTrainingDays(user.id),
    getFoodFlame(user.id),
  ]);

  return (
    <div className="pb-24 md:pb-8 page-transition">
      <h1 className="sr-only">{t("Ma nutrition")}</h1>
      <ClientNutritionView
        today={today}
        nutritionProfile={nutritionProfile}
        initialTodayLogs={todayLogs}
        historyLogs={historyLogs}
        initialFoods={foods}
        dietMode={activePlan?.mode ?? "flexible"}
        activePlan={activePlan}
        seasonMode={profile.season_mode}
        isOwnPlan
        addFoodLog={addFoodLog}
        removeFoodLog={removeFoodLog}
        createCustomFood={createCustomFood}
        logMealItems={logMealItems}
        savedMeals={savedMeals}
        createSavedMeal={createSavedMeal}
        deleteSavedMeal={deleteSavedMeal}
        importPlanMealsAsSavedMeals={importPlanMealsAsSavedMeals}
        updatePlanMode={updateDietPlanMode.bind(null, user.id)}
        agendaMealTimes={agendaMealTimes}
        trainingDays={trainingDays}
        planHref="/dashboard/coach/moi/nutrition/creer"
        lowAdherence={lowAdherence}
        flame={flame}
      />
      <div className="px-4 ep-page-medium">
        <SupplementsSection
          supplements={supplements}
          onAdd={suggestSupplement.bind(null, user.id)}
          onSetStatus={setSupplementStatus.bind(null, user.id)}
          onDelete={deleteSupplement.bind(null, user.id)}
        />
      </div>
    </div>
  );
}
