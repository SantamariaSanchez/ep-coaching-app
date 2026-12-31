import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getFormations, getFormationWithModules, countLessons } from "@/utils/formations";
import { getT } from "@/lib/i18n-server";
import FormationsList, { type FormationRow } from "./FormationsList";

export const dynamic = "force-dynamic";

export default async function CoachFormationsPage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role !== "coach") redirect("/dashboard/client");
  // Le fondateur édite l'Académie EP ; chaque autre coach gère SES formations.
  const [t, formations] = await Promise.all([getT(), getFormations({ onlyOwner: profile?.is_platform_owner === true ? null : user.id })]);

  const rows: FormationRow[] = await Promise.all(
    formations.map(async (f) => {
      const full = await getFormationWithModules(f.id);
      const counts = full ? countLessons(full.modules) : { total: 0, published: 0 };
      const lessons = full ? full.modules.flatMap((m) => m.sections.flatMap((s) => s.lessons)) : [];
      return {
        id: f.id, title: f.title, emoji: f.emoji, published: f.is_published,
        videos: counts.total, online: counts.published,
        // Une vidéo renseignée mais pas publiée reste invisible pour les membres.
        ready: lessons.filter((l) => l.has_video && !l.is_published).length,
      };
    })
  );

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Formations")}</h1>
      <FormationsList initial={rows} />
    </div>
  );
}
