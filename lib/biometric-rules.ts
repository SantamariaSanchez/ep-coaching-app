// Pure rule engine — no supabase/server imports, easy to unit-test and safe
// to import from client components too. Each rule looks at the latest log
// plus recent history and decides whether a concrete, actionable insight is
// warranted. This is intentionally conservative: it only fires when there's
// real data to back the suggestion, never just to "say something".

import { frNumber } from "@/lib/fr-number";

export interface BiometricLogInput {
  log_date: string;
  sleep_hours: number | null;
  readiness_score: number | null;
  hrv_ms: number | null;
  resting_hr: number | null;
  body_temp_deviation: number | null;
}

export type InsightSeverity = "info" | "warning" | "critical";

export interface GeneratedInsight {
  type: string;
  severity: InsightSeverity;
  message: string;
  suggestion: string;
}

function avg(values: number[]): number | null {
  const valid = values.filter((v) => v != null && !Number.isNaN(v));
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

// `logsAsc` = history sorted oldest → newest, last item is "today".
export function generateInsightsForLatest(logsAsc: BiometricLogInput[]): GeneratedInsight[] {
  if (logsAsc.length === 0) return [];
  const today = logsAsc[logsAsc.length - 1];
  const previous = logsAsc.slice(0, -1);
  const last7 = previous.slice(-7);
  const insights: GeneratedInsight[] = [];

  // ── 1. Sommeil insuffisant répété (≥3 des 4 derniers jours < 6h) ──
  const last4 = [...previous.slice(-3), today];
  const shortNights = last4.filter((l) => l.sleep_hours != null && l.sleep_hours < 6).length;
  if (shortNights >= 3) {
    insights.push({
      type: "sleep_debt",
      severity: "warning",
      message: `Moins de 6 h de sommeil, ${shortNights} nuits sur les 4 dernières.`,
      suggestion: "Ce soir, couche-toi plus tôt si tu peux. Et avant ta séance, regarde surtout comment tu te sens.",
    });
  }

  // ── 2. Récupération basse 2 jours consécutifs ──
  const yesterday = previous[previous.length - 1];
  if (
    today.readiness_score != null && today.readiness_score < 60 &&
    yesterday?.readiness_score != null && yesterday.readiness_score < 60
  ) {
    insights.push({
      type: "low_readiness_streak",
      severity: "warning",
      message: `Ta récupération est basse 2 jours de suite (${yesterday.readiness_score} puis ${today.readiness_score}).`,
      suggestion: "C'est une estimation de ta bague, pas un diagnostic. Regarde surtout comment tu te sens aujourd'hui.",
    });
  }

  // ── 3. HRV en baisse significative vs moyenne 7 jours ──
  const avgHrv7 = avg(last7.map((l) => l.hrv_ms).filter((v): v is number => v != null));
  if (today.hrv_ms != null && avgHrv7 != null && today.hrv_ms < avgHrv7 * 0.8) {
    insights.push({
      type: "hrv_drop",
      severity: "warning",
      message: `La variabilité de ton cœur est à ${frNumber(today.hrv_ms)} ms, ${Math.round((1 - today.hrv_ms / avgHrv7) * 100)} % sous ta moyenne de la semaine (${Math.round(avgHrv7)} ms).`,
      suggestion: "Ce chiffre bouge beaucoup d'un jour à l'autre, et c'est une estimation de ta bague. Fie-toi d'abord à comment tu te sens.",
    });
  }

  // ── 4. FC repos élevée vs moyenne 7 jours ──
  const avgRhr7 = avg(last7.map((l) => l.resting_hr).filter((v): v is number => v != null));
  if (today.resting_hr != null && avgRhr7 != null && today.resting_hr > avgRhr7 + 5) {
    insights.push({
      type: "resting_hr_elevated",
      severity: "info",
      message: `Ton cœur au repos bat à ${frNumber(today.resting_hr)} par minute, ${Math.round(today.resting_hr - avgRhr7)} de plus que ta moyenne de la semaine.`,
      suggestion: "Ça peut venir du sommeil, du stress, du café ou de la chaleur. C'est une estimation de ta bague, pas un diagnostic. Si ça dure ou si ça t'inquiète, parles-en à ton médecin.",
    });
  }

  // ── 5. Température corporelle nettement élevée (estimation, jamais un diagnostic) ──
  // Seuil aligné sur celui qu'Oura utilise pour son propre badge "élevée"
  // (~+0.5°C par rapport à la référence personnelle du client).
  if (today.body_temp_deviation != null && today.body_temp_deviation >= 0.5) {
    insights.push({
      type: "temperature_elevated",
      severity: "warning",
      message: `Ta température est ${frNumber(Math.round(today.body_temp_deviation * 10) / 10)} °C au-dessus de d'habitude.`,
      suggestion: "C'est une estimation de ta bague, pas un diagnostic. Si tu te sens mal ou si ça t'inquiète, parles-en à un professionnel de santé.",
    });
  }

  // ── 6. Tout est vert — bon jour pour pousser ──
  if (
    today.readiness_score != null && today.readiness_score >= 85 &&
    today.sleep_hours != null && today.sleep_hours >= 7.5 &&
    insights.length === 0
  ) {
    insights.push({
      type: "green_light",
      severity: "info",
      message: `T'as très bien récupéré (${today.readiness_score} sur 100, ${frNumber(today.sleep_hours)} h de sommeil).`,
      suggestion: "C'est une estimation de ta bague. Ta séance reste celle de ton programme ou de ton coach.",
    });
  }

  return insights;
}
