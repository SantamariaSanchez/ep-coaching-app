import { getLocale, getT } from "@/lib/i18n-server";
import { intlLocale } from "@/lib/i18n";
export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import {
  getThisWeekCheckin,
  getClientPastCheckins,
  getISOWeek,
  getWeekStart,
  type CheckIn,
} from "@/utils/checkins";
import { getClientDailyLogs, computeWeeklyAverages } from "@/utils/daily-logs";
import { CheckinAnswers, CheckinReply } from "@/components/checkin/CheckinAnswers";
import CheckinForm from "@/components/ui/CheckinForm";
import { getTrackingProfile } from "@/lib/tracking-profile-server";
import { WeekFigures } from "@/components/ui/WeeklyReview";
import { getWeeklyReview } from "@/lib/weekly-review";
import { resolveWeekStart, trainingSummary } from "@/lib/weekly-review-helpers";
import { nowInParis, todayInParis } from "@/lib/dates";
import CoachOnlyGate from "@/components/ui/CoachOnlyGate";
import { hasSomethingPlanned } from "@/lib/next-week-plan";
import { CalendarDays, Check, ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";

const DAY_NAMES = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

const replied = (c: CheckIn) => c.coach_replied_at != null || c.bilan_sent_at != null;

export default async function CheckinPage() {
  const t = await getT();
  const lang = intlLocale(await getLocale((await getUser())?.id));
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach");
  // Bilan hebdo lu et repondu par un vrai coach, sans coach personne pour le
  // lire de l'autre cote — reserve aux clients coaches (voir CoachOnlyGate).
  if (!isSubscribed(profile)) return <CoachOnlyGate icon={CalendarDays} title={t("Check-in hebdomadaire")} coachId={profile?.coach_id ?? null} />;

  const [existing, pastCheckins, recentLogs] = await Promise.all([
    getThisWeekCheckin(user.id),
    getClientPastCheckins(user.id),
    getClientDailyLogs(user.id, 7),
  ]);

  const today = todayInParis();
  const reviewWeekStart = resolveWeekStart(null, today);
  const [trackingProfile, weekReview] = await Promise.all([
    getTrackingProfile(user.id).catch(() => null),
    !existing ? getWeeklyReview(user.id, reviewWeekStart, today) : Promise.resolve(null),
  ]);
  const trackingDepth = trackingProfile?.checkin.depth ?? "standard";
  const weekNum = getISOWeek(new Date(getWeekStart()));
  const avgWeight = computeWeeklyAverages(recentLogs).weight;
  const checkinDay = profile?.checkin_day ?? 1;
  // Jour en heure de Paris : new Date().getDay() donnait le jour UTC du
  // serveur, donc la veille entre minuit et 2h (heure de Paris).
  const isCheckinDay = nowInParis().isoDow === checkinDay;

  const replyTitle = <div className="ep-sec-head" style={{ padding: 0, margin: 0 }}><h2>{t("Le retour de ton coach")}</h2></div>;

  // Revue de la semaine affichée au-dessus du formulaire, le jour du
  // check-in seulement : le membre a ses chiffres sous les yeux au moment
  // de répondre, au lieu de devoir les retrouver de mémoire. Le lundi,
  // c'est la semaine qui vient de se terminer qui compte.

  return (
    <div className="page-transition ep-stack" style={{ padding: "20px 16px 100px", maxWidth: 560, margin: "0 auto" }}>
      <header style={{ marginBottom: 8 }}>
        <h1 className="ep-page-title">{t("Check-in")}</h1>
        <p className="ep-home-date">
          {existing
            ? `${t("Semaine")} ${weekNum}`
            : isCheckinDay
              ? t("C'est aujourd'hui")
              : `${t("Ton jour, c'est le")} ${t(DAY_NAMES[checkinDay])}. ${t("Tu peux aussi l'envoyer maintenant.")}`}
        </p>
      </header>

      {existing ? (
        <>
          {replied(existing) ? (
            <div className="ep-tile"><CheckinReply checkin={existing} title={replyTitle} /></div>
          ) : (
            <div className="ep-tile ep-tile-row">
              <span className="ep-tile-icon" data-ok="true"><Check size={20} strokeWidth={3} aria-hidden /></span>
              <span className="ep-tile-text">
                <strong>{t("Check-in envoyé")}</strong>
                <small>{t("Ton coach te répond ici.")}</small>
              </span>
            </div>
          )}
          {hasSomethingPlanned(existing.upcoming_obstacles) && (
            <section className="ep-sec">
              <div className="ep-sec-head"><h2>{t("Ta semaine change ?")}</h2></div>
              <div className="ep-group">
                <Link href="/dashboard/client/agenda" className="ep-group-row">
                  <span className="ep-group-text"><strong>{t("Décaler une séance")}</strong><small>{t("Dans ton agenda, juste ce jour-là")}</small></span>
                  <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
                </Link>
                <Link href="/dashboard/client/parametres#notifications" className="ep-group-row">
                  <span className="ep-group-text"><strong>{t("Je pars")}</strong><small>{t("Aucun rappel jusqu'à ton retour")}</small></span>
                  <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
                </Link>
              </div>
            </section>
          )}
          <section className="ep-sec">
            <div className="ep-sec-head">
              <h2>{t("Tes réponses")}</h2>
              <span>{new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long" }).format(new Date(existing.created_at))}</span>
            </div>
            <div className="ep-tile" style={{ gap: 20 }}><CheckinAnswers checkin={existing} /></div>
          </section>
        </>
      ) : (
        <>
          {weekReview && <WeekFigures data={weekReview} noWeight={trackingProfile?.eatingSafety === "stop"} />}
          <CheckinForm weightAvgFromLogs={avgWeight} depth={trackingDepth} trainingHint={weekReview ? trainingSummary(weekReview) : undefined} />
        </>
      )}

      {pastCheckins.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head">
            <h2>{t("Avant")}</h2>
            <Link href="/dashboard/client/photos">{t("Mes photos")}</Link>
          </div>
          <div className="ep-group">
            {pastCheckins.map((c) => (
              <details key={c.id} className="ep-week-row ep-home-details">
                <summary>
                  <span className="ep-group-text">
                    <strong>{t("Semaine")} {c.week_number}</strong>
                    <small>{new Intl.DateTimeFormat(lang, { day: "numeric", month: "long" }).format(new Date(c.created_at))}{replied(c) ? `, ${t("retour reçu")}` : ""}</small>
                  </span>
                  <ChevronDown size={18} className="ep-tile-chev" aria-hidden />
                </summary>
                <div style={{ display: "flex", flexDirection: "column", gap: 20, padding: "4px 18px 20px" }}>
                  {replied(c) && <CheckinReply checkin={c} title={replyTitle} />}
                  <CheckinAnswers checkin={c} />
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
