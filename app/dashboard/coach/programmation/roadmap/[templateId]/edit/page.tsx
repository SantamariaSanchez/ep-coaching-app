import { getT } from "@/lib/i18n-server";
import { redirect, notFound } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getRoadmapTemplateById } from "@/utils/roadmap-templates";
import { saveRoadmapTemplate } from "../../actions";
import RoadmapTemplateEditor from "@/components/roadmap/RoadmapTemplateEditor";
import BackLink from "@/components/ui/BackLink";

export default async function EditRoadmapTemplatePage({
  params,
}: {
  params: Promise<{ templateId: string }>;
}) {
  const t = await getT();
  const { templateId } = await params;

  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client");

  const template = await getRoadmapTemplateById(templateId, user.id);
  if (!template) notFound();

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <BackLink fallback="/dashboard/coach/programmation" label={t("Modèles")} />
      <h1 className="ep-page-title">{template.name}</h1>

      <RoadmapTemplateEditor templateId={templateId} template={template} saveRoadmapTemplate={saveRoadmapTemplate} />
    </div>
  );
}
