import { dayMonth } from "@/lib/away";

// La phrase sous le nom d'un client dans la liste du coach : une seule
// information, la plus utile maintenant. Une liste où chaque ligne porte
// trois badges de couleur ne dit plus par qui commencer.

export const SILENT_THRESHOLD_DAYS = 5;

export interface ClientLineInput {
  status?: string | null;
  weekNum?: number | null;
  /** Suggestions en attente (lib/coaching-phase.ts). */
  alerts?: number;
  /** Jours depuis la dernière activité, null = rien vu sur la fenêtre regardée. */
  daysSinceActivity?: number | null;
  intakeIncomplete?: boolean;
  phaseLabel?: string | null;
  /** Elle a dit « Je pars » : date de retour (lib/away.ts). */
  awayUntil?: string | null;
}

export interface ClientLine {
  text: string;
  /** Demande un geste du coach. */
  urgent: boolean;
}

export function clientLine(c: ClientLineInput): ClientLine {
  if (c.status === "paused") return { text: "En pause", urgent: false };
  if (c.status === "ended") return { text: "Suivi terminé", urgent: false };
  if (c.awayUntil) return { text: `Pas là, retour le ${dayMonth(c.awayUntil)}`, urgent: false };
  const alerts = c.alerts ?? 0;
  if (alerts > 0) return { text: alerts > 1 ? `${alerts} points à regarder` : "Un point à regarder", urgent: true };
  // Première semaine : ne rien voir est normal, la fiche passe avant.
  const fresh = c.weekNum != null && c.weekNum <= 1;
  const silent = !fresh && (c.daysSinceActivity == null || c.daysSinceActivity >= SILENT_THRESHOLD_DAYS);
  // Une fiche jamais finie explique souvent le silence, et la relance porte dessus.
  if (c.intakeIncomplete) return { text: "Fiche à finir", urgent: silent };
  if (silent) return { text: c.daysSinceActivity == null ? "Rien noté depuis un mois" : `Rien noté depuis ${c.daysSinceActivity} jours`, urgent: true };
  const parts = [c.weekNum != null && c.weekNum > 0 ? `Semaine ${c.weekNum}` : null, c.phaseLabel ?? null].filter(Boolean);
  return { text: parts.join(" · ") || "Suivi en cours", urgent: false };
}
