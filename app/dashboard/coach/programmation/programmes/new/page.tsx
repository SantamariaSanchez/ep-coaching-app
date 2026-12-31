import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { saveProgramTemplate } from "../actions";
import TemplateSheetEditor from "@/components/program-builder/TemplateSheetEditor";
import BackLink from "@/components/ui/BackLink";

export default async function NewProgramTemplatePage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client");

  return (
    <div className="px-3 sm:px-6 py-6 max-w-6xl mx-auto page-transition">
      <BackLink fallback="/dashboard/coach/programmation" label={t("Modèles")} />
      <h1 className="ep-page-title">{t("Modèle de programme")}</h1>

      <TemplateSheetEditor templateId={null} template={null} saveProgramTemplate={saveProgramTemplate} />
    </div>
  );
}
