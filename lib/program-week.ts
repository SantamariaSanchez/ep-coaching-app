// Semaine d'entraînement « en un coup d'œil » pour la page Mon programme
// (retour direct du fondateur 2026-10-20 : « je suis censé voir ma prog et
// que ce soit mieux fait : qu'on voie bien le jour, l'heure, les
// accessoires, quelle salle et quels exos »). Calculs purs, partagés par le
// serveur (utils/program-week.ts) et l'affichage (ProgramWeekView).

import { restSecondsFor } from "@/lib/coaching-knowledge";
import type { ProgramDay, Exercise } from "@/utils/programs";
import type { ScheduleBlock } from "@/utils/agenda";

export const WEEKDAY_SHORT = ["", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
export const WEEKDAY_LONG = ["", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

// Même repère que le constructeur de programme (ClientContextPanel.SPORT_BLOCK) :
// un créneau d'agenda qui ressemble à de l'entraînement.
const SPORT_BLOCK = /(s[ée]ance|muscu|sport|training|entra[iî]n|salle|gym|push|pull|legs|full|haut|bas|upper|lower)/i;

function norm(v: string): string {
  return v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

/** Lundi (YYYY-MM-DD) de la semaine de `todayIso`. */
export function weekStartOf(todayIso: string): string {
  const dow = new Date(`${todayIso}T12:00:00Z`).getUTCDay();
  const sinceMonday = dow === 0 ? 6 : dow - 1;
  const [y, m, d] = todayIso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - sinceMonday)).toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Jour ISO (1 = lundi ... 7 = dimanche) d'une date YYYY-MM-DD. */
export function isoWeekday(iso: string): number {
  const dow = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return dow === 0 ? 7 : dow;
}

const sessionKey = (v: string) => v.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/^seance\s*:?\s*/, "").trim();
type PlacedDay = Pick<ProgramDay, "id" | "day_label" | "weekday" | "position">;

/**
 * Les séances du programme déjà faites cette semaine, avec leur date. Une même séance peut
 * revenir plusieurs jours : une séance faite coche d'abord son propre jour,
 * sinon le premier jour qui porte ce nom.
 */
export function doneDates(days: PlacedDay[], done: { day_label: string; session_date: string }[]): Map<string, string> {
  const ids = new Map<string, string>();
  const order = [...days].sort((a, b) => (a.weekday ?? 9) - (b.weekday ?? 9) || a.position - b.position);
  const left = done.filter((s) => {
    const own = order.find((d) => !ids.has(d.id) && d.weekday === isoWeekday(s.session_date) && sessionKey(d.day_label) === sessionKey(s.day_label));
    if (own) ids.set(own.id, s.session_date);
    return !own;
  });
  for (const s of left) {
    const first = order.find((d) => !ids.has(d.id) && sessionKey(d.day_label) === sessionKey(s.day_label));
    if (first) ids.set(first.id, s.session_date);
  }
  return ids;
}

/**
 * La séance à proposer un jour d'entraînement. Prévue aujourd'hui mais déjà
 * faite plus tôt dans la semaine ? On propose celle qui reste : d'abord celle
 * qu'elle a sautée, sinon la suivante. null : aucune séance placée ce jour-là.
 */
export function sessionOfDay<D extends PlacedDay>(days: D[], done: { day_label: string; session_date: string }[], today: string): D | null {
  const dow = isoWeekday(today);
  const doneToday = done.filter((s) => s.session_date === today).map((s) => sessionKey(s.day_label));
  const made = days.filter((d) => doneToday.includes(sessionKey(d.day_label)));
  if (made.length) return made.find((d) => d.weekday === dow) ?? made[0];
  const planned = days.find((d) => d.weekday === dow) ?? null;
  const ids = doneDates(days, done);
  if (!planned || !ids.has(planned.id)) return planned;
  const left = days.filter((d) => d.weekday && !ids.has(d.id)).sort((a, b) => a.weekday! - b.weekday!);
  return left[0] ?? planned;
}

/** Le jour d'une séance cette semaine. Avant la création du programme, elle n'existait pas : c'est la semaine d'après. */
export function plannedDate(weekday: number, today: string, since?: string | null): string {
  const date = addDaysIso(weekStartOf(today), weekday - 1);
  return since && date < since.slice(0, 10) ? addDaysIso(date, 7) : date;
}

/**
 * Jour sans séance prévue : celle de cette semaine qui n'est pas encore faite.
 * Proposée seulement si elle ne colle pas deux séances de suite (rien hier,
 * rien aujourd'hui, rien de prévu demain).
 */
export function catchUpSession<D extends PlacedDay>(days: D[], done: { day_label: string; session_date: string }[], today: string, since?: string | null): D | null {
  const dow = isoWeekday(today);
  const near = [today, addDaysIso(today, -1)];
  if (done.some((s) => near.includes(s.session_date)) || days.some((d) => d.weekday === dow || d.weekday === (dow % 7) + 1)) return null;
  const ids = doneDates(days, done);
  return days.filter((d) => d.weekday && !ids.has(d.id) && plannedDate(d.weekday, today, since) < today).sort((a, b) => a.weekday! - b.weekday!)[0] ?? null;
}

/**
 * Les jours du premier programme : la première séance tombe le jour où elle
 * s'inscrit (ou le premier de ses jours possibles), les autres suivent, bien
 * espacées. Le week-end seulement s'il le faut.
 */
export function firstWeekdays(n: number, start: number, own: number[] = []): number[] {
  const pool = own.length >= n ? [...new Set(own)] : [1, 2, 3, 4, 5, 6, 7];
  const from = (d: number) => (d - start + 7) % 7;
  const first = [...pool].sort((a, b) => from(a) - from(b))[0];
  const rest = pool.filter((d) => d !== first).sort((a, b) => from(a) - from(b));
  let best: number[] = [first, ...rest].slice(0, n);
  let score = -1;
  const walk = (i: number, acc: number[]) => {
    if (acc.length === n) {
      const gap = Math.min(...acc.map((d, k) => (k + 1 < n ? from(acc[k + 1]) - from(d) : from(acc[0]) + 7 - from(d))));
      const value = gap * 100 - acc.filter((d) => d === 6).length - acc.filter((d) => d === 7).length * 3;
      if (value > score) [best, score] = [acc, value];
      return;
    }
    for (let k = i; k < rest.length; k++) walk(k + 1, [...acc, rest[k]]);
  };
  walk(0, [first]);
  return best;
}

export interface DaySlot {
  start: string; // "HH:MM"
  end: string | null;
  /** Créneau tiré de l'agenda (bloc séance) plutôt que d'une simple étiquette. */
  label: string;
}

/**
 * Créneau d'agenda d'une séance du programme : un bloc de ce jour-là (ponctuel
 * cette semaine en priorité, sinon récurrent) dont le libellé reprend le nom
 * de la séance, sinon le premier bloc « entraînement » du jour.
 */
export function slotForDay(
  day: Pick<ProgramDay, "day_label" | "weekday">,
  blocks: ScheduleBlock[],
  weekStart: string
): DaySlot | null {
  if (!day.weekday) return null;
  const date = addDaysIso(weekStart, day.weekday - 1);
  const best = pickSessionBlock(blocks, day.day_label, date, day.weekday, false);
  if (!best) return null;
  return { start: best.start_time.slice(0, 5), end: best.end_time ? best.end_time.slice(0, 5) : null, label: best.label };
}

/**
 * Bloc d'agenda d'une séance à une date donnée (ponctuel avant récurrent,
 * puis le plus tôt). `strict` : seulement un bloc dont le libellé reprend le
 * nom de la séance (utilisé pour déplacer le bon bloc), sans repli sur « un
 * bloc d'entraînement du jour ».
 */
export function pickSessionBlock(
  blocks: ScheduleBlock[],
  dayLabel: string,
  date: string,
  dow: number,
  strict: boolean
): ScheduleBlock | null {
  const candidates = blocks.filter((b) =>
    b.specific_date ? b.specific_date === date : b.day_of_week === dow && !(b.skipped_dates ?? []).includes(date)
  );
  if (candidates.length === 0) return null;
  const label = norm(dayLabel);
  const byName = candidates.filter((b) => {
    const bl = norm(b.label);
    // Un libellé d'une seule lettre (« A », « B ») ne « contient » rien d'utile :
    // sans ce garde, un bloc nommé « A » s'accrochait à n'importe quelle séance.
    return label.length > 1 && (bl.includes(label) || (bl.length > 1 && label.includes(bl)));
  });
  const sport = strict ? [] : candidates.filter((b) => SPORT_BLOCK.test(b.label));
  const pool = byName.length ? byName : sport;
  if (pool.length === 0) return null;
  return [...pool].sort(
    (a, b) => Number(!!b.specific_date) - Number(!!a.specific_date) || a.start_time.localeCompare(b.start_time)
  )[0];
}

/** Heure lisible « 18h » / « 18h30 ». */
export function shortHour(hhmm: string): string {
  const [h, m] = hhmm.split(":");
  return `${parseInt(h, 10)}h${m && m !== "00" ? m : ""}`;
}

/**
 * Durée estimée d'une séance, en minutes arrondies à 5 : ~50 s d'effort par
 * série, le repos programmé (court entre deux exercices d'un même superset,
 * aucun après la toute dernière série) et ~2 min d'installation par
 * exercice (réglage de la machine, charges). Échauffement non compris.
 */
export function estimateMinutes(exercises: Exercise[]): number | null {
  if (exercises.length === 0) return null;
  return minutesOf(exercises.map((ex, i) => ({
    sets: ex.sets ?? 3,
    rest: ex.rest_seconds ?? restSecondsFor("compound"),
    chained: !!ex.superset_group && exercises[i + 1]?.superset_group === ex.superset_group,
  })));
}

/** Le même calcul partout : accueil, programme, agenda et éditeur affichent la même durée. */
export function minutesOf(list: { sets: number; rest: number; chained?: boolean; work?: number }[]): number {
  let seconds = 0;
  list.forEach(({ sets, rest, chained, work = 50 }, i) => {
    seconds += 120 + sets * work + Math.max(0, sets - (i === list.length - 1 ? 1 : 0)) * (chained ? 15 : rest);
  });
  return Math.max(5, Math.round(seconds / 60 / 5) * 5);
}

/** Matériel de la séance (exercise_library.equipment), dédoublonné, sans « Autre ». */
export function equipmentForDay(exercises: Exercise[], equipmentByName: Record<string, string | null>): string[] {
  const seen = new Map<string, string>();
  for (const ex of exercises) {
    const eq = equipmentByName[norm(ex.name)];
    if (!eq || norm(eq) === "autre") continue;
    const key = norm(eq);
    if (!seen.has(key)) seen.set(key, eq);
  }
  return [...seen.values()];
}

export function equipmentKey(name: string): string {
  return norm(name);
}

// ── Dernière performance et tendance par exercice ────────────────────────────
// Retour du fondateur (2026-10-20, « ça doit être clairement meilleur ») : sur
// chaque exercice, ce qui a été fait la dernière fois (poids × reps) et
// l'objectif du jour, comme la séance guidée (lib/set-targets). Calcul pur à
// partir des séries enregistrées (session_sets des séances terminées).

export interface LoggedSet {
  exercise_name: string;
  session_id: string;
  session_date: string;
  set_number: number;
  weight_kg: number | null;
  reps_actual: number | null;
  rir_actual: number | null;
  created_at: string;
}

export interface PerfSet {
  w: number | null;
  r: number | null;
  rir: number | null;
}

/** Évolution de la meilleure série entre la plus ancienne séance de la fenêtre et la dernière. */
export interface PerfTrend {
  kind: "kg" | "reps" | "flat";
  /** kg ou reps gagnés (négatif = en baisse). */
  delta: number;
  weeks: number;
}

export interface ExerciseHistory {
  lastDate: string;
  lastSets: PerfSet[];
  trend: PerfTrend | null;
}

/** Fenêtre de la tendance : un mésocycle classique. */
export const TREND_WINDOW_DAYS = 42;

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
}

function topSet(sets: PerfSet[]): PerfSet | null {
  let best: PerfSet | null = null;
  for (const s of sets) {
    if (s.w == null && s.r == null) continue;
    if (!best || (s.w ?? 0) > (best.w ?? 0) || ((s.w ?? 0) === (best.w ?? 0) && (s.r ?? 0) > (best.r ?? 0))) best = s;
  }
  return best;
}

/** Historique par exercice (clé = equipmentKey du nom). Séries vides ignorées. */
export function buildExerciseHistory(rows: LoggedSet[], today: string): Record<string, ExerciseHistory> {
  type Sess = { date: string; at: string; sets: Map<number, { at: string; set: PerfSet }> };
  const byExercise = new Map<string, Map<string, Sess>>();
  for (const row of rows) {
    if (row.weight_kg == null && row.reps_actual == null) continue;
    const key = norm(row.exercise_name);
    const sessions = byExercise.get(key) ?? new Map<string, Sess>();
    byExercise.set(key, sessions);
    const sess = sessions.get(row.session_id) ?? { date: row.session_date, at: row.created_at, sets: new Map() };
    sessions.set(row.session_id, sess);
    if (row.created_at > sess.at) sess.at = row.created_at;
    const prev = sess.sets.get(row.set_number);
    // Doublon d'enregistrement d'une même série : la version la plus récente gagne.
    if (!prev || row.created_at > prev.at) {
      sess.sets.set(row.set_number, { at: row.created_at, set: { w: row.weight_kg, r: row.reps_actual, rir: row.rir_actual } });
    }
  }

  const out: Record<string, ExerciseHistory> = {};
  for (const [key, sessions] of byExercise) {
    const list = [...sessions.values()]
      .map((s) => ({ date: s.date, at: s.at, sets: [...s.sets.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v.set) }))
      .filter((s) => s.sets.length > 0)
      .sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
    if (list.length === 0) continue;
    const last = list[0];
    const inWindow = list.filter((s) => daysBetween(s.date, today) <= TREND_WINDOW_DAYS);
    const oldest = inWindow[inWindow.length - 1];
    let trend: PerfTrend | null = null;
    if (oldest && oldest !== last && daysBetween(oldest.date, last.date) >= 7) {
      const a = topSet(oldest.sets);
      const b = topSet(last.sets);
      if (a && b) {
        const weeks = Math.max(1, Math.round(daysBetween(oldest.date, last.date) / 7));
        const dw = Math.round(((b.w ?? 0) - (a.w ?? 0)) * 10) / 10;
        const dr = (b.r ?? 0) - (a.r ?? 0);
        trend = dw !== 0 ? { kind: "kg", delta: dw, weeks } : dr !== 0 ? { kind: "reps", delta: dr, weeks } : { kind: "flat", delta: 0, weeks };
      }
    }
    out[key] = { lastDate: last.date, lastSets: last.sets, trend };
  }
  return out;
}

/** Séries prévues par groupe musculaire sur la semaine (exercices directs). */
export function plannedSetsByMuscle(days: ProgramDay[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of days) {
    for (const ex of d.exercises) {
      if (!ex.muscle_group || ex.is_direct === false) continue;
      out[ex.muscle_group] = (out[ex.muscle_group] ?? 0) + (ex.sets ?? 0);
    }
  }
  return out;
}

/** Groupes musculaires d'une séance avec leurs séries, du plus travaillé au moins travaillé. */
export function musclesForDay(exercises: Exercise[]): { group: string; sets: number }[] {
  const map = new Map<string, number>();
  for (const ex of exercises) {
    if (!ex.muscle_group) continue;
    map.set(ex.muscle_group, (map.get(ex.muscle_group) ?? 0) + (ex.sets ?? 0));
  }
  return [...map.entries()].map(([group, sets]) => ({ group, sets })).sort((a, b) => b.sets - a.sets);
}
