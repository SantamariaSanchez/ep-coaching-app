import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getAvailableSlotsForCoach } from "@/utils/live-events";
import { capitalize, formatRelativeLiveDate } from "@/lib/live-time";
import { getMyAvailabilityRules } from "../actions";
import AvailabilityManager from "@/components/coach/AvailabilityManager";
import BackButton from "@/components/ui/BackButton";

export default async function CoachAvailabilityPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client/live");
  const [rules, slots] = await Promise.all([getMyAvailabilityRules(), getAvailableSlotsForCoach(user.id)]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <BackButton fallbackHref="/dashboard/coach/live" />
      <h1 className="ep-sheet-title" style={{ margin: "10px 0 0" }}>{t("Mes heures d'appel")}</h1>
      {/* Ce qu'elles voient vraiment : les rendez-vous déjà pris sont retirés. */}
      <p className="ep-sheet-sub" style={{ marginBottom: 20 }}>
        {slots.length > 0 ? `${t("Premier créneau libre :")} ${capitalize(formatRelativeLiveDate(slots[0].startsAt))}` : rules.length > 0 ? t("Tout est pris pour les 14 prochains jours") : t("Ouvre un jour pour qu'elles réservent toutes seules")}
      </p>
      <AvailabilityManager initialRules={rules} />
    </div>
  );
}
