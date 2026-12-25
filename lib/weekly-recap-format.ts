// La phrase du dimanche, envoyée par app/api/cron/weekly-progress-recap.
// Ce qui a été fait, rien d'autre : pas de « 3/7 jours », pas de 0, et jamais
// le poids, qui s'afficherait sur un téléphone verrouillé. Il est dans
// « Ma semaine », la page que la notification ouvre.

export interface WeeklyRecapStats {
  sessions: number;
  /** Jours distincts avec au moins un repas vraiment noté, sur les 7 derniers jours. */
  foodDays: number;
}

/** null : rien à raconter, on n'envoie rien. */
export function weeklyRecapLine({ sessions, foodDays }: WeeklyRecapStats): string | null {
  const parts: string[] = [];
  if (sessions > 0) parts.push(sessions === 1 ? "une séance faite" : `${sessions} séances faites`);
  if (foodDays > 0) parts.push(foodDays === 1 ? "un jour de repas noté" : `${foodDays} jours de repas notés`);
  if (parts.length === 0) return null;
  const line = parts.join(" et ");
  return `${line[0].toUpperCase()}${line.slice(1)} cette semaine.`;
}
