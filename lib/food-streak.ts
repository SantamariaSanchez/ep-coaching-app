import { addDaysToDate, isoDowOf } from "@/lib/weekly-review-helpers";

// La flamme (24/12/2026) : un jour où elle note ce qu'elle mange, la flamme
// grandit. Sept jours, un badge. Fichier pur, testé dans
// lib/__tests__/food-streak.test.ts.
//
// Un jour oublié ne remet pas à zéro quelqu'un de régulier : cinq jours notés
// donnent un joker, qui sauve UN jour. On ne perd donc pas trois semaines pour
// un dimanche en famille. Jamais de message quand la flamme s'éteint.

export const JOKER_AFTER = 5;

export interface FlameBadge { days: number; name: string; pic: "pousse" | "bronze" | "argent" | "or" | "diamant" | "couronne" }
export const FLAME_BADGES: FlameBadge[] = [
  { days: 3, name: "Lancée", pic: "pousse" },
  { days: 7, name: "Une semaine", pic: "bronze" },
  { days: 14, name: "Deux semaines", pic: "argent" },
  { days: 30, name: "Un mois", pic: "or" },
  { days: 60, name: "Deux mois", pic: "diamant" },
  { days: 100, name: "Cent jours", pic: "couronne" },
];

export type FlameDay = { date: string; state: "fait" | "joker" | "vide" | "avenir" };

export interface FoodFlame {
  /** Jours notés dans la série en cours. */
  current: number;
  /** Plus longue série connue : un badge gagné reste gagné. */
  best: number;
  today: boolean;
  joker: boolean;
  /** Du lundi au dimanche de cette semaine. */
  week: FlameDay[];
}

export function foodFlame(days: Iterable<string>, today: string): FoodFlame {
  const done = new Set([...days].filter((d) => d <= today));
  const jokers = new Set<string>();
  let run = 0, best = 0, since = 0;
  const first = [...done].sort()[0];
  for (let d = first; d && d <= today; d = addDaysToDate(d, 1)) {
    if (done.has(d)) { run++; since++; best = Math.max(best, run); }
    else if (d === today) break; // la journée n'est pas finie
    else if (run > 0 && since >= JOKER_AFTER) { jokers.add(d); since = 0; }
    else { run = 0; since = 0; }
  }
  const monday = addDaysToDate(today, 1 - isoDowOf(today));
  const week = Array.from({ length: 7 }, (_, i): FlameDay => {
    const date = addDaysToDate(monday, i);
    return { date, state: done.has(date) ? "fait" : jokers.has(date) ? "joker" : date >= today ? "avenir" : "vide" };
  });
  return { current: run, best, today: done.has(today), joker: run > 0 && since >= JOKER_AFTER, week };
}

export const earnedBadges = (best: number): FlameBadge[] => FLAME_BADGES.filter((b) => best >= b.days);
export const nextBadge = (current: number): FlameBadge | null => FLAME_BADGES.find((b) => current < b.days) ?? null;
