import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n-server";
import { todayInParis } from "@/lib/dates";
import { mealTimesForDate, usualTimes } from "@/lib/meal-times";
import { getFoodFlame } from "@/lib/food-streak-server";
import { getTrackingProfile } from "@/lib/tracking-profile-server";
import ClientNutritionView from "@/components/ui/ClientNutritionView";
import SupplementsSection from "@/components/ui/SupplementsSection";
import { getProfile, getUser } from "@/utils/auth";
import { getDayWindow, getScheduleBlocks } from "@/utils/agenda";
import { getActiveDietPlan, getLast30DaysLogs, getNutritionProfile, getTodayLogs } from "@/utils/nutrition";
import { getSavedMeals } from "@/utils/saved-meals";
import { getClientSupplements } from "@/utils/supplements";
import { getTrainingDays } from "@/utils/training-days";
import { createCustomFood } from "@/app/dashboard/client/nutrition/actions";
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
  const [nutritionProfile, todayLogs, historyLogs, activePlan, supplements, savedMeals, lowAdherence, agendaMealTimes, trainingDays, flame, usual] = await Promise.all([
    getNutritionProfile(user.id),
    getTodayLogs(user.id, today),
    getLast30DaysLogs(user.id),
    getActiveDietPlan(user.id),
    getClientSupplements(user.id),
    getSavedMeals(user.id),
    // Repas peu notés ces 14 jours : un suivi plus léger est proposé.
    getTrackingProfile(user.id).then((p) => p.nutrition.lowAdherence).catch(() => null),
    getScheduleBlocks(user.id).then((blocks) => mealTimesForDate(blocks, today)).catch(() => ({}) as Record<string, string>),
    getTrainingDays(user.id),
    getFoodFlame(user.id),
    getDayWindow(user.id).then(usualTimes).catch(() => undefined),
  ]);

  return (
    <div className="pb-24 md:pb-8 page-transition">
      <h1 className="sr-only">{t("Ma nutrition")}</h1>
      <ClientNutritionView
        today={today}
        nutritionProfile={nutritionProfile}
        initialTodayLogs={todayLogs}
        historyLogs={historyLogs}
        dietMode={activePlan?.mode ?? "flexible"}
        activePlan={activePlan}
        seasonMode={profile.season_mode}
        isOwnPlan
        createCustomFood={createCustomFood}
        savedMeals={savedMeals}
        updatePlanMode={updateDietPlanMode.bind(null, user.id)}
        agendaMealTimes={agendaMealTimes}
        usualTimes={usual}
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
