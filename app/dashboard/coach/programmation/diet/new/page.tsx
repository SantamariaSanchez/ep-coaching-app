import { redirect } from "next/navigation";
import DietSpace from "@/components/diet-builder/DietSpace";
import { createCustomFood } from "@/app/dashboard/client/nutrition/actions";
import { createDietTemplateAction } from "@/app/dashboard/coach/programmation/diet/actions";
import { templateModel } from "@/lib/diet-space";
import { getProfile, getUser } from "@/utils/auth";
import { getCoachDietTemplates } from "@/utils/diet-templates";
import { getAllFoods } from "@/utils/nutrition";

export const dynamic = "force-dynamic";

// Un modèle de diète se construit dans le même espace que celle d'une cliente.
export default async function NouveauModeleDietePage() {
  const user = await getUser();
  if (!user) redirect("/");
  const me = await getProfile(user.id);
  if (me?.role !== "coach") redirect("/dashboard/client");
  const [foods, templates] = await Promise.all([getAllFoods(), getCoachDietTemplates(user.id)]);
  return (
    <DietSpace
      self
      template
      clientName=""
      foods={foods}
      intake={null}
      plan={null}
      models={templates.map(templateModel)}
      profile={null}
      weight={null}
      relation={null}
      back="/dashboard/coach/programmation?onglet=diet"
      createPlan={createDietTemplateAction}
      createFood={createCustomFood}
    />
  );
}
