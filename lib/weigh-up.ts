// Le poids est monté depuis la dernière pesée : une seule phrase, au moment où
// elle l'écrit. C'est là que beaucoup lâchent tout, ou mangent encore moins.
// La règle « jamais une pesée, toujours une tendance » est dans
// lib/tracking-profile.ts.

export interface WeighPoint { date: string; kg: number }

/** En dessous, c'est le bruit de la balance. */
export const WEIGH_UP_MIN_KG = 0.3;
/** Au dessus, ou après une longue pause, on ne dit plus que c'est de l'eau. */
export const WEIGH_UP_MAX_SHARE = 0.03;
export const WEIGH_UP_MAX_DAYS = 8;
/** Une moyenne sur moins de pesées ne dit rien. */
export const WEIGH_AVERAGE_MIN = 3;

const DAY = 86_400_000;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** Les pesées d'avant ce jour, sur 8 jours, la plus récente d'abord. */
export function recentWeighs(logs: { log_date: string; weight_morning?: number | null }[], date: string): WeighPoint[] {
  return logs
    .flatMap((l) => (l.weight_morning != null ? [{ date: l.log_date, kg: Number(l.weight_morning) }] : []))
    .filter((p) => p.date < date && daysBetween(p.date, date) <= WEIGH_UP_MAX_DAYS)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** null : rien à dire. Sinon la moyenne des 7 derniers jours, si elle existe. */
export function weighUp(date: string, kg: number | null | undefined, before: WeighPoint[]): { average: number | null } | null {
  const last = before[0];
  if (kg == null || !last) return null;
  const gap = Math.round((kg - last.kg) * 10) / 10;
  if (gap < WEIGH_UP_MIN_KG || gap > last.kg * WEIGH_UP_MAX_SHARE) return null;
  const week = [kg, ...before.filter((p) => daysBetween(p.date, date) < 7).map((p) => p.kg)];
  if (week.length < WEIGH_AVERAGE_MIN) return { average: null };
  return { average: Math.round((week.reduce((s, n) => s + n, 0) / week.length) * 10) / 10 };
}
