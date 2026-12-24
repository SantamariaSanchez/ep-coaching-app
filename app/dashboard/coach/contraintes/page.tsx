import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { getT } from "@/lib/i18n-server";
import { getUser, getProfile } from "@/utils/auth";
import { MEDICAL_CONSTRAINTS } from "@/lib/medical-constraints";
import { Note } from "@/components/settings/SettingsRows";

// Repères pour le coach HUMAIN qui construit un programme, jamais un système
// de diagnostic ni un contenu confié à un coach IA (lib/ai-coaches.ts).
export default async function CoachContraintesPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client");

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <h1 className="ep-page-title">{t("Blessure, maladie, grossesse")}</h1>
      <Note>{t("Des repères pour adapter, pas un avis médical. Au moindre signal d'alerte, oriente vers un professionnel de santé.")}</Note>
      <div className="ep-group ep-plain">
        {MEDICAL_CONSTRAINTS.map((c) => (
          <Link key={c.slug} href={`/dashboard/coach/contraintes/${c.slug}`} className="ep-group-row">
            <span className="ep-group-text"><strong>{c.title}</strong></span>
            <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
          </Link>
        ))}
      </div>
    </div>
  );
}
