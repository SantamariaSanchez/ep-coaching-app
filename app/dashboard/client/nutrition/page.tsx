import { todayInParis } from "@/lib/dates";
import { redirect } from "next/navigation";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import {
  getNutritionProfile,
  getTodayLogs,
  getLast30DaysLogs,
  getActiveDietPlan,
} from "@/utils/nutrition";
import { getCommunityRecipes } from "@/utils/community-recipes";
import { getSavedMeals } from "@/utils/saved-meals";
import { getClientIntake } from "@/utils/client-intake";
import { getAppSetup } from "@/lib/app-setup-server";
import { isMaternity } from "@/lib/maternity";
import { getFoodFlame } from "@/lib/food-streak-server";
import { getTrackingProfile } from "@/lib/tracking-profile-server";
import { getClientSupplements } from "@/utils/supplements";
import { getDayWindow, getScheduleBlocks } from "@/utils/agenda";
import { getTrainingDays } from "@/utils/training-days";
import { mealTimesForDate, usualTimes } from "@/lib/meal-times";
import ClientNutritionView from "@/components/ui/ClientNutritionView";
import SupplementsSection from "@/components/ui/SupplementsSection";
import {
  createCustomFood,
  updateOwnDietPlanMode,
  addOwnSupplement,
  setOwnSupplementStatus,
  deleteOwnSupplement,
} from "./actions";

export default async function ClientNutritionPage() {
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  // Retombait sur le dashboard générique au lieu de sa propre page nutrition
  // (voir le même garde-fou déjà correct dans bilan/page.tsx et steps/page.tsx,
  // qui redirigent vers coach/moi/*) — trouvé en auditant public/manifest.json,
  // le raccourci PWA "Nutrition" du menu d'accueil pointe justement ici et
  // atterrissait donc au mauvais endroit pour un compte coach.
  if (profile?.role === "coach") redirect("/dashboard/coach/moi/nutrition");

  const today = todayInParis();
  // Heures des repas posées dans l'agenda aujourd'hui et jours de séance du
  // programme : le repas du moment affiche tout de suite le bon « quand », et
  // la journée dit si c'est un jour d'entraînement ou de repos.
  // Repas peu notés ces 14 jours : la page propose un suivi plus léger
  // (voir TrackingProfile.nutrition.lowAdherence).
  const flameP = getFoodFlame(user.id);
  const lowAdherenceP = getTrackingProfile(user.id)
    .then((p) => p.nutrition.lowAdherence)
    .catch(() => null);
  const agendaAndTraining = Promise.all([
    getScheduleBlocks(user.id).then((blocks) => mealTimesForDate(blocks, today)).catch(() => ({}) as Record<string, string>),
    getTrainingDays(user.id),
    getDayWindow(user.id).then(usualTimes).catch(() => undefined),
  ]);

  // Espace gratuit — calculateur TDEE + journal alimentaire (aujourd'hui /
  // historique) et plans perso, comme les clients coachés : seule la
  // provenance du plan change (auto-géré, pas de coach).
  if (!isSubscribed(profile)) {
    const [nutritionProfile, todayLogs, historyLogs, activePlan, recipes, savedMeals, intake, supplements, [agendaMealTimes, trainingDays, usual], setup] =
      await Promise.all([
        getNutritionProfile(user.id),
        getTodayLogs(user.id, today),
        getLast30DaysLogs(user.id),
        getActiveDietPlan(user.id),
        getCommunityRecipes(),
        getSavedMeals(user.id),
        getClientIntake(user.id),
        getClientSupplements(user.id),
        agendaAndTraining,
        getAppSetup(user.id),
      ]);
    const lowAdherence = await lowAdherenceP;

    return (
      <div className="pb-24 md:pb-8 page-transition">
        <ClientNutritionView
          today={today}
          nutritionProfile={nutritionProfile}
          initialTodayLogs={todayLogs}
          historyLogs={historyLogs}
          recipes={recipes}
          dietMode={activePlan?.mode ?? "flexible"}
          activePlan={activePlan}
          seasonMode={profile?.season_mode}
          isOwnPlan
          intake={intake}
          savedMeals={savedMeals}
          createCustomFood={createCustomFood}
          updatePlanMode={updateOwnDietPlanMode}
          agendaMealTimes={agendaMealTimes}
        usualTimes={usual}
          trainingDays={trainingDays}
          planHref="/dashboard/client/nutrition/creer"
          maternity={isMaternity(setup.answers)}
          lowAdherence={lowAdherence}
          flame={await flameP}
        />

        <div className="px-4 ep-page-medium mt-6">
          <SupplementsSection
            supplements={supplements}
            onAdd={addOwnSupplement}
            onSetStatus={setOwnSupplementStatus}
            onDelete={deleteOwnSupplement}
          />
        </div>
      </div>
    );
  }

  const [nutritionProfile, todayLogs, historyLogs, activePlan, recipes, savedMeals, intake, supplements, [agendaMealTimes, trainingDays, usual]] =
    await Promise.all([
      getNutritionProfile(user.id),
      getTodayLogs(user.id, today),
      getLast30DaysLogs(user.id),
      getActiveDietPlan(user.id),
      getCommunityRecipes(),
      getSavedMeals(user.id),
      getClientIntake(user.id),
      getClientSupplements(user.id),
      agendaAndTraining,
    ]);
  const lowAdherence = await lowAdherenceP;

  return (
    <div className="pb-24 md:pb-8">
      <ClientNutritionView
        today={today}
        nutritionProfile={nutritionProfile}
        initialTodayLogs={todayLogs}
        historyLogs={historyLogs}
        recipes={recipes}
        dietMode={activePlan?.mode ?? "flexible"}
        activePlan={activePlan}
        seasonMode={profile?.season_mode}
        intake={intake}
        savedMeals={savedMeals}
        createCustomFood={createCustomFood}
        agendaMealTimes={agendaMealTimes}
        usualTimes={usual}
        trainingDays={trainingDays}
        lowAdherence={lowAdherence}
        flame={await flameP}
      />
      <div className="px-4 ep-page-medium mt-6">
        <SupplementsSection
          supplements={supplements}
          onAdd={addOwnSupplement}
          onSetStatus={setOwnSupplementStatus}
          onDelete={deleteOwnSupplement}
        />
      </div>
    </div>
  );
}
