import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Video } from "lucide-react";
import { getUser, getProfile, isSubscribed, isClientCapable } from "@/utils/auth";
import { getUpcomingLiveEventsForClient, getPastLiveEventsForClient, mergeLiveEvents } from "@/utils/live-events";
import { LIVE_TYPE_INFO, LIVE_TYPE_LABELS, type LiveType } from "@/lib/live-types";
import { LIVE_TYPE_ICONS } from "@/components/live/live-icons";
import LiveList from "@/components/live/LiveList";
import CoachOnlyGate from "@/components/ui/CoachOnlyGate";

// Ce qu'elle peut réserver elle-même. Les autres rendez-vous arrivent tout
// seuls dans la liste quand le coach les programme.
const BOOKABLE: LiveType[] = ["1to1", "checkin_hebdo", "acces_direct"];

export default async function ClientLivePage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (!isClientCapable(profile)) redirect("/dashboard/coach");
  // Réservé aux clientes coachées. Un coach suivi par un autre coach passe toujours.
  if (profile?.role !== "coach" && !isSubscribed(profile)) return <CoachOnlyGate icon={Video} title={t("Appels avec ton coach")} coachId={profile?.coach_id ?? null} />;

  const [upcoming, past] = await Promise.all([
    getUpcomingLiveEventsForClient(user.id, profile?.coach_id ?? null),
    getPastLiveEventsForClient(user.id, profile?.coach_id ?? null),
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Live")}</h1>
      <LiveList events={mergeLiveEvents(upcoming, past)} basePath="/dashboard/client">
        <div className="ep-group" style={{ marginTop: 8 }}>
          {BOOKABLE.map((k) => {
            const Icon = LIVE_TYPE_ICONS[k];
            return (
              <Link key={k} href={`/dashboard/client/live/format/${k}`} className="ep-group-row">
                <span className="ep-initial"><Icon size={20} strokeWidth={1.8} aria-hidden /></span>
                <span className="ep-group-text"><strong>{t(LIVE_TYPE_LABELS[k])}</strong><small>{t(LIVE_TYPE_INFO[k].line)}</small></span>
                <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
              </Link>
            );
          })}
        </div>
      </LiveList>
    </div>
  );
}
