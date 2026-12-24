// L'heure des repas choisie dans l'espace diète, posée dans l'agenda (24/12).
// Calcul pur : ce qu'on déplace, ce qu'on ajoute, ce qu'on retire. Un bloc où
// la personne a écrit une note ou des tâches n'est jamais retiré, et un repas
// déplacé un seul jour garde son heure ce jour-là.

import { KIND_STYLE, MEAL_SLOT_NAMES, blockKind, isMealSlot, mealSlotOf } from "@/lib/agenda-engine";
import { timeToMinutes } from "@/lib/meal-slots";

export interface MealTime { day: number; slot: string; time: string }
export interface MealAgendaBlock {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  label: string;
  icon: string | null;
  notes?: string | null;
  tasks?: string[] | null;
  notify?: boolean;
  link_ref?: string | null;
  specific_date?: string | null;
}
export interface MealAgendaPlan {
  move: { id: string; day: number; start: string; end: string }[];
  add: { day: number; start: string; end: string; label: string; icon: string; color: string; link_ref: string; notify: boolean }[];
  remove: string[];
}

export const isTime = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const hhmm = (m: number) => { const c = Math.max(0, Math.min(23 * 60 + 59, m)); return `${String(Math.floor(c / 60)).padStart(2, "0")}:${String(c % 60).padStart(2, "0")}`; };
const SHORT = new Set(["morning", "afternoon", "preworkout", "intraworkout"]);

/** Une demande lisible : bons jours, bons créneaux, bonnes heures, une seule par repas. */
export function cleanMealTimes(input: unknown): MealTime[] {
  const out = new Map<string, MealTime>();
  for (const m of Array.isArray(input) ? input.slice(0, 70) : []) {
    const { day, slot, time } = (m ?? {}) as Partial<MealTime>;
    if (!Number.isInteger(day) || day! < 1 || day! > 7 || !isMealSlot(slot) || !isTime(time)) continue;
    out.set(`${day}:${slot}`, { day: day!, slot, time });
  }
  return [...out.values()];
}

export function planMealBlocks(blocks: MealAgendaBlock[], wanted: MealTime[]): MealAgendaPlan {
  const meals = blocks.filter((b) => !b.specific_date && blockKind(b) === "repas");
  const notify = meals.some((b) => b.notify);
  const used = new Set<string>();
  const plan: MealAgendaPlan = { move: [], add: [], remove: [] };
  for (const w of wanted) {
    const start = timeToMinutes(w.time);
    const here = meals.find((b) => b.day_of_week === w.day && !used.has(b.id) && mealSlotOf(b) === w.slot);
    if (here) {
      used.add(here.id);
      if (here.start_time.slice(0, 5) === w.time) continue;
      const length = Math.max(10, timeToMinutes(here.end_time) - timeToMinutes(here.start_time));
      plan.move.push({ id: here.id, day: w.day, start: w.time, end: hhmm(start + length) });
    } else {
      plan.add.push({ day: w.day, start: w.time, end: hhmm(start + (SHORT.has(w.slot) ? 15 : 30)), label: MEAL_SLOT_NAMES[w.slot], ...KIND_STYLE.repas, link_ref: w.slot, notify });
    }
  }
  const days = new Set(wanted.map((w) => w.day));
  plan.remove = meals.filter((b) => days.has(b.day_of_week) && !used.has(b.id) && isMealSlot(b.link_ref) && !b.notes?.trim() && !(b.tasks ?? []).length).map((b) => b.id);
  return plan;
}

/** L'heure de chaque repas aujourd'hui dans l'agenda (la plus fréquente sur la semaine). */
export function usualMealTimes(blocks: MealAgendaBlock[]): Record<string, string> {
  const seen: Record<string, Record<string, number>> = {};
  for (const b of blocks) {
    if (b.specific_date || blockKind(b) !== "repas") continue;
    const t = b.start_time.slice(0, 5), s = mealSlotOf(b);
    (seen[s] ??= {})[t] = (seen[s][t] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(seen).map(([s, times]) => [s, Object.entries(times).sort((a, c) => c[1] - a[1] || a[0].localeCompare(c[0]))[0][0]]));
}
