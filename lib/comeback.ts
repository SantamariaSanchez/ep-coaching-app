import { COMEBACK_RULES } from "@/lib/coaching-knowledge";

// Retour après une pause : la séance proposait « même charge, 1 répétition de
// plus » à quelqu'un qui n'avait pas fait l'exercice depuis un mois. On repart
// plus léger, à mi-chemin la fois d'après, puis comme avant : sans ça, il
// fallait des semaines de petits paliers pour retrouver sa charge.
// Module pur, testé dans lib/__tests__/comeback.test.ts.

/** Une séance passée où l'exercice a été fait. */
export interface PastSession<S> {
  date: string;
  sets: S[];
}

export interface Comeback<S> {
  /** Part de la charge d'avant la pause à prendre aujourd'hui. */
  pct: number;
  /** Première séance du retour : jours sans l'exercice. Null pour les suivantes. */
  daysAway: number | null;
  /** Séries d'avant la pause. */
  before: S[];
}

/** Jours entre 2 dates « 2026-12-25 ». */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to.slice(0, 10)}T12:00:00Z`) - Date.parse(`${from.slice(0, 10)}T12:00:00Z`)) / 86_400_000);
}

/** Part de la charge à garder selon la durée de la pause (90, 80), ou null : pas une pause. */
export function keepPct(daysAway: number): number | null {
  return COMEBACK_RULES.steps.find((s) => daysAway >= s.afterDays)?.keepPct ?? null;
}

/** Où en est le retour sur un exercice. `sessions` : de la plus récente à la plus ancienne. */
export function comebackFor<S>(sessions: PastSession<S>[], today: string, exerciseName = ""): Comeback<S> | null {
  // Machine assistée : le poids aide, en enlever rendrait l'exercice plus dur.
  if (/assist/i.test(exerciseName)) return null;
  const back = COMEBACK_RULES.sessionsBack;
  for (let i = 0; i < Math.min(back, sessions.length); i++) {
    const away = daysBetween(sessions[i].date, i === 0 ? today : sessions[i - 1].date);
    const keep = keepPct(away);
    if (keep == null) continue;
    return { pct: keep + ((100 - keep) * i) / (back - 1), daysAway: i === 0 ? away : null, before: sessions[i].sets };
  }
  return null;
}

/** Charge de retour, arrondie vers le bas à un poids qui existe en salle. */
export function comebackLoad(weight: number, pct: number): number {
  const step = weight < 10 ? 0.5 : weight < 20 ? 1 : 2.5;
  if (pct >= 100) return weight;
  const target = Math.floor((weight * pct) / 100 / step + 1e-9) * step;
  return target > 0 ? target : weight;
}

/** « 5 semaines », « 3 mois » : ce qu'on lui dit, sans date. */
export function breakLength(daysAway: number): { count: number; unit: "semaines" | "mois" } {
  return daysAway >= 84 ? { count: Math.max(3, Math.floor(daysAway / 30)), unit: "mois" } : { count: Math.floor(daysAway / 7), unit: "semaines" };
}
