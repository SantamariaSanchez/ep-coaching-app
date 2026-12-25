import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile, getClients } from "@/utils/auth";
import { getCoachProgramTemplates } from "@/utils/program-templates";
import { getCoachDietTemplates } from "@/utils/diet-templates";
import { getCoachRoadmapTemplates } from "@/utils/roadmap-templates";
import { getAllFoods } from "@/utils/nutrition";
import ProgrammationHub from "@/components/ui/ProgrammationHub";
import { deleteProgramTemplate, applyProgramTemplate } from "./programmes/actions";
import { deleteDietTemplate, applyDietTemplate, bulkAdjustCalories } from "./diet/actions";
import { deleteRoadmapTemplate, applyRoadmapTemplate } from "./roadmap/actions";

export default async function ProgrammationPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const { onglet } = await searchParams;
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client");

  const [programTemplates, dietTemplates, roadmapTemplates, foods, clients] = await Promise.all([
    getCoachProgramTemplates(user.id),
    getCoachDietTemplates(user.id),
    getCoachRoadmapTemplates(user.id),
    getAllFoods(),
    getClients(user.id),
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 120px" }}>
      <h1 className="sr-only">{t("Mes modèles")}</h1>
      <ProgrammationHub
        start={onglet === "diet" || onglet === "roadmap" ? onglet : "programme"}
        programTemplates={programTemplates}
        dietTemplates={dietTemplates}
        roadmapTemplates={roadmapTemplates}
        foods={foods}
        clients={clients.map((c) => ({ id: c.id, full_name: c.full_name }))}
        deleteProgramTemplate={deleteProgramTemplate}
        applyProgramTemplate={applyProgramTemplate}
        deleteDietTemplate={deleteDietTemplate}
        applyDietTemplate={applyDietTemplate}
        deleteRoadmapTemplate={deleteRoadmapTemplate}
        applyRoadmapTemplate={applyRoadmapTemplate}
        bulkAdjustCalories={bulkAdjustCalories}
      />
    </div>
  );
}
