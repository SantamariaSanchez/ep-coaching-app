import { notFound, redirect } from "next/navigation";
import DietSpace from "@/components/diet-builder/DietSpace";
import { pastModels, planModel, templateModel } from "@/lib/diet-space";
import { createCustomFood } from "@/app/dashboard/client/nutrition/actions";
import { getEatingRelation } from "@/lib/eating-safety-server";
import { getMaternity } from "@/lib/maternity-server";
import { createDietTemplateAction } from "@/app/dashboard/coach/programmation/diet/actions";
import { getClientById, getProfile, getUser } from "@/utils/auth";
import { getClientIntake } from "@/utils/client-intake";
import { getLatestWeight } from "@/utils/daily-logs";
import { getCoachDietTemplates } from "@/utils/diet-templates";
import { getActiveDietPlan, getAllDietPlansWithMeals, getAllFoods, getNutritionProfile } from "@/utils/nutrition";
import { saveNutritionProfile } from "../actions";
import { createDietPlan, deactivateDietPlan, deleteDietPlan } from "../diet-plan-actions";

export const dynamic = "force-dynamic";

// L'espace diète du coach, pour une cliente.
export default async function CreerDieteClientePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  if (!user) redirect("/");
  const [me, client] = await Promise.all([getProfile(user.id), getClientById(id, user.id)]);
  if (me?.role !== "coach") redirect("/dashboard/client");
  if (!client) notFound();
  const [foods, plan, plans, templates, profile, weight, intake, relation, maternity] = await Promise.all([
    getAllFoods(), getActiveDietPlan(id), getAllDietPlansWithMeals(id), getCoachDietTemplates(user.id), getNutritionProfile(id), getLatestWeight(id), getClientIntake(id), getEatingRelation(id), getMaternity(id),
  ]);
  return (
    <DietSpace
      self={false}
      clientName={client.full_name ?? ""}
      foods={foods}
      intake={intake}
      plan={plan ? planModel(plan) : null}
      models={[...templates.map(templateModel), ...pastModels(plans, plan?.id)]}
      profile={profile}
      weight={weight ?? client.weight_start ?? null}
      relation={relation}
      maternity={maternity}
      back={`/dashboard/coach/clients/${id}/nutrition`}
      saveTargets={saveNutritionProfile.bind(null, id)}
      createPlan={createDietPlan.bind(null, id)}
      stopPlan={deactivateDietPlan.bind(null, id)}
      removePlan={deleteDietPlan.bind(null, id)}
      saveModel={createDietTemplateAction}
      createFood={createCustomFood}
    />
  );
}
