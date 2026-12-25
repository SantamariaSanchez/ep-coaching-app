// Où en est la road map : la phase en cours, celle d'après, et si le poids
// suit. Rien d'autre (25/12/2026) : ni note, ni couleur de semaine, ni
// « jours manqués ». Le détail d'une semaine est dans « Ma semaine ».
//
// Module pur : les données viennent de utils/phase-pilot.ts, toutes les dates
// sont des chaînes YYYY-MM-DD (lib/roadmap-weeks.ts). Les vitesses de poids
// viennent de lib/coaching-knowledge.ts, et rien ici ne propose de changer
// les calories : c'est le coach qui décide.

import { ADJUSTMENT_RULES } from "@/lib/coaching-knowledge";
import { PHASE_COLORS } from "@/lib/roadmap-colors";
import { addDaysIso, diffDaysIso, maxIso } from "@/lib/roadmap-weeks";

export type PilotPerspective = "self" | "coach";

export interface PilotPhaseInput { type: string; label: string; start_date: string; end_date: string }
export interface PilotObjectiveInput { type: string; label: string; target_date: string; is_achieved: boolean }
export interface WeightPoint { date: string; kg: number }

export interface PhasePilotInput {
  roadmap: { start_date: string; end_date: string };
  phases: PilotPhaseInput[];
  objectives: PilotObjectiveInput[];
  today: string;
  /** Pesées du matin (daily_logs.weight_morning), une par jour. */
  weights: WeightPoint[];
  /** profiles.competition_date, dernier repli pour le compte à rebours. */
  competitionDate: string | null;
  perspective: PilotPerspective;
}

export interface PhasePilot {
  status: "before" | "active" | "gap" | "after";
  phase: { label: string; endDate: string; week: number; weeks: number; pct: number } | null;
  next: { label: string; startDate: string } | null;
  competition: { label: string; days: number } | null;
  /** Une phrase à traduire et son nombre. null : trop peu de pesées pour le dire. */
  weight: { text: string; kg: string } | null;
  latest: WeightPoint | null;
}

const corridors = ADJUSTMENT_RULES.weeklyRatePct;
/** Vitesse de poids par phase, en % du poids de corps par semaine. */
const RATES: Record<string, { min: number; max: number }> = {
  masse: corridors.surplus,
  deficit: corridors.deficit,
  maintenance: corridors.maintenance,
  diet_break: corridors.maintenance,
};
// Phases courtes : elles suivent la vitesse de la phase d'avant.
const INHERITING_TYPES = new Set(["deload", "devolume", "refeed"]);
// Trop courtes pour une tendance calculée sur elles seules.
const SHORT_TYPES = new Set(["deload", "devolume", "refeed", "diet_break", "peak_week", "competition"]);

// 6 semaines : sur 35 jours la pente sautait à plus de 1 kg par semaine au gré
// de 2 pesées ; sur 6 semaines elle reste lisible (testé sur de vraies pesées).
const TREND_WINDOW_DAYS = 42;
const TREND_MIN_POINTS = 5;
const TREND_MIN_SPAN_DAYS = 14;
const TREND_SOLID_POINTS = 8;
const TREND_SOLID_SPAN_DAYS = 21;
// Au-delà, la pente est trop incertaine pour dire si le rythme est bon.
const TREND_MAX_MARGIN_PCT = 0.25;

/**
 * Régression linéaire (moindres carrés) du poids sur les jours écoulés depuis
 * la première pesée. null sous 5 pesées ou 14 jours couverts : en dessous, le
 * bruit d'une pesée (eau, repas de la veille) domine la tendance.
 */
export function linearTrend(
  points: WeightPoint[]
): {
  slopePerDay: number;
  intercept: number;
  n: number;
  spanDays: number;
  day0: string;
  mean: number;
  /** Erreur type de la pente (kg/jour). */
  seSlopePerDay: number;
} | null {
  if (points.length < TREND_MIN_POINTS) return null;
  const sorted = [...points].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const day0 = sorted[0].date;
  const xs = sorted.map((p) => diffDaysIso(day0, p.date));
  const ys = sorted.map((p) => p.kg);
  const spanDays = xs[xs.length - 1];
  if (spanDays < TREND_MIN_SPAN_DAYS) return null;
  const n = sorted.length;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  if (den === 0) return null;
  const slopePerDay = num / den;
  const intercept = my - slopePerDay * mx;
  let sse = 0;
  for (let i = 0; i < n; i++) sse += (ys[i] - (intercept + slopePerDay * xs[i])) ** 2;
  const seSlopePerDay = Math.sqrt(sse / (n - 2) / den);
  return { slopePerDay, intercept, n, spanDays, day0, mean: my, seSlopePerDay };
}

const labelOf = (p: { type: string; label: string }) => p.label || (PHASE_COLORS[p.type as keyof typeof PHASE_COLORS] ?? PHASE_COLORS.custom).label;
const byDate = <T extends { date: string }>(a: T, b: T) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const kgFr = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(n);

const SELF = {
  stable: "Ton poids est stable.",
  up: "Tu prends {kg} kg par semaine.",
  down: "Tu perds {kg} kg par semaine.",
  upGood: "Tu prends {kg} kg par semaine, c'est le bon rythme.",
  downGood: "Tu perds {kg} kg par semaine, c'est le bon rythme.",
  upFast: "Tu prends {kg} kg par semaine, c'est un peu rapide.",
  downFast: "Tu perds {kg} kg par semaine, c'est un peu rapide.",
  upSlow: "Tu prends {kg} kg par semaine, c'est plus lent que prévu.",
  downSlow: "Tu perds {kg} kg par semaine, c'est plus lent que prévu.",
};
const COACH: typeof SELF = {
  stable: "Son poids est stable.",
  up: "+{kg} kg par semaine.",
  down: "-{kg} kg par semaine.",
  upGood: "+{kg} kg par semaine, c'est le bon rythme.",
  downGood: "-{kg} kg par semaine, c'est le bon rythme.",
  upFast: "+{kg} kg par semaine, c'est un peu rapide.",
  downFast: "-{kg} kg par semaine, c'est un peu rapide.",
  upSlow: "+{kg} kg par semaine, c'est plus lent que prévu.",
  downSlow: "-{kg} kg par semaine, c'est plus lent que prévu.",
};
/** Toutes les phrases, pour vérifier qu'elles ont leur version anglaise. */
export const WEIGHT_SENTENCES = [...Object.values(SELF), ...Object.values(COACH)];

function weightSentence(points: WeightPoint[], rate: { min: number; max: number } | null, perspective: PilotPerspective): PhasePilot["weight"] {
  const fit = linearTrend(points);
  if (!fit) return null;
  const margin = ((1.96 * fit.seSlopePerDay * 7) / fit.mean) * 100;
  if (fit.n < TREND_SOLID_POINTS || fit.spanDays < TREND_SOLID_SPAN_DAYS || margin > TREND_MAX_MARGIN_PCT) return null;
  const perWeek = fit.slopePerDay * 7;
  const pct = (perWeek / fit.mean) * 100;
  const kg = kgFr(Math.abs(perWeek));
  const key = ((): keyof typeof SELF => {
    if (kg === "0") return "stable";
    const dir = perWeek > 0 ? "up" : "down";
    if (!rate) return dir;
    // Maintien : bouger un peu, c'est être stable.
    if (rate.min < 0 && rate.max > 0) return pct >= rate.min && pct <= rate.max ? "stable" : dir;
    // Le poids va à l'inverse de la phase : on le dit, sans juger.
    if ((rate.max <= 0) !== (perWeek < 0)) return dir;
    if (pct >= rate.min && pct <= rate.max) return `${dir}Good`;
    return Math.abs(pct) > Math.max(Math.abs(rate.min), Math.abs(rate.max)) ? `${dir}Fast` : `${dir}Slow`;
  })();
  return { text: (perspective === "self" ? SELF : COACH)[key], kg };
}

export function computePhasePilot({ roadmap, phases: rawPhases, objectives, today, weights: rawWeights, competitionDate, perspective }: PhasePilotInput): PhasePilot {
  const phases = [...rawPhases].sort((a, b) => (a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : 0));
  const weights = [...rawWeights].sort(byDate).filter((w) => w.date <= today);
  const active = phases.find((p) => p.start_date <= today && p.end_date >= today) ?? null;
  const next = phases.find((p) => p.start_date > today) ?? null;

  // Compte à rebours : l'objectif « Compétition », sinon la phase, sinon la date du profil.
  const target = objectives.filter((o) => o.type === "competition" && !o.is_achieved && o.target_date >= today).sort((a, b) => (a.target_date < b.target_date ? -1 : 1))[0];
  const contest = phases.find((p) => p.type === "competition" && p.start_date >= today);
  const competition = target
    ? { label: target.label || "Compétition", days: diffDaysIso(today, target.target_date) }
    : contest
    ? { label: labelOf(contest), days: diffDaysIso(today, contest.start_date) }
    : competitionDate && competitionDate >= today
    ? { label: "Compétition", days: diffDaysIso(today, competitionDate) }
    : null;

  let rate = active ? RATES[active.type] ?? null : null;
  if (active && !rate && INHERITING_TYPES.has(active.type)) {
    const before = phases.filter((p) => p.start_date < active.start_date && RATES[p.type]);
    rate = before.length ? RATES[before[before.length - 1].type] : null;
  }

  const from = addDaysIso(today, -(TREND_WINDOW_DAYS - 1));
  const cut = active && !SHORT_TYPES.has(active.type) ? active.start_date : null;
  let series = weights.filter((w) => w.date >= (cut ? maxIso(from, cut) : from));
  // Longue phase, peu de pesées récentes : toute la phase.
  if (series.length < TREND_MIN_POINTS && cut && cut < from) series = weights.filter((w) => w.date >= cut);

  const days = active ? diffDaysIso(active.start_date, active.end_date) + 1 : 0;
  const elapsed = active ? diffDaysIso(active.start_date, today) + 1 : 0;
  return {
    status: active ? "active" : today < roadmap.start_date ? "before" : today > roadmap.end_date ? "after" : "gap",
    phase: active ? { label: labelOf(active), endDate: active.end_date, week: Math.ceil(elapsed / 7), weeks: Math.ceil(days / 7), pct: (elapsed / days) * 100 } : null,
    next: next ? { label: labelOf(next), startDate: next.start_date } : null,
    competition,
    weight: active ? weightSentence(series, rate, perspective) : null,
    latest: weights[weights.length - 1] ?? null,
  };
}
