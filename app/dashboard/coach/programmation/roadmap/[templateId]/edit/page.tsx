import { getT } from "@/lib/i18n-server";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getUser, getProfile } from "@/utils/auth";
import { getRoadmapTemplateById } from "@/utils/roadmap-templates";
import { saveRoadmapTemplate } from "../../actions";
import RoadmapTemplateEditor from "@/components/ui/RoadmapTemplateEditor";
import { ChevronLeft } from "lucide-react";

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
    <div className="px-6 py-8 max-w-6xl mx-auto page-transition">
      <Link
        href="/dashboard/coach/programmation"
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors mb-6"
      >
        <ChevronLeft size={14} />
        {t("Bibliothèque de modèles")}
      </Link>

      <div className="mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
          {t("Modifier le modèle")}
        </p>
        <h1 className="text-3xl font-semibold uppercase tracking-tight">{template.name}</h1>
      </div>

      <RoadmapTemplateEditor templateId={templateId} template={template} saveRoadmapTemplate={saveRoadmapTemplate} />
    </div>
  );
}
