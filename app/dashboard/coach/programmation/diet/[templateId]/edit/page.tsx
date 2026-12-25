import { notFound, redirect } from "next/navigation";
import DietSpace from "@/components/diet-builder/DietSpace";
import { createCustomFood } from "@/app/dashboard/client/nutrition/actions";
import { replaceDietTemplateAction } from "@/app/dashboard/coach/programmation/diet/actions";
import { templateModel } from "@/lib/diet-space";
import { getProfile, getUser } from "@/utils/auth";
import { getCoachDietTemplates } from "@/utils/diet-templates";
import { getAllFoods } from "@/utils/nutrition";

export const dynamic = "force-dynamic";

export default async function ModifierModeleDietePage({ params }: { params: Promise<{ templateId: string }> }) {
  const { templateId } = await params;
  const user = await getUser();
  if (!user) redirect("/");
  const me = await getProfile(user.id);
  if (me?.role !== "coach") redirect("/dashboard/client");
  const [foods, templates] = await Promise.all([getAllFoods(), getCoachDietTemplates(user.id)]);
  const mine = templates.find((x) => x.id === templateId);
  if (!mine) notFound();
  return (
    <DietSpace
      self
      template
      clientName=""
      foods={foods}
      intake={null}
      plan={templateModel(mine)}
      models={templates.filter((x) => x.id !== templateId).map(templateModel)}
      profile={null}
      weight={null}
      relation={null}
      back="/dashboard/coach/programmation?onglet=diet"
      createPlan={replaceDietTemplateAction.bind(null, templateId)}
      createFood={createCustomFood}
    />
  );
}
