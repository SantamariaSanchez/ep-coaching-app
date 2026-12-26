import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addDaysToDate,
  formatSleepHours,
  formatWeekRange,
  formatWeightDelta,
  yearPace,
  type WeeklyReviewData,
} from "@/lib/weekly-review-helpers";
import { frNumber } from "@/lib/fr-number";
import { intlLocale, weekLetters } from "@/lib/i18n";
import { getLocale, getT } from "@/lib/i18n-server";
import { getUser } from "@/utils/auth";

// Revue de la semaine : purement présentationnel (pas de "use client"),
// tout est calculé côté serveur par lib/weekly-review.ts. Partagé entre
// l'espace membre (/dashboard/client/semaine), l'espace "Moi" du coach
// (/dashboard/coach/moi/semaine) et le check-in des membres coachés.

function fr(n: number, digits = 0): string {
  return frNumber(n, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

type Show = { entrainement: boolean; nutrition: boolean; pas: boolean; sommeil: boolean; poids: boolean };
const SHOW_ALL: Show = { entrainement: true, nutrition: true, pas: true, sommeil: true, poids: true };

/** Ce qui a été fait dans la semaine, sur une carte. Rien de noté = pas de case,
 * et jamais « 1/3 » : ce qui manque ressemble à une note. */
export async function WeekFigures({ data: d, show: shown = SHOW_ALL, noWeight = false }: { data: WeeklyReviewData; show?: Show; /** Relation à la nourriture signalée : ni poids ni repas comptés. */ noWeight?: boolean }) {
  const show = noWeight ? { ...shown, poids: false, nutrition: false } : shown;
  const t = await getT();
  const figures = [
    show.entrainement && d.sessionsDone > 0 && { v: `${d.sessionsDone}`, l: t(d.sessionsDone > 1 ? "séances" : "séance") },
    d.bilanDays > 0 && { v: `${d.bilanDays}`, l: t(d.bilanDays > 1 ? "bilans" : "bilan") },
    show.poids && d.avgWeight != null && { v: `${fr(d.avgWeight, 1)} kg`, l: d.weightDelta != null ? formatWeightDelta(d.weightDelta) : t("en moyenne") },
    show.pas && d.avgSteps != null && { v: fr(d.avgSteps), l: t("pas par jour") },
    show.sommeil && d.avgSleep != null && { v: formatSleepHours(d.avgSleep), l: t("par nuit") },
    show.nutrition && d.nutritionDays > 0 && { v: `${d.nutritionDays}`, l: t(d.nutritionDays > 1 ? "jours de repas notés" : "jour de repas noté") },
  ].filter((f): f is { v: string; l: string } => !!f);
  if (figures.length === 0) return null;
  return (
    <div className="ep-tile">
      <div className="ep-figures ep-figures-grid">
        {figures.map((f) => <div key={f.l}><strong>{f.v}</strong><span>{f.l}</span></div>)}
      </div>
    </div>
  );
}

export default async function WeeklyReview({
  data: d,
  basePath,
  today,
  canGoNext,
  canGoPrev = true,
  show = SHOW_ALL,
}: {
  /** Personnalisation Mon appli : chiffres des seuls suivis choisis. */
  show?: Show;
  data: WeeklyReviewData;
  /** Page qui porte la navigation ?semaine=. */
  basePath: string;
  today: string;
  canGoNext: boolean;
  canGoPrev?: boolean;
}) {
  const [t, locale] = await Promise.all([getT(), getUser().then((u) => getLocale(u?.id))]);
  const letters = weekLetters(locale);
  const pace = show.entrainement ? yearPace(d) : null;
  const habitDays = d.habitDays.filter((p) => (p.score ?? 0) > 0).length;
  return (
    <div className="ep-stack">
      <nav className="ep-week-nav" aria-label={t("Changer de semaine")}>
        {canGoPrev ? <Link href={`${basePath}?semaine=${addDaysToDate(d.weekStart, -7)}`} aria-label={t("Semaine précédente")}><ChevronLeft size={20} aria-hidden /></Link> : <span />}
        <strong>{formatWeekRange(d.weekStart, intlLocale(locale))}</strong>
        {canGoNext ? <Link href={`${basePath}?semaine=${addDaysToDate(d.weekStart, 7)}`} aria-label={t("Semaine suivante")}><ChevronRight size={20} aria-hidden /></Link> : <span />}
      </nav>

      <WeekFigures data={d} show={show} />
      {pace && (
        <p className="ep-tile-sub" style={{ textAlign: "center" }}>
          {pace.perWeek === 1 ? t("Une séance par semaine, ça fait {b} séances par an.", { b: pace.perYear }) : t("{a} séances par semaine, ça fait {b} séances par an.", { a: pace.perWeek, b: pace.perYear })}
        </p>
      )}

      {/* À 0, on ne dit rien : un chiffre qui ne sert qu'à reprocher n'aide personne. */}
      {habitDays > 0 && (
        <div className="ep-tile">
          <div className="ep-big"><strong>{habitDays}</strong><span>{t(habitDays > 1 ? "jours avec tes habitudes" : "jour avec tes habitudes")}</span></div>
          <div className="ep-bars">
            {d.habitDays.map((p, i) => (
              <div key={p.date} data-today={p.date === today || undefined} title={p.score ? t("Habitudes tenues") : p.date > today ? t("À venir") : undefined}>
                <i><b style={{ height: `${p.score != null ? Math.max(6, p.score) : 0}%` }} /></i>
                <span>{letters[i]}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {d.leftLabels.length > 0 && (
        <div className="ep-tile ep-tile-row">
          <span className="ep-tile-text">
            <small>{t("Il te reste cette semaine")}</small>
            <strong>{d.leftLabels.join(", ")}</strong>
          </span>
        </div>
      )}

      {d.records.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t(d.records.length > 1 ? "Records battus" : "Record battu")}</h2></div>
          <ul className="ep-group">
            {d.records.slice(0, 6).map((r, i) => (
              <li key={i} className="ep-exo">
                <span className="ep-exo-name">{r.exercise}</span>
                <span className="ep-exo-target"><strong>{r.weightKg != null ? `${fr(r.weightKg, r.weightKg % 1 === 0 ? 0 : 1)} kg` : ""}{r.reps ? ` × ${r.reps}` : ""}</strong></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
