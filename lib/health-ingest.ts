import { parseIngestDate, parseSteps } from "@/lib/steps-sync";

// Données lues par l'appli Android dans Health Connect (montre, bague,
// téléphone) : pas, nuit, cœur au repos, VFC, poids. Fichier pur.

export interface HealthDay {
  date: string;
  steps: number | null;
  sleepHours: number | null;
  bedtime: string | null;
  wake: string | null;
  restingHr: number | null;
  hrv: number | null;
  weight: number | null;
}

export const MAX_HEALTH_DAYS = 7;

const num = (v: unknown, min: number, max: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
const time = (v: unknown): string | null => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);

/** Une mesure impossible est ignorée ; une date fausse fait refuser l'envoi. */
export function parseHealthDays(raw: unknown, today: string): HealthDay[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_HEALTH_DAYS) return null;
  const out = new Map<string, HealthDay>();
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const o = item as Record<string, unknown>;
    const date = typeof o.date === "string" && o.date ? parseIngestDate(o.date, today) : null;
    if (!date) return null;
    const sleepMin = num(o.sleep_min, 30, 18 * 60);
    const weight = num(o.weight, 30, 300);
    const hr = num(o.resting_hr, 25, 140);
    const hrv = num(o.hrv, 1, 300);
    out.set(date, {
      date,
      steps: o.steps == null ? null : parseSteps(o.steps),
      sleepHours: sleepMin == null ? null : Math.round((sleepMin / 60) * 100) / 100,
      bedtime: sleepMin == null ? null : time(o.bedtime),
      wake: sleepMin == null ? null : time(o.wake),
      restingHr: hr == null ? null : Math.round(hr),
      hrv: hrv == null ? null : Math.round(hrv),
      weight: weight == null ? null : Math.round(weight * 10) / 10,
    });
  }
  return [...out.values()];
}

type LogRow = Partial<Record<"sleep_hours" | "bedtime_actual" | "wake_time_actual" | "resting_hr" | "hrv" | "weight_morning", unknown>>;

/** Ce qui manque au bilan, et rien d'autre : une saisie à la main gagne toujours. */
export function fillEmptyLog(existing: LogRow | null, d: HealthDay, withWeight: boolean): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  const put = (col: keyof LogRow, v: string | number | null) => {
    if (v != null && existing?.[col] == null) out[col] = v;
  };
  // Les heures d'une nuit déjà saisie ne se mélangent pas à celles de la montre.
  if (existing?.sleep_hours == null) {
    put("sleep_hours", d.sleepHours);
    put("bedtime_actual", d.bedtime);
    put("wake_time_actual", d.wake);
  }
  put("resting_hr", d.restingHr);
  put("hrv", d.hrv);
  if (withWeight) put("weight_morning", d.weight);
  return out;
}
