"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import CoachReplyMedia from "@/components/ui/CoachReplyMedia";
import { splitReply } from "@/lib/checkin-reply";
import { safeExternalUrl } from "@/lib/sanitize";
import type { CheckIn } from "@/utils/checkins";
import type { WeeklyAverages } from "@/utils/daily-logs";
import { frNumber } from "@/lib/fr-number";

const ANSWERS: { key: keyof CheckIn; label: string }[] = [
  { key: "biggest_win", label: "Victoire n°1" },
  { key: "biggest_win_2", label: "Victoire n°2" },
  { key: "biggest_win_3", label: "Victoire n°3" },
  { key: "attitude_explanation", label: "Pourquoi cette attitude" },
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
  { key: "client_notes", label: "Notes" },
  { key: "additional_notes", label: "Notes" },
];

const num = (n: number, digits = 1) => frNumber(n, { maximumFractionDigits: digits });
const ok = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);

/** Ce qu'elle a envoyé : chiffres, réponses, médias. Même vue des 2 côtés ;
 *  le coach y ajoute les moyennes de ses bilans du jour. */
export function CheckinAnswers({ checkin, averages, previousWeight, media = true }: {
  checkin: CheckIn;
  averages?: WeeklyAverages;
  previousWeight?: number | null;
  /** Les photos et vidéos ont déjà leur propre étape dans le retour guidé. */
  media?: boolean;
}) {
  const t = useT();
  const quiet = useQuietFood();
  const week = averages && averages.daysLogged > 0 ? averages : null;
  const average = checkin.weight_avg ?? week?.weight;
  const sleep = checkin.sleep_hours ?? week?.sleep_hours;
  const change = ok(average) && ok(previousWeight) ? Math.round((average - previousWeight) * 10) / 10 : null;
  const figures = [
    !quiet && ok(checkin.weight) && { v: `${num(checkin.weight)} kg`, l: t("Poids") },
    !quiet && ok(average) && { v: `${num(average)} kg`, l: t("Moyenne") },
    !quiet && change !== null && { v: `${change > 0 ? "+" : ""}${num(change)} kg`, l: t("Depuis le dernier") },
    ok(checkin.attitude_rating) && { v: `${checkin.attitude_rating}/10`, l: t("Attitude") },
    ok(sleep) && { v: `${num(sleep)} h`, l: t("Sommeil") },
    ok(checkin.steps_per_day) && { v: num(checkin.steps_per_day, 0), l: t("Pas par jour") },
    !quiet && ok(week?.calories_kcal) && { v: num(week.calories_kcal, 0), l: t("Calories") },
    !quiet && ok(week?.proteins_g) && { v: `${num(week.proteins_g, 0)} g`, l: t("Protéines") },
  ].filter((f): f is { v: string; l: string } => !!f);

  const answers = ANSWERS.flatMap(({ key, label }) => {
    const a = checkin[key];
    return typeof a === "string" && a.trim() ? [{ key, label, a }] : [];
  });
  const links = media
    ? [
        ...(checkin.video_url ? [{ href: checkin.video_url, label: t("Vidéo") }] : []),
        ...(checkin.photo_drive_link ? [{ href: checkin.photo_drive_link, label: t("Photos") }] : []),
        ...(checkin.video_drive_link ? [{ href: checkin.video_drive_link, label: t("Vidéo") }] : []),
      ]
    : [];

  return (
    <>
      {figures.length > 0 && (
        <div className={figures.length > 3 ? "ep-figures ep-figures-grid" : "ep-figures"}>
          {figures.map((f) => <div key={f.l}><strong>{f.v}</strong><span>{f.l}</span></div>)}
        </div>
      )}
      {answers.length > 0 && (
        <dl className="ep-answers">
          {answers.map(({ key, label, a }) => <div key={key}><dt>{t(label)}</dt><dd>{a}</dd></div>)}
        </dl>
      )}
      {media && checkin.photo_urls.length > 0 && (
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
      {figures.length === 0 && answers.length === 0 && !media && (
        <p className="ep-form-hint">{t("Pas de réponse écrite cette semaine.")}</p>
      )}
    </>
  );
}

/** Le retour du coach : ce qu'il a vu, puis un seul geste. coach_notes est le
 *  chemin actuel ; bilan_text ne reste que pour les anciens retours. */
export function CheckinReply({ checkin, title }: { checkin: CheckIn; title: React.ReactNode }) {
  const t = useT();
  const { seen, gesture } = splitReply(checkin.coach_notes ?? checkin.bilan_text);
  return (
    <div className="ep-reply">
      {title}
      {seen && <p>{seen}</p>}
      {gesture && (
        <div className="ep-gesture">
          <span>{t("Le geste de la semaine")}</span>
          <strong>{gesture}</strong>
        </div>
      )}
      <CoachReplyMedia audioUrl={checkin.coach_audio_url} videoUrl={checkin.coach_video_url} videoLink={checkin.coach_video_link} />
    </div>
  );
}
