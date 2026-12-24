import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { CalendarClock, ChevronRight } from "lucide-react";
import { getUser, getProfile, getClients } from "@/utils/auth";
import { getAllLiveEventsForCoach } from "@/utils/live-events";
import LiveList from "@/components/live/LiveList";
import FlashRequestsPanel from "@/components/coach/FlashRequestsPanel";
import { getMyAvailabilityRules, getPendingFlashRequests } from "./actions";

export default async function CoachLivePage({ searchParams }: { searchParams: Promise<{ recap?: string | string[] }> }) {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client/live");

  // ?recap=<id> : retour de « Terminer le live », ses notes s'ouvrent.
  const { recap } = await searchParams;
  const [events, clients, flash, rules] = await Promise.all([
    getAllLiveEventsForCoach(user.id), getClients(user.id), getPendingFlashRequests(), getMyAvailabilityRules(),
  ]);
  const days = new Set(rules.map((r) => r.day_of_week)).size;

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Live")}</h1>
      <FlashRequestsPanel requests={flash} />
      <LiveList events={events} basePath="/dashboard/coach" coach={{ clients: clients.map((c) => ({ id: c.id, full_name: c.full_name })) }} openRecapId={typeof recap === "string" ? recap : null}>
        {/* Sans heures ouvertes, une nouvelle cliente ne peut pas réserver son appel. */}
        <div className="ep-group" style={{ marginTop: 8 }}>
          <Link href="/dashboard/coach/live/disponibilites" className="ep-group-row">
            <CalendarClock size={22} strokeWidth={1.7} className="ep-group-icon" aria-hidden />
            <span className="ep-group-text"><strong>{t("Mes heures d'appel")}</strong><small>{days === 0 ? t("Fermées, personne ne peut réserver") : `${days} ${t(days > 1 ? "jours par semaine" : "jour par semaine")}`}</small></span>
            <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
          </Link>
        </div>
      </LiveList>
    </div>
  );
}
