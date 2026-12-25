import { addDaysToDateStr } from "@/lib/live-time";

// Jours où la personne a VRAIMENT suivi ses repas (24/12, « je tiens pas ma
// diète, c'est pas normal que l'appli s'adapte pas »). En suivi fixe, la
// journée se remplit toute seule avec le plan : ces lignes-là ne prouvent
// rien, l'appli croyait la diète tenue alors que personne n'avait rien coché.
// Compte comme suivi : un repas coché, ou un aliment noté hors plan.
// Fichier pur, testé dans lib/__tests__/food-adherence.test.ts.

export interface FoodLogRow {
  logged_at?: unknown;
  diet_plan_meal_id?: unknown;
}

export function followedFoodDays(logs: FoodLogRow[], checks: { log_date?: unknown }[]): Set<string> {
  const days = new Set<string>();
  for (const l of logs) {
    const d = String(l.logged_at ?? "").slice(0, 10);
    if (d && !l.diet_plan_meal_id) days.add(d);
  }
  for (const c of checks) {
    const d = String(c.log_date ?? "").slice(0, 10);
    if (d) days.add(d);
  }
  return days;
}

/**
 * Lignes vraiment mangées : aliment noté à la main, ou repas du plan coché.
 * Sert à tout calcul qui décide (moyenne de calories, ajustement de phase).
 */
export function eatenRows<T extends FoodLogRow & { meal_slot?: unknown }>(
  logs: T[],
  checks: { log_date?: unknown; meal_slot?: unknown; status?: unknown }[]
): T[] {
  const key = (d: unknown, slot: unknown) => `${String(d ?? "").slice(0, 10)}|${String(slot ?? "breakfast")}`;
  const done = new Set(checks.filter((c) => c.status !== "saute").map((c) => key(c.log_date, c.meal_slot)));
  return logs.filter((l) => !l.diet_plan_meal_id || done.has(key(l.logged_at, l.meal_slot)));
}

const OVER_TOLERANCE = 1.05;
/** Un café noté n'est pas une journée : elle ferait baisser la moyenne pour rien. */
const DAY_NOTED_SHARE = 0.6;
const MIN_OTHER_DAYS = 3;

/**
 * Une journée au-dessus se juge sur la semaine. `null` : rien à dire (pas de dépassement, ou
 * c'est toute la semaine qui dépasse). `average: null` : trop peu de jours notés pour une moyenne.
 */
export function weekHolds(kcalByDay: Record<string, number>, date: string, target: number): { average: number | null } | null {
  const day = kcalByDay[date] ?? 0;
  if (target <= 0 || day <= target * OVER_TOLERANCE) return null;
  const others = [1, 2, 3, 4, 5, 6].map((n) => kcalByDay[addDaysToDateStr(date, -n)] ?? 0).filter((k) => k >= target * DAY_NOTED_SHARE);
  if (others.length < MIN_OTHER_DAYS) return { average: null };
  const average = Math.round((day + others.reduce((a, b) => a + b, 0)) / (others.length + 1));
  return average <= target * OVER_TOLERANCE ? { average } : null;
}
