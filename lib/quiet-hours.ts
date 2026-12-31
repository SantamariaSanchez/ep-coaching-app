// Item 50 (chantier 50 idées) : heures de silence pour les notifications
// push. NULL en base veut dire "pas de préférence explicite", pas
// "désactivé". Pour désactiver complètement, un utilisateur met la même
// heure aux deux bornes (0 durée, jamais "dans" la plage).
//
// Sans réglage, le silence suit le sommeil de la personne (25/12/2026) :
// 22 h à 7 h coupait le rappel du midi d'une infirmière de nuit, qui déjeune
// à 22 h 30, et la réveillait en pleine journée. Ses heures viennent de
// l'agenda (user_settings.agenda_day_start / _end), son fuseau de l'appareil
// (user_settings.timezone).
import { localParts, DEFAULT_TZ } from "@/lib/schedule-time";

export const DEFAULT_QUIET_START = 22;
export const DEFAULT_QUIET_END = 7;

/** Lever et coucher, en minutes depuis minuit (voir lib/agenda-engine.ts). */
export interface AwakeWindow {
  start: number;
  end: number;
}

/** Les heures de silence affichées quand la personne n'a rien réglé. */
export function defaultQuietHours(awake?: AwakeWindow | null): { start: number; end: number } {
  if (!awake) return { start: DEFAULT_QUIET_START, end: DEFAULT_QUIET_END };
  return { start: Math.floor((awake.end % 1440) / 60), end: Math.floor((awake.start % 1440) / 60) };
}

export function isWithinQuietHours(
  startHour: number | null | undefined,
  endHour: number | null | undefined,
  now: Date = new Date(),
  { tz = DEFAULT_TZ, awake = null }: { tz?: string | null; awake?: AwakeWindow | null } = {}
): boolean {
  const byDefault = defaultQuietHours(awake);
  const start = startHour ?? byDefault.start;
  const end = endHour ?? byDefault.end;
  if (start === end) return false;

  const currentHour = Number(localParts(now, tz ?? DEFAULT_TZ).time.slice(0, 2));

  if (start < end) {
    return currentHour >= start && currentHour < end;
  }
  // Plage qui traverse minuit (ex. 22 → 7)
  return currentHour >= start || currentHour < end;
}
