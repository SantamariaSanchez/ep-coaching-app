import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addDaysToDate,
  formatSleepHours,
  formatWeekRange,
  formatWeightDelta,
  type WeeklyReviewData,
} from "@/lib/weekly-review-helpers";
import { frNumber } from "@/lib/fr-number";

// Revue de la semaine : purement présentationnel (pas de "use client"),
// tout est calculé côté serveur par lib/weekly-review.ts. Partagé entre
// l'espace membre (/dashboard/client/semaine), l'espace "Moi" du coach
// (/dashboard/coach/moi/semaine) et le check-in des membres coachés.

const DOW_SHORT = ["L", "M", "M", "J", "V", "S", "D"];

function fr(n: number, digits = 0): string {
  return frNumber(n, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

type Show = { entrainement: boolean; nutrition: boolean; pas: boolean; sommeil: boolean; poids: boolean };
const SHOW_ALL: Show = { entrainement: true, nutrition: true, pas: true, sommeil: true, poids: true };

/** Les chiffres de la semaine, sur une carte. Rien de noté = pas de case. */
export function WeekFigures({ data: d, show = SHOW_ALL }: { data: WeeklyReviewData; show?: Show }) {
  const figures = [
    show.entrainement && { v: d.sessionsPlanned ? `${d.sessionsDone}/${d.sessionsPlanned}` : `${d.sessionsDone}`, l: d.sessionsDone > 1 ? "séances" : "séance" },
    { v: `${d.bilanDays}/${d.daysElapsed}`, l: d.bilanDays > 1 ? "bilans" : "bilan" },
    show.poids && d.avgWeight != null && { v: `${fr(d.avgWeight, 1)} kg`, l: d.weightDelta != null ? formatWeightDelta(d.weightDelta) : "en moyenne" },
    show.pas && d.avgSteps != null && { v: fr(d.avgSteps), l: "pas par jour" },
    show.sommeil && d.avgSleep != null && { v: formatSleepHours(d.avgSleep), l: "par nuit" },
    show.nutrition && d.nutritionDays > 0 && { v: `${d.nutritionDays}/${d.daysElapsed}`, l: "jours de repas notés" },
  ].filter((f): f is { v: string; l: string } => !!f);
  return (
    <div className="ep-tile">
      <div className="ep-figures ep-figures-grid">
        {figures.map((f) => <div key={f.l}><strong>{f.v}</strong><span>{f.l}</span></div>)}
      </div>
    </div>
  );
}

export default function WeeklyReview({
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
  return (
    <div className="ep-stack">
      <nav className="ep-week-nav" aria-label="Changer de semaine">
        {canGoPrev ? <Link href={`${basePath}?semaine=${addDaysToDate(d.weekStart, -7)}`} aria-label="Semaine précédente"><ChevronLeft size={20} aria-hidden /></Link> : <span />}
        <strong>{formatWeekRange(d.weekStart)}</strong>
        {canGoNext ? <Link href={`${basePath}?semaine=${addDaysToDate(d.weekStart, 7)}`} aria-label="Semaine suivante"><ChevronRight size={20} aria-hidden /></Link> : <span />}
      </nav>

      <WeekFigures data={d} show={show} />

      {d.avgHabit != null && (
        <div className="ep-tile">
          <div className="ep-big"><strong>{d.avgHabit}<small> %</small></strong><span>de tes habitudes tenues</span></div>
          <div className="ep-bars">
            {d.habitDays.map((p, i) => (
              <div key={p.date} data-today={p.date === today || undefined} title={p.score != null ? `${p.score} %` : p.date > today ? "À venir" : "Rien de suivi"}>
                <i><b style={{ height: `${p.score != null ? Math.max(6, p.score) : 0}%` }} /></i>
                <span>{DOW_SHORT[i]}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {d.missedLabels.length > 0 && (
        <div className="ep-tile ep-tile-row">
          <span className="ep-tile-text">
            <small>{d.missedLabels.length > 1 ? "Séances manquées" : "Séance manquée"}</small>
            <strong>{d.missedLabels.join(", ")}</strong>
          </span>
        </div>
      )}

      {d.records.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{d.records.length > 1 ? "Records battus" : "Record battu"}</h2></div>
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
