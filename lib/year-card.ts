import { frNumber } from "./fr-number";
import { MAX_TRUE_RISE } from "./trial-recap";

// « Mon année » : la carte qu'elle poste en story. Que ce qu'elle a fait, avec
// les chiffres déjà notés dans son carnet. Jamais son poids, jamais un 0, jamais
// de classement avec les autres.

export interface YearSession {
  session_date: string;
  sets: { exercise_name: string; weight_kg: number | null; reps_actual: number | null }[];
}

export interface YearCard {
  year: number;
  sessions: number;
  kilos: number;
  /** La charge qui a le plus monté, de la première séance à la dernière. */
  lift: { name: string; from: number; to: number } | null;
  /** L'exercice qu'elle a retrouvé à le plus de séances. */
  favorite: { name: string; times: number } | null;
}

/** En dessous, il n'y a pas encore d'année à raconter : on ne montre rien. */
export const YEAR_CARD_MIN_SESSIONS = 3;

/** Du 15 décembre au 15 janvier, l'année à raconter. Le reste du temps : null. */
export function yearToShow(today: string): number | null {
  const year = Number(today.slice(0, 4));
  const day = today.slice(5, 10);
  if (day >= "12-15") return year;
  if (day <= "01-15") return year - 1;
  return null;
}

export function yearCard(year: number, all: YearSession[]): YearCard | null {
  const sessions = all.filter((s) => s.session_date.startsWith(`${year}-`));
  if (sessions.length < YEAR_CARD_MIN_SESSIONS) return null;

  let kilos = 0;
  const times = new Map<string, { name: string; times: number; first: number; last: number }>();
  for (const s of sessions.sort((a, b) => a.session_date.localeCompare(b.session_date))) {
    const best = new Map<string, { name: string; weight: number }>();
    for (const set of s.sets) {
      const w = Number(set.weight_kg);
      const r = Number(set.reps_actual);
      if (w > 0 && r > 0) kilos += w * r;
      // Une série prévue mais pas faite ne compte pas.
      const key = set.exercise_name.trim().toLowerCase();
      if (!key || !(r > 0)) continue;
      const seen = best.get(key);
      best.set(key, { name: seen?.name ?? set.exercise_name.trim(), weight: Math.max(seen?.weight ?? 0, w || 0) });
    }
    for (const [key, { name, weight }] of best) {
      const f = times.get(key) ?? { name, times: 0, first: weight, last: weight };
      times.set(key, { ...f, times: f.times + 1, last: weight });
    }
  }
  // Où elle en était, où elle en est à la dernière séance : un record battu une
  // fois sur une autre machine ne raconte pas son année. 3 séances au moins.
  const lifts = [...times.values()].filter((x) => x.times >= 3 && x.first > 0 && x.last > x.first && x.last <= x.first * MAX_TRUE_RISE);
  const up = lifts.sort((x, y) => y.last / y.first - x.last / x.first)[0];
  const top = [...times.values()].sort((x, y) => y.times - x.times)[0];
  return {
    year,
    sessions: sessions.length,
    kilos: Math.floor(kilos),
    lift: up ? { name: up.name, from: up.first, to: up.last } : null,
    favorite: top && top.times > 1 ? { name: top.name, times: top.times } : null,
  };
}

/** Le gros chiffre, puis le mot en dessous. `t` traduit, `{…}` est rempli après. */
export function yearCardFacts(card: YearCard, t: (s: string) => string = (s) => s): { big: string; small: string }[] {
  const facts = [{ big: frNumber(card.sessions), small: t("séances notées") }];
  if (card.kilos >= 1000) {
    const tonnes = card.kilos / 1000;
    const shown = tonnes < 10 ? Math.floor(tonnes * 10) / 10 : Math.floor(tonnes);
    facts.push({ big: `${frNumber(shown)} ${t(shown >= 2 ? "tonnes" : "tonne")}`, small: t(shown >= 2 ? "soulevées" : "soulevée") });
  } else if (card.kilos > 0) {
    facts.push({ big: `${frNumber(card.kilos)} kg`, small: t("soulevés") });
  }
  if (card.lift) facts.push({ big: t("De {a} à {b} kg").replace("{a}", frNumber(card.lift.from)).replace("{b}", frNumber(card.lift.to)), small: t(card.lift.name) });
  if (card.favorite && card.favorite.name.toLowerCase() !== card.lift?.name.toLowerCase()) {
    facts.push({ big: t("{n} fois").replace("{n}", frNumber(card.favorite.times)), small: t(card.favorite.name) });
  }
  return facts;
}
