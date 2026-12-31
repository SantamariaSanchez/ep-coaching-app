// Quels repas rappeler maintenant (25/12). Avant, le rappel partait à une heure
// fixe (8:00, 12:30...), même quand le petit-déjeuner est à 5:00 dans l'agenda,
// et une 2e fois quand le bloc sonne déjà. L'agenda décide :
//  - une cloche allumée sur un repas : la personne a choisi lesquels, l'agenda
//    prévient déjà, on n'ajoute rien ;
//  - des repas sans aucune cloche : on rappelle à l'heure de l'agenda ;
//  - aucun repas dans l'agenda : les heures habituelles.
// Un suivi léger ne reçoit pas 5 rappels par jour (voir lib/tracking-profile.ts).
// Fichier pur, testé dans lib/__tests__/meal-reminders.test.ts.

import { blockKind, DEFAULT_WINDOW, type DayWindow } from "@/lib/agenda-engine";
import { mealTimesForDate, usualTimes } from "@/lib/meal-times";
import { timeToMinutes } from "@/lib/meal-slots";
import type { TrackingLevel } from "@/lib/tracking-profile";

export interface ReminderBlock {
  day_of_week: number;
  specific_date?: string | null;
  skipped_dates?: string[] | null;
  start_time: string;
  label: string;
  icon: string | null;
  link_ref?: string | null;
  notify?: boolean | null;
}

const PER_LEVEL: Record<TrackingLevel, string[] | null> = { simple: [], standard: ["lunch", "dinner"], avance: null };

/** Le passage tourne toutes les 15 min : chaque heure tombe dans un seul passage, à 7 min près. */
const isNow = (minutes: number, time: string) => {
  const late = minutes - timeToMinutes(time);
  return late >= -7 && late < 8;
};

export function mealsToRemind(input: {
  planned: string[];
  blocks: ReminderBlock[];
  date: string;
  minutes: number;
  level: TrackingLevel;
  /** Sa journée : personne n'est réveillé pour un petit-déjeuner à 8 h quand il dort jusqu'à 16 h. */
  window?: DayWindow;
}): string[] {
  const meals = input.blocks.filter((b) => blockKind(b) === "repas");
  if (meals.some((b) => b.notify)) return [];
  const times = meals.length ? mealTimesForDate(meals, input.date) : usualTimes(input.window ?? DEFAULT_WINDOW);
  const allowed = PER_LEVEL[input.level];
  return [...new Set(input.planned)].filter(
    (slot) => (!allowed || allowed.includes(slot)) && !!times[slot] && isNow(input.minutes, times[slot])
  );
}
