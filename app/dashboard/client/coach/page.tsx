import { redirect } from "next/navigation";
import { CalendarPlus, ClipboardCheck, MessageCircle, Megaphone } from "lucide-react";
import Link from "next/link";
import { getT } from "@/lib/i18n-server";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import { canWriteCoach } from "@/utils/coach-writing";
import { resolveAvatarUrl } from "@/utils/avatar";
import { getUpcomingLiveEventsForClient } from "@/utils/live-events";
import { capitalize, formatRelativeLiveDate } from "@/lib/live-time";
import ProfileHeader from "@/components/profile/ProfileHeader";
import { Group, LinkRow } from "@/components/settings/SettingsRows";

// Qui est ton coach et comment lui parler. Le fil de ses publications a sa
// propre page (/communaute/coach).
export default async function ClientMonCoachPage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (!profile) redirect("/");
  if (profile.role === "coach") redirect("/dashboard/coach");
  // Sans coach attitré, la page qui présente le coaching est la bonne.
  if (!profile.coach_id) redirect("/dashboard/client/abonnement");
  const coach = await getProfile(profile.coach_id);
  if (!coach) redirect("/dashboard/client");

  const coached = isSubscribed(profile);
  const [t, avatar, calls, canWrite] = await Promise.all([
    getT(),
    resolveAvatarUrl(coach.avatar_url),
    coached ? getUpcomingLiveEventsForClient(user.id, coach.id).catch(() => []) : Promise.resolve([]),
    canWriteCoach(profile),
  ]);
  const next = calls[0];

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <ProfileHeader profile={{ ...coach, start_date: null }} postCount={0} avatarSrc={avatar}>
        {canWrite
          ? <Link href="/dashboard/client/messages" className="ep-btn-primary ep-who-cta"><MessageCircle size={19} aria-hidden /> {t("Lui écrire")}</Link>
          : <Link href="/dashboard/client/abonnement" className="ep-btn-primary ep-who-cta">{t("Voir le coaching")}</Link>}
      </ProfileHeader>
      <Group>
        {coached && <LinkRow icon={CalendarPlus} title={next ? t("Prochain appel") : t("Réserver un appel")} side={next ? capitalize(formatRelativeLiveDate(next.starts_at)) : undefined} href="/dashboard/client/live" />}
        {coached && <LinkRow icon={ClipboardCheck} title={t("Bilan de la semaine")} href="/dashboard/client/checkin" />}
        <LinkRow icon={Megaphone} title={t("Ses publications")} href="/dashboard/client/communaute/coach" />
      </Group>
    </div>
  );
}
