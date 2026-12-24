import { redirect } from "next/navigation";
import DietSpace from "@/components/diet-builder/DietSpace";
import { pastModels, planModel, templateModel } from "@/lib/diet-space";
import { getEatingRelation } from "@/lib/eating-safety-server";
import { createDietTemplateAction } from "@/app/dashboard/coach/programmation/diet/actions";
import { saveNutritionProfile } from "@/app/dashboard/coach/clients/[id]/nutrition/actions";
import { createDietPlan, deactivateDietPlan, deleteDietPlan } from "@/app/dashboard/coach/clients/[id]/nutrition/diet-plan-actions";
import { getProfile, getUser } from "@/utils/auth";
import { getClientIntake } from "@/utils/client-intake";
import { getLatestWeight } from "@/utils/daily-logs";
import { getCoachDietTemplates } from "@/utils/diet-templates";
import { getActiveDietPlan, getAllDietPlansWithMeals, getAllFoods, getNutritionProfile } from "@/utils/nutrition";

export const dynamic = "force-dynamic";

// L'espace diète du coach, pour lui-même.
export default async function CreerMaDieteCoachPage() {
  const user = await getUser();
  if (!user) redirect("/auth/coach");
  const me = await getProfile(user.id);
  if (me?.role !== "coach") redirect("/dashboard/client");
  const [foods, plan, plans, templates, profile, weight, intake, relation] = await Promise.all([
    getAllFoods(), getActiveDietPlan(user.id), getAllDietPlansWithMeals(user.id), getCoachDietTemplates(user.id), getNutritionProfile(user.id), getLatestWeight(user.id), getClientIntake(user.id), getEatingRelation(user.id),
  ]);
  return (
    <DietSpace
      self
      clientName="moi"
      foods={foods}
      intake={intake}
      plan={plan ? planModel(plan) : null}
      models={[...templates.map(templateModel), ...pastModels(plans, plan?.id)]}
      profile={profile}
      weight={weight ?? me.weight_start ?? null}
      relation={relation}
      back="/dashboard/coach/moi/nutrition"
      saveTargets={saveNutritionProfile.bind(null, user.id)}
      createPlan={createDietPlan.bind(null, user.id)}
      stopPlan={deactivateDietPlan.bind(null, user.id)}
      removePlan={deleteDietPlan.bind(null, user.id)}
      saveModel={createDietTemplateAction}
    />
  );
}
