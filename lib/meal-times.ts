import { isBlockOnDate } from "@/lib/agenda-day";
import { blockKind, defaultMealAbs, mealSlotOf, type DayWindow } from "@/lib/agenda-engine";
import { MEAL_SLOT_TIMES } from "@/lib/meal-slots";

// Heures des repas posées dans l'agenda pour une date (calcul pur, mêmes
// règles que getAgendaMealTimes) : lues côté serveur au rendu de la page
// nutrition, pour que le repas du moment affiche tout de suite le même
// « quand » que l'agenda, sans aller-retour depuis le navigateur. Sert aussi
// à l'aperçu « Voir comme mon client », qui doit montrer l'agenda du client
// et jamais celui du coach connecté.

type MealBlock = {
  day_of_week: number;
  specific_date?: string | null;
  skipped_dates?: string[] | null;
  start_time: string;
  label: string;
  icon: string | null;
  link_ref?: string | null;
};

export function mealTimesForDate(blocks: MealBlock[], date: string): Record<string, string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return {};
  const w = new Date(`${date}T12:00:00Z`).getUTCDay();
  const dow = w === 0 ? 7 : w;
  const out: Record<string, string> = {};
  const list = blocks.filter((b) => isBlockOnDate(b, date, dow)).sort((a, c) => a.start_time.localeCompare(c.start_time));
  for (const b of list) {
    if (blockKind(b) !== "repas") continue;
    const slot = mealSlotOf(b);
    if (!out[slot]) out[slot] = b.start_time.slice(0, 5);
  }
  return out;
}

/**
 * L'heure habituelle de chaque repas dans SA journée : quelqu'un qui travaille
 * de nuit et se lève à 16 h déjeune à 22 h 30, pas à 12 h 30. Les mêmes
 * heures que l'agenda (defaultMealAbs), pour la page repas, l'accueil et les
 * rappels.
 */
export function usualTimes(w: DayWindow): Record<string, string> {
  return Object.fromEntries(Object.keys(MEAL_SLOT_TIMES).map((slot) => {
    const m = defaultMealAbs(slot, w) % 1440;
    return [slot, `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`];
  }));
}
