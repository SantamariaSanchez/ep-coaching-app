import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getUser, getProfile } from "@/utils/auth";
import { saveProgramTemplate } from "../actions";
import TemplateSheetEditor from "@/components/program-builder/TemplateSheetEditor";
import { ChevronLeft } from "lucide-react";

export default async function NewProgramTemplatePage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client");

  return (
    <div className="px-3 sm:px-6 py-6 max-w-6xl mx-auto page-transition">
      <Link
        href="/dashboard/coach/programmation"
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors mb-6"
      >
        <ChevronLeft size={14} />
        {t("Bibliothèque de modèles")}
      </Link>

      <div className="mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
          {t("Nouveau modèle")}
        </p>
        <h1 className="text-3xl font-semibold uppercase tracking-tight">{t("Modèle de programme")}</h1>
      </div>

      <TemplateSheetEditor templateId={null} template={null} saveProgramTemplate={saveProgramTemplate} />
    </div>
  );
}
