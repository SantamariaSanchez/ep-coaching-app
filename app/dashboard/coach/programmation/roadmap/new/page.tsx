import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { saveRoadmapTemplate } from "../actions";
import RoadmapTemplateEditor from "@/components/roadmap/RoadmapTemplateEditor";
import BackLink from "@/components/ui/BackLink";

export default async function NewRoadmapTemplatePage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client");

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <BackLink fallback="/dashboard/coach/programmation" label={t("Modèles")} />
      <h1 className="ep-page-title">{t("Modèle de road map")}</h1>

      <RoadmapTemplateEditor templateId={null} template={null} saveRoadmapTemplate={saveRoadmapTemplate} />
    </div>
  );
}
