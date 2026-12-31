/**
 * Quand relancer un rappel du coach (app/api/cron/nag-tasks).
 * Une cliente relancée toutes les 30 minutes, nuit comprise, coupe les
 * notifications : par défaut on rappelle 1 fois, et jamais entre 21 h et 8 h.
 */
export const NAG_ONCE = 0;
export const NAG_CHOICES = [NAG_ONCE, 120, 1440];
const DAY_START = 8;
const DAY_END = 21;

/** Heure de Paris, 0 à 23. */
export function parisHour(now: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris" }).format(now));
}

export function isDaytime(now: Date): boolean {
  const h = parisHour(now);
  return h >= DAY_START && h < DAY_END;
}

export function nagDue(task: { nag_minutes: number; last_notified_at: string | null }, now: Date): boolean {
  if (!isDaytime(now)) return false;
  if (!task.last_notified_at) return true;
  if (task.nag_minutes <= 0) return false;
  return (now.getTime() - new Date(task.last_notified_at).getTime()) / 60000 >= task.nag_minutes;
}
