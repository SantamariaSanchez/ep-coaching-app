import { redirect } from "next/navigation";
import { saveMealTimes } from "@/app/dashboard/client/agenda/actions";
import DietSpace from "@/components/diet-builder/DietSpace";
import { pastModels, planModel } from "@/lib/diet-space";
import { getEatingRelation } from "@/lib/eating-safety-server";
import { getMaternity } from "@/lib/maternity-server";
import { getProfile, getUser, isSubscribed } from "@/utils/auth";
import { getClientIntake } from "@/utils/client-intake";
import { getLatestWeight } from "@/utils/daily-logs";
import { usualMealTimes } from "@/lib/meal-agenda";
import { usualTimes } from "@/lib/meal-times";
import { getDayWindow, getScheduleBlocks } from "@/utils/agenda";
import { getActiveDietPlan, getAllDietPlansWithMeals, getAllFoods, getNutritionProfile } from "@/utils/nutrition";
import { createCustomFood, createOwnDietPlan, deactivateOwnDietPlan, deleteOwnDietPlan, saveOwnNutritionProfile, setOwnEatingRelation } from "../actions";

export const dynamic = "force-dynamic";

// L'espace diète d'une membre sans coach. Chez une cliente suivie, la diète est celle du coach.
export default async function CreerMaDietePage() {
  const user = await getUser();
  if (!user) redirect("/");
  const me = await getProfile(user.id);
  if (me?.role === "coach") redirect("/dashboard/coach/moi/nutrition/creer");
  if (isSubscribed(me)) redirect("/dashboard/client/nutrition");
  const [foods, plan, plans, profile, weight, intake, relation, blocks, maternity, dayWindow] = await Promise.all([
    getAllFoods(), getActiveDietPlan(user.id), getAllDietPlansWithMeals(user.id), getNutritionProfile(user.id), getLatestWeight(user.id), getClientIntake(user.id), getEatingRelation(user.id), getScheduleBlocks(user.id), getMaternity(user.id), getDayWindow(user.id),
  ]);
  return (
    <DietSpace
      self
      clientName="moi"
      foods={foods}
      intake={intake}
      plan={plan ? planModel(plan) : null}
      models={pastModels(plans, plan?.id)}
      profile={profile}
      weight={weight ?? me?.weight_start ?? null}
      relation={relation}
      askRelation
      maternity={maternity}
      back="/dashboard/client/nutrition"
      saveTargets={saveOwnNutritionProfile.bind(null, user.id)}
      saveRelation={setOwnEatingRelation}
      createPlan={createOwnDietPlan}
      stopPlan={deactivateOwnDietPlan}
      removePlan={deleteOwnDietPlan}
      createFood={createCustomFood}
      mealTimes={{ ...usualTimes(dayWindow), ...usualMealTimes(blocks) }}
      saveMealTimes={saveMealTimes}
    />
  );
}
