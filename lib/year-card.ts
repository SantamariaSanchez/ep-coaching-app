import { frNumber } from "./fr-number";
import { MAX_TRUE_RISE } from "./trial-recap";

// « Mon année » : la carte qu'elle poste en story. Que ce qu'elle a fait, avec
// les chiffres déjà notés dans son carnet. Jamais son poids, jamais un 0, jamais
// de classement avec les autres.

export interface YearSession {
  session_date: string;
  sets: { exercise_name: string; weight_kg: number | null; reps_actual: number | null }[];
}

/** Le même exercice, à sa première puis à sa dernière séance de l'année. */
export interface YearProgress {
  name: string;
  /** null : au poids du corps. */
  from: { weight: number | null; reps: number };
  to: { weight: number | null; reps: number };
}

export interface YearCard {
  year: number;
  sessions: number;
  /** Ce qu'elle fait maintenant et qu'elle ne faisait pas au début : 3 au plus. */
  progress: YearProgress[];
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

type Best = { weight: number | null; reps: number };

/** Plus lourd ou plus de répétitions, c'est la même progression (formule d'Epley). */
const strength = (b: Best) => (b.weight ?? 1) * (1 + b.reps / 30);

/**
 * De la première séance à la dernière : un record battu une fois ne raconte pas
 * son année. Plus lourd, ou 2 répétitions de plus à la même charge. Au-delà de
 * 3 fois plus lourd, c'est une autre machine.
 */
function isProgress(first: Best, last: Best): boolean {
  if ((first.weight === null) !== (last.weight === null)) return false;
  if (first.weight === last.weight) return last.reps - first.reps >= 2;
  return last.weight! > first.weight! && last.weight! <= first.weight! * MAX_TRUE_RISE && strength(last) > strength(first);
}

export function yearCard(year: number, all: YearSession[]): YearCard | null {
  const sessions = all.filter((s) => s.session_date.startsWith(`${year}-`));
  if (sessions.length < YEAR_CARD_MIN_SESSIONS) return null;

  const seen = new Map<string, { name: string; times: number; first: Best; last: Best }>();
  for (const s of sessions.sort((a, b) => a.session_date.localeCompare(b.session_date))) {
    const best = new Map<string, Best & { name: string }>();
    for (const set of s.sets) {
      const key = set.exercise_name.trim().toLowerCase();
      const reps = Number(set.reps_actual);
      // Une série prévue mais pas faite ne compte pas.
      if (!key || !(reps > 0)) continue;
      const weight = Number(set.weight_kg) > 0 ? Number(set.weight_kg) : null;
      const old = best.get(key);
      if (!old || strength({ weight, reps }) > strength(old)) best.set(key, { name: old?.name ?? set.exercise_name.trim(), weight, reps });
    }
    for (const [key, { name, ...last }] of best) {
      const f = seen.get(key);
      seen.set(key, f ? { ...f, times: f.times + 1, last } : { name, times: 1, first: last, last });
    }
  }
  const all3 = [...seen.values()].filter((x) => x.times >= 3 && isProgress(x.first, x.last));
  const top = [...seen.values()].sort((x, y) => y.times - x.times)[0];
  return {
    year,
    sessions: sessions.length,
    progress: all3
      .sort((x, y) => strength(y.last) / strength(y.first) - strength(x.last) / strength(x.first))
      .slice(0, 3)
      .map((x) => ({ name: x.name, from: x.first, to: x.last })),
    favorite: top && top.times > 1 ? { name: top.name, times: top.times } : null,
  };
}

/**
 * Le gros chiffre, puis le mot en dessous. Pas de total de kilos soulevés : ça
 * ne dit rien de ce qu'elle sait faire (Emmanuel, 26/12/2026).
 */
export function yearCardFacts(card: YearCard, t: (s: string) => string = (s) => s): { big: string; small: string }[] {
  const facts = [{ big: frNumber(card.sessions), small: t("séances notées") }];
  for (const { name, from, to } of card.progress) {
    if (from.weight && to.weight && to.weight > from.weight) {
      facts.push({
        big: `+ ${frNumber(to.weight - from.weight)} kg`,
        small: t("{ex}, de {a} à {b} kg").replace("{ex}", t(name)).replace("{a}", frNumber(from.weight)).replace("{b}", frNumber(to.weight)),
      });
    } else {
      facts.push({
        big: `+ ${frNumber(to.reps - from.reps)} ${t("répétitions")}`,
        small: to.weight ? t("{ex}, toujours à {b} kg").replace("{ex}", t(name)).replace("{b}", frNumber(to.weight)) : t(name),
      });
    }
  }
  if (!card.progress.length && card.favorite) facts.push({ big: t("{n} fois").replace("{n}", frNumber(card.favorite.times)), small: t(card.favorite.name) });
  return facts;
}
