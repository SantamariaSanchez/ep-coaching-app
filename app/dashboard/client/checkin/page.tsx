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
import WeeklyReview from "@/components/ui/WeeklyReview";
import { getWeeklyReview } from "@/lib/weekly-review";
import { resolveWeekStart, trainingSummary } from "@/lib/weekly-review-helpers";
import { nowInParis, todayInParis } from "@/lib/dates";
import CoachOnlyGate from "@/components/ui/CoachOnlyGate";
import { CheckCircle2, Clock, Star, ExternalLink, CalendarDays } from "lucide-react";
import PageLinks from "@/components/ui/PageLinks";

const DAY_NAMES = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

function BilanRating({ rating }: { rating: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 3, flexWrap: "wrap" }}>
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} style={{
          width: 8, height: 8, borderRadius: "50%",
          background: i < rating ? "var(--ep-warn)" : "rgba(var(--ep-line-rgb),0.2)",
        }} />
      ))}
      <span style={{ marginLeft: 8, fontSize: 14, fontWeight: 900, color: "var(--ep-warn)" }}>
        {rating}<span style={{ fontSize: 10, fontWeight: 400, color: "rgba(var(--ep-warn-rgb),0.4)" }}>/10</span>
      </span>
    </div>
  );
}

function QA({ q, a }: { q: string; a: string | null | undefined }) {
  if (!a) return null;
  return (
    <div style={{ paddingBottom: 14, marginBottom: 14, borderBottom: "1px solid rgba(var(--ep-line-rgb),0.06)" }}>
      <p style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(var(--ep-accent-rgb),0.45)", margin: "0 0 5px" }}>{q}</p>
      <p style={{ fontSize: 13, color: "rgba(var(--ep-ink-rgb),0.72)", lineHeight: 1.6, margin: 0 }}>{a}</p>
    </div>
  );
}

function PastCheckinCard({ checkin }: { checkin: CheckIn }) {
  const date = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric", month: "long", year: "numeric",
  }).format(new Date(checkin.created_at));

  // coach_notes/coach_rating (répondu depuis l'onglet Check-ins de la fiche
  // client) est désormais le seul chemin de retour — bilan_text/bilan_rating
  // n'existe qu'en fallback pour les bilans déjà envoyés avant ce changement.
  const replyText = checkin.coach_notes ?? checkin.bilan_text;
  const replyRating = checkin.coach_rating ?? checkin.bilan_rating;
  const hasBilan = checkin.coach_replied_at != null || checkin.bilan_sent_at != null;

  return (
    <div className="ep-card" style={{ padding: "16px 18px" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
        <div>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "var(--ep-ink)" }}>
            Semaine {checkin.week_number}
          </p>
          <p style={{ margin: "2px 0 0", fontSize: 11, color: "rgba(var(--ep-ink-rgb),0.3)" }}>{date}</p>
        </div>
        {hasBilan ? (
          <span className="ep-badge-green" style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
            <CheckCircle2 size={10} /> Bilan reçu
          </span>
        ) : (
          <span className="ep-badge-amber" style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
            <Clock size={10} /> En attente
          </span>
        )}
      </div>

      {/* Weight */}
      {(checkin.weight != null || checkin.weight_avg != null) && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 16px", marginBottom: 12 }}>
          {checkin.weight != null && (
            <div>
              <p style={{ fontSize: 9, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(var(--ep-ink-rgb),0.25)", margin: "0 0 2px" }}>Poids</p>
              <p style={{ fontSize: 14, fontWeight: 800, color: "var(--ep-ink)", margin: 0 }}>{checkin.weight} kg</p>
            </div>
          )}
          {checkin.weight_avg != null && (
            <div>
              <p style={{ fontSize: 9, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(var(--ep-ink-rgb),0.25)", margin: "0 0 2px" }}>Moy. semaine</p>
              <p style={{ fontSize: 14, fontWeight: 800, color: "var(--ep-ink)", margin: 0 }}>{checkin.weight_avg} kg</p>
            </div>
          )}
        </div>
      )}

      {/* Attitude */}
      {checkin.attitude_rating != null && (
        <div style={{ marginBottom: 12 }}>
          <p style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(var(--ep-accent-rgb),0.45)", margin: "0 0 5px" }}>
            Attitude sur la semaine
          </p>
          <p style={{ fontSize: 14, fontWeight: 900, color: "var(--ep-ink)", margin: 0 }}>{checkin.attitude_rating}/10</p>
        </div>
      )}
      <QA q="Pourquoi cette attitude" a={checkin.attitude_explanation} />

      {/* Qualitative questions */}
      <QA q="Victoire n°1" a={checkin.biggest_win} />
      <QA q="Victoire n°2" a={checkin.biggest_win_2} />
      <QA q="Victoire n°3" a={checkin.biggest_win_3} />
      <QA q="Performances entraînement" a={checkin.training_review} />
      <QA q="Événements personnels" a={checkin.work_impact} />
      <QA q="Amélioration semaine prochaine" a={checkin.improvement_reflection} />
      <QA q="Soutien de l'entourage" a={checkin.entourage_support} />
      <QA q="Événements prévus" a={checkin.upcoming_obstacles} />
      <QA q="Ressenti sur l'accompagnement" a={checkin.plan_adherence_feedback} />
      {/* Legacy — anciennes questions retirées du formulaire mais gardées à
          l'affichage pour les check-ins déjà envoyés avant la refonte. */}
      <QA q="Physique" a={checkin.physique_feeling} />
      <QA q="Énergie / humeur / stress" a={checkin.energy_mood} />
      <QA q="Nutrition" a={checkin.nutrition_review} />
      <QA q="Digestion" a={checkin.digestion_review} />
      <QA q="Sommeil" a={checkin.sleep_review} />
      <QA q="Questions coach" a={checkin.coach_questions} />
      <QA q="Notes" a={checkin.additional_notes} />

      {/* Photos & vidéo uploadées */}
      {(checkin.photo_urls.length > 0 || checkin.video_url) && (
        <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
          {checkin.photo_urls.map((url, i) => (
            <a key={i} href={safeExternalUrl(url) ?? "#"} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Photo du bilan ${i + 1}`} style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 6, border: "1px solid rgba(var(--ep-line-rgb),0.3)" }} />
            </a>
          ))}
          {checkin.video_url && (
            <a href={safeExternalUrl(checkin.video_url) ?? "#"} target="_blank" rel="noopener noreferrer"
              style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 700, color: "var(--ep-accent)", textDecoration: "none" }}>
              <ExternalLink size={11} /> Vidéo
            </a>
          )}
        </div>
      )}

      {/* Anciens liens Drive (check-ins pré-upload direct) */}
      {(checkin.photo_drive_link || checkin.video_drive_link) && (
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          {checkin.photo_drive_link && (
            <a href={checkin.photo_drive_link} target="_blank" rel="noopener noreferrer"
              style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 700, color: "var(--ep-accent)", textDecoration: "none" }}>
              <ExternalLink size={11} /> Photos
            </a>
          )}
          {checkin.video_drive_link && (
            <a href={checkin.video_drive_link} target="_blank" rel="noopener noreferrer"
              style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 700, color: "var(--ep-accent)", textDecoration: "none" }}>
              <ExternalLink size={11} /> Vidéo
            </a>
          )}
        </div>
      )}

      {hasBilan && (
        <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid rgba(var(--ep-accent-rgb),0.1)" }}>
          <p className="ep-section-title" style={{ marginBottom: 8, display: "flex", alignItems: "center", gap: 4 }}>
            <Star size={10} />
            Bilan de ton coach
          </p>
          {replyRating != null && (
            <div style={{ marginBottom: 8 }}>
              <BilanRating rating={replyRating} />
            </div>
          )}
          {replyText && (
            <p style={{ fontSize: 13, color: "rgba(var(--ep-ink-rgb),0.72)", lineHeight: 1.6, margin: 0 }}>
              {replyText}
            </p>
          )}
          <CoachReplyMedia audioUrl={checkin.coach_audio_url} videoUrl={checkin.coach_video_url} videoLink={checkin.coach_video_link} />
        </div>
      )}
    </div>
  );
}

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
    <div className="page-transition" style={{ padding: "32px 20px 100px", maxWidth: 560, margin: "0 auto" }}>

      {/* Header */}
      <div className="animate-fade-up" style={{ marginBottom: 28 }}>
        <p className="ep-section-title" style={{ marginBottom: 4 }}>{t("Semaine")}{" "}{weekNum}</p>
        <h1 className="sr-only">{t("Check-in")}</h1>
      </div>
      <PageLinks links={[{ kind: "photos", label: "Photos", href: "/dashboard/client/photos" }]} />

      {existing ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {/* Sent confirmation */}
          <div className="ep-card animate-scale-in" style={{ padding: "16px 18px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{
                width: 36, height: 36, borderRadius: 12,
                background: "rgba(var(--ep-ok-rgb),0.12)",
                border: "1px solid rgba(var(--ep-ok-rgb),0.22)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <CheckCircle2 size={16} style={{ color: "var(--ep-ok)" }} />
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "var(--ep-ok)" }}>
                  {t("Check-in envoyé")}
                </p>
                <p style={{ margin: "2px 0 0", fontSize: 11, color: "rgba(var(--ep-ink-rgb),0.3)" }}>
                  {new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" })
                    .format(new Date(existing.created_at))}
                </p>
              </div>
            </div>
          </div>

          {/* This week recap */}
          <div className="ep-card" style={{ padding: "18px" }}>
            <p className="ep-section-title" style={{ marginBottom: 14 }}>{t("Ton bilan de la semaine")}</p>
            {(existing.weight != null || existing.weight_avg != null) && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 16px", marginBottom: 14 }}>
                {existing.weight != null && (
                  <div>
                    <p style={{ fontSize: 9, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(var(--ep-ink-rgb),0.25)", margin: "0 0 2px" }}>{t("Poids")}</p>
                    <p style={{ fontSize: 16, fontWeight: 900, color: "var(--ep-ink)", margin: 0 }}>{existing.weight}{" "}{t("kg")}</p>
                  </div>
                )}
                {existing.weight_avg != null && (
                  <div>
                    <p style={{ fontSize: 9, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(var(--ep-ink-rgb),0.25)", margin: "0 0 2px" }}>{t("Moy. semaine")}</p>
                    <p style={{ fontSize: 16, fontWeight: 900, color: "var(--ep-ink)", margin: 0 }}>{existing.weight_avg}{" "}{t("kg")}</p>
                  </div>
                )}
              </div>
            )}
            {existing.attitude_rating != null && (
              <div style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 9, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(var(--ep-ink-rgb),0.25)", margin: "0 0 2px" }}>
                  {t("Attitude sur la semaine")}
                </p>
                <p style={{ fontSize: 16, fontWeight: 900, color: "var(--ep-ink)", margin: 0 }}>{existing.attitude_rating}/10</p>
              </div>
            )}
            <QA q="Pourquoi cette attitude" a={existing.attitude_explanation} />
            <QA q="Victoire n°1" a={existing.biggest_win} />
            <QA q="Victoire n°2" a={existing.biggest_win_2} />
            <QA q="Victoire n°3" a={existing.biggest_win_3} />
            <QA q="Performances entraînement" a={existing.training_review} />
            <QA q="Événements personnels" a={existing.work_impact} />
            <QA q="Amélioration semaine prochaine" a={existing.improvement_reflection} />
            <QA q="Soutien de l'entourage" a={existing.entourage_support} />
            <QA q="Événements prévus" a={existing.upcoming_obstacles} />
            <QA q="Ressenti sur l'accompagnement" a={existing.plan_adherence_feedback} />
            {(existing.photo_urls.length > 0 || existing.video_url) && (
              <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                {existing.photo_urls.map((url, i) => (
                  <a key={i} href={safeExternalUrl(url) ?? "#"} target="_blank" rel="noopener noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`Photo du bilan ${i + 1}`} style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 8, border: "1px solid rgba(var(--ep-line-rgb),0.3)" }} />
                  </a>
                ))}
                {existing.video_url && (
                  <a href={safeExternalUrl(existing.video_url) ?? "#"} target="_blank" rel="noopener noreferrer"
                    style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 700, color: "var(--ep-accent)", textDecoration: "none" }}>
                    <ExternalLink size={11} />{" "}{t("Vidéo")}
                  </a>
                )}
              </div>
            )}
            {(existing.photo_drive_link || existing.video_drive_link) && (
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                {existing.photo_drive_link && (
                  <a href={existing.photo_drive_link} target="_blank" rel="noopener noreferrer"
                    style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 700, color: "var(--ep-accent)", textDecoration: "none" }}>
                    <ExternalLink size={11} />{" "}{t("Photos")}
                  </a>
                )}
                {existing.video_drive_link && (
                  <a href={existing.video_drive_link} target="_blank" rel="noopener noreferrer"
                    style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 700, color: "var(--ep-accent)", textDecoration: "none" }}>
                    <ExternalLink size={11} />{" "}{t("Vidéo")}
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Coach bilan */}
          {existing.coach_replied_at || existing.bilan_sent_at ? (
            <div className="ep-card-highlighted" style={{ padding: "18px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <Star size={13} style={{ color: "var(--ep-accent)" }} />
                <p className="ep-section-title" style={{ margin: 0 }}>
                  {t("Bilan de ton coach")}
                  {(existing.coach_rating ?? existing.bilan_rating) != null && (
                    <span style={{ marginLeft: 8, color: "var(--ep-warn)" }}>{existing.coach_rating ?? existing.bilan_rating}/10</span>
                  )}
                </p>
              </div>
              {(existing.coach_rating ?? existing.bilan_rating) != null && (
                <div style={{ marginBottom: 12 }}>
                  <BilanRating rating={(existing.coach_rating ?? existing.bilan_rating)!} />
                </div>
              )}
              {(existing.coach_notes ?? existing.bilan_text) && (
                <p style={{ fontSize: 13, color: "rgba(var(--ep-ink-rgb),0.8)", lineHeight: 1.65, margin: 0, whiteSpace: "pre-wrap" }}>
                  {existing.coach_notes ?? existing.bilan_text}
                </p>
              )}
              <CoachReplyMedia audioUrl={existing.coach_audio_url} videoUrl={existing.coach_video_url} videoLink={existing.coach_video_link} />
            </div>
          ) : (
            <div className="ep-card" style={{ padding: "16px 18px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Clock size={14} style={{ color: "rgba(var(--ep-warn-rgb),0.5)" }} />
                <p style={{ fontSize: 12, color: "rgba(var(--ep-ink-rgb),0.3)", margin: 0 }}>
                  {t("En attente du bilan coach…")}
                </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {/* Check-in ouvert tous les jours (2026-10-13, « zéro friction ») :
              un client occupé le jour prévu l'envoie la veille ou le
              lendemain plutôt que de sauter la semaine. */}
          {!isCheckinDay && (
            <div className="ep-card" style={{ padding: "12px 16px", display: "flex", gap: 10, alignItems: "center" }}>
              <CalendarDays size={16} style={{ color: "rgba(var(--ep-accent-rgb),0.7)", flexShrink: 0 }} />
              <p style={{ margin: 0, fontSize: 12.5, color: "rgba(var(--ep-ink-rgb),0.7)", lineHeight: 1.45 }}>
                {t("Ton jour habituel, c'est le")}{" "}{DAY_NAMES[checkinDay]}{". "}{t("Pas dispo ce jour-là ? Envoie-le maintenant, ton coach le reçoit tout de suite.")}
              </p>
            </div>
          )}
          {weekReview && (
            <>
              <WeeklyReview data={weekReview} basePath={null} today={today} canGoNext={false} canGoPrev={false} />
              {/* Point de départ pour la question "Performances entraînement"
                  du formulaire : le résumé factuel, prêt à être complété. */}
              <div className="ep-card" style={{ padding: "12px 16px" }}>
                <p className="ep-label" style={{ margin: "0 0 4px", fontSize: 9 }}>{t("Pour la question entraînement")}</p>
                <p style={{ margin: 0, fontSize: 13, color: "rgba(var(--ep-ink-rgb),0.75)", lineHeight: 1.5 }}>
                  {trainingSummary(weekReview)}
                </p>
              </div>
            </>
          )}
          <div className="ep-card">
            <CheckinForm weightAvgFromLogs={avgWeight} depth={trackingDepth} />
          </div>
        </div>
      )}

      {/* Past checkins */}
      {pastCheckins.length > 0 && (
        <section style={{ marginTop: 40 }}>
          <p className="ep-section-title" style={{ marginBottom: 4 }}>{t("Historique")}</p>
          <h2 className="ep-h2" style={{ marginBottom: 16 }}>{t("Mes bilans")}</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {pastCheckins.map((c) => (
              <PastCheckinCard key={c.id} checkin={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
