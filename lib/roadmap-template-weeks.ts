import { addDaysIso, diffDaysIso } from "@/lib/roadmap-weeks";

// Un modèle de parcours compte en semaines, un vrai parcours compte en jours.
// Le passage de l'un à l'autre est ici et nulle part ailleurs : une phase
// « 0 à 8 » finit la veille du jour où la phase « 8 à 16 » commence. Avant, les
// 2 tombaient le même jour, et le parcours donné à une cliente ne pouvait plus
// être enregistré (« Les phases 1 et 2 se chevauchent »).

export function phaseToDates(start: string, p: { start_week_offset: number; end_week_offset: number }) {
  const from = Math.max(0, p.start_week_offset);
  const to = Math.max(from + 1, p.end_week_offset);
  return { start_date: addDaysIso(start, from * 7), end_date: addDaysIso(start, to * 7 - 1) };
}

/** Le dernier jour de la semaine visée. */
export function weekToDate(start: string, week: number): string {
  return addDaysIso(start, Math.max(1, week) * 7 - 1);
}

/** La semaine où tombe une date : 1 pour les 7 premiers jours. */
export function dateToWeek(start: string, date: string): number {
  return Math.max(1, Math.floor(diffDaysIso(start, date) / 7) + 1);
}

export function datesToPhase(start: string, p: { start_date: string; end_date: string }) {
  return { start_week_offset: dateToWeek(start, p.start_date) - 1, end_week_offset: dateToWeek(start, p.end_date) };
}
