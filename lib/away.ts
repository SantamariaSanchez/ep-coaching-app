import { addDaysToDateStr } from "@/lib/live-time";

// « Je pars » (25/12/2026) : vacances, déplacement, semaine chargée. La personne
// donne sa date de retour et l'appli se tait jusque-là. Ce qui vient d'un humain
// (message du coach, live réservé) et ce qui touche au compte passe toujours.
// La date vit dans profiles.notification_preferences (`away_until`), donc aucune
// colonne de plus. Fichier pur, testé dans lib/__tests__/away.test.ts.

export const AWAY_CHOICES = [
  { days: 3, label: "3 jours" },
  { days: 7, label: "Une semaine" },
  { days: 10, label: "10 jours" },
  { days: 14, label: "2 semaines" },
  { days: 21, label: "3 semaines" },
  { days: 30, label: "Un mois" },
] as const;

export const isAwayChoice = (days: number) => AWAY_CHOICES.some((c) => c.days === days);
export const returnDate = (today: string, days: number) => addDaysToDateStr(today, days);

/** « 1er janvier », « 2 janvier » : le premier du mois se dit 1er, Intl écrit « 1 ». */
export function dayMonth(date: string, intl = "fr-FR"): string {
  const s = new Intl.DateTimeFormat(intl, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
  return intl.startsWith("fr") ? s.replace(/^1 /, "1er ") : s;
}

/** Les rappels automatiques, ceux qui n'ont aucun sens pendant des vacances. */
export const SILENT_WHILE_AWAY: ReadonlySet<string> = new Set([
  "meal_reminder",
  "nutrition_reminder",
  "missed_session_reminder",
  "task_reminder",
  "checkin_reminder",
  "daily_bilan_reminder_morning",
  "daily_bilan_reminder_evening",
  "progress_reminder",
  "weekly_progress_recap",
  "weekly_sleep_recap",
  "reengagement",
  "quiet_client_relance",
  "stagnation_escalation",
]);

/** Blocs de l'agenda qui font partie du programme : un rendez-vous, lui, sonne toujours. */
export const PROGRAM_BLOCK_ICONS: ReadonlySet<string> = new Set(["salle", "repas", "pas", "bilan"]);

/** La date de retour si la personne est absente aujourd'hui, sinon null. Le jour du retour, tout reprend. */
export function awayUntil(prefs: unknown, today: string): string | null {
  const d = (prefs as { away_until?: unknown } | null | undefined)?.away_until;
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && d > today ? d : null;
}

export const staysSilent = (prefs: unknown, type: string, today: string) => SILENT_WHILE_AWAY.has(type) && awayUntil(prefs, today) != null;
