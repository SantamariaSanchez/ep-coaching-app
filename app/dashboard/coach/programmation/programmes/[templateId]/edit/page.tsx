import { getT } from "@/lib/i18n-server";
import { redirect, notFound } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getProgramTemplateById } from "@/utils/program-templates";
import { saveProgramTemplate } from "../../actions";
import TemplateSheetEditor from "@/components/program-builder/TemplateSheetEditor";
import BackLink from "@/components/ui/BackLink";

export default async function EditProgramTemplatePage({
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

  const template = await getProgramTemplateById(templateId, user.id);
  if (!template) notFound();

  return (
    <div className="px-3 sm:px-6 py-6 max-w-6xl mx-auto page-transition">
      <BackLink fallback="/dashboard/coach/programmation" label={t("Modèles")} />
      <h1 className="ep-page-title">{template.name}</h1>

      <TemplateSheetEditor templateId={templateId} template={template} saveProgramTemplate={saveProgramTemplate} />
    </div>
  );
}
