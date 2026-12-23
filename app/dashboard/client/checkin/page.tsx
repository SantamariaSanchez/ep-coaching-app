import CoachReplyMedia from "@/components/ui/CoachReplyMedia";
import { getT } from "@/lib/i18n-server";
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
import { safeExternalUrl } from "@/lib/sanitize";
import CheckinForm from "@/components/ui/CheckinForm";
import { getTrackingProfile } from "@/lib/tracking-profile-server";
import { WeekFigures } from "@/components/ui/WeeklyReview";
import { getWeeklyReview } from "@/lib/weekly-review";
import { resolveWeekStart, trainingSummary } from "@/lib/weekly-review-helpers";
import { nowInParis, todayInParis } from "@/lib/dates";
import CoachOnlyGate from "@/components/ui/CoachOnlyGate";
import { CalendarDays, Check, ChevronDown } from "lucide-react";
import Link from "next/link";

const DAY_NAMES = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

const ANSWERS: { key: keyof CheckIn; label: string }[] = [
  { key: "attitude_explanation", label: "Pourquoi cette attitude" },
  { key: "biggest_win", label: "Victoire n°1" },
  { key: "biggest_win_2", label: "Victoire n°2" },
  { key: "biggest_win_3", label: "Victoire n°3" },
  { key: "training_review", label: "Entraînement" },
  { key: "work_impact", label: "Événements personnels" },
  { key: "improvement_reflection", label: "À améliorer" },
  { key: "entourage_support", label: "Entourage" },
  { key: "upcoming_obstacles", label: "Prévu la semaine prochaine" },
  { key: "plan_adherence_feedback", label: "Ressenti sur le plan" },
  // Anciennes questions retirées du formulaire, gardées à l'affichage pour
  // les check-ins envoyés avant la refonte.
  { key: "physique_feeling", label: "Physique" },
  { key: "energy_mood", label: "Énergie, humeur, stress" },
  { key: "nutrition_review", label: "Nutrition" },
  { key: "digestion_review", label: "Digestion" },
  { key: "sleep_review", label: "Sommeil" },
  { key: "coach_questions", label: "Questions" },
  { key: "additional_notes", label: "Notes" },
];

type T = Awaited<ReturnType<typeof getT>>;

const kg = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/** Ce que la cliente a envoyé : chiffres, réponses, médias. */
function Answers({ checkin, t }: { checkin: CheckIn; t: T }) {
  const figures = [
    checkin.weight != null && { v: `${kg(checkin.weight)} kg`, l: t("Poids") },
    checkin.weight_avg != null && { v: `${kg(checkin.weight_avg)} kg`, l: t("Moyenne") },
    checkin.attitude_rating != null && { v: `${checkin.attitude_rating}/10`, l: t("Attitude") },
  ].filter((f): f is { v: string; l: string } => !!f);
  const links = [
    ...(checkin.video_url ? [{ href: checkin.video_url, label: t("Vidéo") }] : []),
    ...(checkin.photo_drive_link ? [{ href: checkin.photo_drive_link, label: t("Photos") }] : []),
    ...(checkin.video_drive_link ? [{ href: checkin.video_drive_link, label: t("Vidéo") }] : []),
  ];
  return (
    <>
      {figures.length > 0 && (
        <div className="ep-figures">
          {figures.map((f) => <div key={f.l}><strong>{f.v}</strong><span>{f.l}</span></div>)}
        </div>
      )}
      <dl className="ep-answers">
        {ANSWERS.map(({ key, label }) => {
          const a = checkin[key];
          return typeof a === "string" && a ? <div key={key}><dt>{t(label)}</dt><dd>{a}</dd></div> : null;
        })}
      </dl>
      {checkin.photo_urls.length > 0 && (
        <div className="ep-photo-grid">
          {checkin.photo_urls.map((url, i) => (
            <a key={i} href={safeExternalUrl(url) ?? "#"} target="_blank" rel="noopener noreferrer" className="ep-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`${t("Photo du bilan")} ${i + 1}`} />
            </a>
          ))}
        </div>
      )}
      {links.length > 0 && (
        <div style={{ display: "flex", gap: 8 }}>
          {links.map((l, i) => <a key={i} href={safeExternalUrl(l.href) ?? "#"} target="_blank" rel="noopener noreferrer" className="ep-pill-btn">{l.label}</a>)}
        </div>
      )}
    </>
  );
}

/** Retour du coach. coach_notes / coach_rating est le chemin actuel ; bilan_*
 *  ne reste que pour les retours envoyés avant ce changement. */
function CoachReply({ checkin, t }: { checkin: CheckIn; t: T }) {
  const text = checkin.coach_notes ?? checkin.bilan_text;
  const rating = checkin.coach_rating ?? checkin.bilan_rating;
  return (
    <div className="ep-reply">
      <div className="ep-sec-head" style={{ padding: 0 }}>
        <h2>{t("Le retour de ton coach")}</h2>
        {rating != null && <span style={{ color: "var(--ep-strong)", fontWeight: 650 }}>{rating}/10</span>}
      </div>
      {text && <p>{text}</p>}
      <CoachReplyMedia audioUrl={checkin.coach_audio_url} videoUrl={checkin.coach_video_url} videoLink={checkin.coach_video_link} />
    </div>
  );
}

const replied = (c: CheckIn) => c.coach_replied_at != null || c.bilan_sent_at != null;

export default async function CheckinPage() {
  const t = await getT();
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

  // Revue de la semaine affichée au-dessus du formulaire, le jour du
  // check-in seulement : le membre a ses chiffres sous les yeux au moment
  // de répondre, au lieu de devoir les retrouver de mémoire. Le lundi,
  // c'est la semaine qui vient de se terminer qui compte.

  return (
    <div className="page-transition ep-stack" style={{ padding: "20px 16px 100px", maxWidth: 560, margin: "0 auto" }}>
      <header style={{ marginBottom: 8 }}>
        <h1 className="ep-title-xl">{t("Check-in")}</h1>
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
            <div className="ep-tile"><CoachReply checkin={existing} t={t} /></div>
          ) : (
            <div className="ep-tile ep-tile-row">
              <span className="ep-tile-icon" data-ok="true"><Check size={20} strokeWidth={3} aria-hidden /></span>
              <span className="ep-tile-text">
                <strong>{t("Check-in envoyé")}</strong>
                <small>{t("Ton coach te répond ici.")}</small>
              </span>
            </div>
          )}
          <section className="ep-sec">
            <div className="ep-sec-head">
              <h2>{t("Tes réponses")}</h2>
              <span>{new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(existing.created_at))}</span>
            </div>
            <div className="ep-tile" style={{ gap: 20 }}><Answers checkin={existing} t={t} /></div>
          </section>
        </>
      ) : (
        <>
          {weekReview && <WeekFigures data={weekReview} />}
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
                    <small>{new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(new Date(c.created_at))}{replied(c) ? `, ${t("retour reçu")}` : ""}</small>
                  </span>
                  <ChevronDown size={18} className="ep-tile-chev" aria-hidden />
                </summary>
                <div style={{ display: "flex", flexDirection: "column", gap: 20, padding: "4px 18px 20px" }}>
                  {replied(c) && <CoachReply checkin={c} t={t} />}
                  <Answers checkin={c} t={t} />
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
