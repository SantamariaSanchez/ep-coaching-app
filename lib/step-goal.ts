import { HABIT_RULES } from "@/lib/coaching-knowledge";
import { addDaysToDateStr } from "@/lib/live-time";

/**
 * Objectif de pas de quelqu'un qui n'en a pas choisi : il part de ce qu'elle marche déjà,
 * et monte d'un palier à la fois. Donner le même chiffre à tout le monde décourage celle
 * qui en fait 3 000 et ne sert à rien à celle qui en fait 9 000.
 */
const WINDOW_DAYS = 14;
const MIN_DAYS = 4;
const LOWEST = 3000;

/** Moyenne des jours notés, sans aujourd'hui (la journée n'est pas finie). Un jour non noté n'est pas un jour à 0. */
export function averageSteps(logs: { log_date: string; steps_actual: number | null }[], today: string, days = WINDOW_DAYS, minDays = MIN_DAYS): number | null {
  const from = addDaysToDateStr(today, -days);
  const counted = logs.filter((l) => l.log_date >= from && l.log_date < today && (l.steps_actual ?? 0) > 0);
  if (counted.length < minDays) return null;
  return Math.round(counted.reduce((s, l) => s + (l.steps_actual ?? 0), 0) / counted.length);
}

/** `average` : ce qu'elle marche (mesuré, sinon ce qu'elle a déclaré à l'inscription). */
export function startingStepGoal(average: number | null): number {
  const { stepsTarget, stepsRampPer2Weeks, stepsKeepMax } = HABIT_RULES;
  if (average == null || average <= 0) return stepsTarget;
  if (average >= stepsTarget) return Math.min(stepsKeepMax, Math.floor(average / 1000) * 1000);
  return Math.min(stepsTarget, Math.max(LOWEST, Math.ceil((average + stepsRampPer2Weeks) / 500) * 500));
}
