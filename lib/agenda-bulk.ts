// Bouger, copier ou supprimer un ou plusieurs blocs d'agenda d'un coup
// (24/12/2026, « je peux pas sélectionner plusieurs éléments »). Calcul pur :
// ce que la base doit faire, ce que l'écran montre tout de suite, et comment
// revenir en arrière.
//
// « jour » : seule cette date change, la semaine type reste. Un bloc qui
// revient chaque semaine est masqué à cette date et une copie datée prend sa
// place. « toujours » : la semaine type change.

import { blockKind, mealSlotOf, snap, toCalendar, toMin, type Placed } from "@/lib/agenda-engine";
import type { ScheduleBlock } from "@/utils/agenda";
import type { BlockFormData } from "@/components/agenda/types";

export type Scope = "jour" | "toujours";
/** Blocs prévus par le programme ou la diète, montrés mais pas encore en base. */
export const AUTO = "auto:";

export interface AgendaOps {
  times: { id: string; day_of_week: number; start_time: string; end_time: string; specific_date: string | null }[];
  skip: { id: string; date: string; on: boolean }[];
  add: BlockFormData[];
  remove: string[];
  /** Tout le contenu d'un bloc : nom, heures, note, tâches, jour ou date. */
  edit: { id: string; data: BlockFormData }[];
  /** Un repas ou une séance prévus, retirés d'un jour : sans cette trace, l'agenda les remettait à leur heure d'origine. */
  hide: { key: string; on: boolean }[];
}

export const emptyOps = (): AgendaOps => ({ times: [], skip: [], add: [], remove: [], edit: [], hide: [] });
export const isEmptyOps = (o: AgendaOps) => !o.times.length && !o.skip.length && !o.add.length && !o.remove.length && !o.edit.length && !o.hide.length;

/** Ce que le programme ou la diète prévoient dans cette colonne pour ce bloc (« dinner », « seance|Push »), ou null. */
export type PlannedKey = (b: ScheduleBlock, col: number) => string | null;
const NONE: PlannedKey = () => null;
/** Trace d'un jour précis (« dinner@2026-12-24 ») ou de chaque semaine (« dinner:4 »). */
export const hideKey = (key: string, when: string | number): string => (typeof when === "string" ? `${key}@${when}` : `${key}:${when}`);

type P = Placed<ScheduleBlock>;
/** Date réelle d'un jour (1 à 7) pour une colonne de la semaine affichée. */
export type DateOf = (col: number, day: number) => string | null;

/** Un bloc ne traverse pas minuit : il reste du côté où il est le plus. */
export function clampSpan(s: number, e: number): { s: number; e: number } {
  let ns = Math.max(0, snap(s));
  let ne = Math.min(2880, snap(e));
  if (ne - ns < 5) ne = ns + 5;
  const midnight = Math.floor(ns / 1440) * 1440 + 1440;
  if (ns < midnight && ne > midnight) {
    if (midnight - ns >= ne - midnight) ne = midnight;
    else ns = midnight;
  }
  return { s: ns, e: ne };
}

export function dataOf(b: ScheduleBlock): BlockFormData {
  return {
    day_of_week: b.day_of_week, start_time: b.start_time.slice(0, 5), end_time: b.end_time.slice(0, 5), label: b.label, color: b.color,
    icon: b.icon, notes: b.notes, tasks: b.tasks ?? [], notify: b.notify, link_ref: b.link_ref ?? null, ...(b.specific_date ? { specific_date: b.specific_date } : {}),
  };
}

function put(b: ScheduleBlock, col: number, s: number, e: number, date: string | null): BlockFormData | null {
  const piece = toCalendar(col, s, e)[0];
  if (!piece) return null;
  const { specific_date: _old, ...rest } = dataOf(b);
  void _old;
  return { ...rest, day_of_week: piece.day_of_week, start_time: piece.start_time.slice(0, 5), end_time: piece.end_time.slice(0, 5), ...(date ? { specific_date: date } : {}) };
}

/** Nouvelles heures (et, si besoin, nouveau jour) de chaque bloc. */
export function planTimes(moves: { p: P; s: number; e: number; col?: number }[], scope: Scope, dateOf: DateOf, plannedKey: PlannedKey = NONE): AgendaOps {
  const ops = emptyOps();
  for (const { p, s, e, col = p.col } of moves) {
    const b = p.block;
    const span = clampSpan(s, e);
    if (span.s === p.s && span.e === p.e && col === p.col) continue;
    const piece = toCalendar(col, span.s, span.e)[0];
    if (!piece) continue;
    const date = dateOf(col, piece.day_of_week);
    // Le bloc quitte son jour : ce qui était prévu là ne doit pas revenir tout seul.
    const key = col === p.col ? null : plannedKey(b, p.col);
    const left = b.specific_date ?? (scope === "jour" ? dateOf(p.col, b.day_of_week) : null);
    if (key && (b.id.startsWith(AUTO) || b.specific_date || scope === "toujours")) ops.hide.push({ key: hideKey(key, left ?? p.col), on: true });
    if (b.id.startsWith(AUTO)) {
      const d = put(b, col, span.s, span.e, scope === "jour" ? date : null);
      if (d) ops.add.push(d);
    } else if (b.specific_date || scope === "toujours") {
      ops.times.push({ id: b.id, ...piece, specific_date: b.specific_date ? date ?? b.specific_date : null });
    } else {
      const from = dateOf(p.col, b.day_of_week);
      const d = put(b, col, span.s, span.e, date);
      if (!from || !date || !d) continue;
      ops.skip.push({ id: b.id, date: from, on: true });
      ops.add.push(d);
    }
  }
  return ops;
}

export function planDelete(list: P[], scope: Scope, dateOf: DateOf, plannedKey: PlannedKey = NONE): AgendaOps {
  const ops = emptyOps();
  for (const p of list) {
    const b = p.block;
    const auto = b.id.startsWith(AUTO);
    const date = dateOf(p.col, b.day_of_week);
    const key = plannedKey(b, p.col);
    const once = !!b.specific_date || (scope === "jour" && !!date);
    // Un bloc récurrent sauté ce jour-là dit déjà que c'est voulu.
    if (key && (auto || b.specific_date || !once)) ops.hide.push({ key: hideKey(key, once ? b.specific_date ?? date! : p.col), on: true });
    if (auto) continue;
    if (b.specific_date || !once) ops.remove.push(b.id);
    else ops.skip.push({ id: b.id, date: date!, on: true });
  }
  return ops;
}

// ── Répéter un bloc ────────────────────────────────────────────────────────
// « Mettre le bloc tous les jours, toutes les semaines, personnaliser, ou
// qu'une fois » (Emmanuel, 24/12/2026).

export type Repeat = { kind: "jour" } | { kind: "jours"; days: number[] } | { kind: "quinzaine" } | { kind: "mois" };

const isoDow = (date: string): number => new Date(`${date}T12:00:00Z`).getUTCDay() || 7;
const plusDays = (date: string, n: number): string => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Les dates suivantes, sur un an, sans la première. Un 31 saute les mois qui n'en ont pas. */
export function nextDates(from: string, kind: "quinzaine" | "mois"): string[] {
  if (kind === "quinzaine") return Array.from({ length: 25 }, (_, i) => plusDays(from, (i + 1) * 14));
  const [y, m, d] = from.split("-").map(Number);
  const out: string[] = [];
  for (let i = 1; i <= 12; i++) {
    const x = new Date(Date.UTC(y, m - 1 + i, d, 12));
    if (x.getUTCDate() === d) out.push(x.toISOString().slice(0, 10));
  }
  return out;
}

/** Même chose un autre jour : même repas, ou même nom et même icône. */
export function sameThing(a: ScheduleBlock, b: ScheduleBlock): boolean {
  const kind = blockKind(b);
  if (blockKind(a) !== kind) return false;
  return kind === "repas" ? mealSlotOf(a) === mealSlotOf(b) : a.label === b.label && a.icon === b.icon;
}

/** Le bloc de la semaine type qui correspond à `b` ce jour-là, le plus proche en heure. */
export function siblingOn(blocks: ScheduleBlock[], b: ScheduleBlock, day: number): ScheduleBlock | null {
  if (!b.specific_date && !b.id.startsWith(AUTO) && b.day_of_week === day) return b;
  const at = toMin(b.start_time);
  const near = blocks
    .filter((x) => !x.specific_date && x.day_of_week === day && x.id !== b.id && sameThing(x, b))
    .map((x) => ({ x, d: Math.abs(toMin(x.start_time) - at) }))
    .sort((u, v) => u.d - v.d)[0];
  // Deux « Marche » dans la journée : celle de 12 h n'est pas celle de 19 h.
  return near && (blockKind(b) === "repas" || near.d <= 90) ? near.x : null;
}

/** Les jours où ce bloc revient déjà chaque semaine. */
export function daysOf(blocks: ScheduleBlock[], b: ScheduleBlock): number[] {
  if (b.specific_date) return [];
  return [1, 2, 3, 4, 5, 6, 7].filter((d) => siblingOn(blocks, b, d));
}

type Undated = Omit<BlockFormData, "specific_date">;
const undated = (d: BlockFormData): Undated => {
  const { specific_date: _d, ...rest } = d;
  void _d;
  return rest;
};

/** Ce qui a vraiment changé : les autres jours gardent leur note et leurs tâches si on n'y a pas touché. */
function changedOf(b: ScheduleBlock, data: BlockFormData): Partial<BlockFormData> {
  const old = undated(dataOf(b)) as unknown as Record<string, unknown>;
  const next = undated(data) as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(next)) if (k !== "day_of_week" && JSON.stringify(next[k] ?? null) !== JSON.stringify(old[k] ?? null)) out[k] = next[k];
  return out as Partial<BlockFormData>;
}

/**
 * Enregistre un bloc (heures, contenu) pour ce jour, pour certains jours de la
 * semaine, une semaine sur 2 ou chaque mois.
 *   only : la répétition choisie remplace l'ancienne, les jours non choisis
 *          s'enlèvent (menu « Répéter »). Sinon ils restent comme ils sont.
 */
export function planEdit(blocks: ScheduleBlock[], p: P, data: BlockFormData, repeat: Repeat, dateOf: DateOf, plannedKey: PlannedKey = NONE, only = false): AgendaOps {
  const ops = emptyOps();
  const b = p.block;
  const auto = b.id.startsWith(AUTO);
  const here = b.specific_date ?? dateOf(p.col, b.day_of_week);
  const key = plannedKey(b, p.col);
  const base = undated(data);
  const on = (date: string): BlockFormData => ({ ...base, day_of_week: isoDow(date), specific_date: date });
  const dropWeekly = (x: ScheduleBlock) => {
    ops.remove.push(x.id);
    const k = plannedKey(x, x.day_of_week);
    if (k) ops.hide.push({ key: hideKey(k, x.day_of_week), on: true });
  };

  if (repeat.kind !== "jours") {
    const first = data.specific_date ?? here;
    if (!first) return ops;
    const rest = repeat.kind === "jour" ? [] : nextDates(first, repeat.kind);
    if (b.specific_date) ops.edit.push({ id: b.id, data: on(first) });
    else ops.add.push(on(first));
    ops.add.push(...rest.map(on));
    if (auto || b.specific_date) {
      if (key && here && first !== here) ops.hide.push({ key: hideKey(key, here), on: true });
    } else if (only || repeat.kind !== "jour") {
      for (const d of only ? daysOf(blocks, b) : [b.day_of_week]) dropWeekly(siblingOn(blocks, b, d)!);
    } else if (here) ops.skip.push({ id: b.id, date: here, on: true });
    return ops;
  }

  const days = [...new Set(repeat.days)].filter((d) => d >= 1 && d <= 7).sort();
  if (!days.length) return ops;
  if (!only && !auto && !b.specific_date && days.length === 1) {
    // Un bloc de la semaine type, réglé ou changé de jour : il reste le même bloc.
    ops.edit.push({ id: b.id, data: { ...base, day_of_week: days[0] } });
    if (key && days[0] !== b.day_of_week) ops.hide.push({ key: hideKey(key, p.col), on: true });
    return ops;
  }
  const changed = changedOf(b, data);
  for (const day of days) {
    const sib = siblingOn(blocks, b, day);
    if (!sib) {
      ops.add.push({ ...base, day_of_week: day });
      continue;
    }
    ops.edit.push({ id: sib.id, data: { ...undated(dataOf(sib)), ...changed, day_of_week: day } });
    // La copie d'un seul jour redevient la règle : ce jour-là n'est plus à part.
    if (b.specific_date && (sib.skipped_dates ?? []).includes(b.specific_date)) ops.skip.push({ id: sib.id, date: b.specific_date, on: false });
  }
  if (b.specific_date) ops.remove.push(b.id);
  else if (!auto) {
    const leave = only ? daysOf(blocks, b).filter((d) => !days.includes(d)) : days.includes(b.day_of_week) ? [] : [b.day_of_week];
    for (const d of leave) dropWeekly(siblingOn(blocks, b, d)!);
  }
  if (key && auto && !days.includes(p.col)) ops.hide.push({ key: hideKey(key, p.col), on: true });
  return ops;
}

/** Supprimer ce bloc tous les jours où il revient, ou lui et les suivants s'il est daté. */
export function planDeleteAll(blocks: ScheduleBlock[], p: P, dateOf: DateOf, plannedKey: PlannedKey = NONE): AgendaOps {
  const b = p.block;
  if (b.specific_date) {
    const from = b.specific_date;
    return { ...emptyOps(), remove: blocks.filter((x) => x.specific_date && x.specific_date >= from && sameThing(x, b)).map((x) => x.id) };
  }
  const ops = emptyOps();
  const auto = b.id.startsWith(AUTO);
  for (let d = 1; d <= 7; d++) {
    const sib = siblingOn(blocks, b, d);
    if (sib) ops.remove.push(sib.id);
    const k = plannedKey(sib ?? b, d);
    if (k && (sib || auto)) ops.hide.push({ key: hideKey(k, d), on: true });
  }
  return ops;
}

/** Copie sur d'autres jours, même heure ; sur le même jour, juste après. */
export function planCopy(list: P[], cols: number[], scope: Scope, dateOf: DateOf): AgendaOps {
  const ops = emptyOps();
  const after = Math.max(...list.map((p) => p.e)) - Math.min(...list.map((p) => p.s));
  for (const col of cols) {
    for (const p of list) {
      const gap = col === p.col ? after : 0;
      const span = clampSpan(p.s + gap, p.e + gap);
      const piece = toCalendar(col, span.s, span.e)[0];
      if (!piece) continue;
      const d = put(p.block, col, span.s, span.e, scope === "jour" ? dateOf(col, piece.day_of_week) : null);
      if (d) ops.add.push(d);
    }
  }
  return ops;
}

const withDate = (b: ScheduleBlock, date: string, on: boolean): ScheduleBlock => ({
  ...b,
  skipped_dates: on ? [...new Set([...(b.skipped_dates ?? []), date])] : (b.skipped_dates ?? []).filter((d) => d !== date),
});
const hms = (t: string) => (t.length === 5 ? `${t}:00` : t);

/** Ce que l'écran montre, sans attendre la base. `added` : les blocs créés, provisoires ou réels. */
export function applyOps(blocks: ScheduleBlock[], ops: AgendaOps, added: ScheduleBlock[]): ScheduleBlock[] {
  const gone = new Set(ops.remove);
  const times = new Map(ops.times.map((x) => [x.id, x]));
  const edits = new Map(ops.edit.map((x) => [x.id, x.data]));
  return [
    ...blocks.filter((b) => !gone.has(b.id)).map((b) => {
      const x = times.get(b.id);
      let out = x ? { ...b, day_of_week: x.day_of_week, start_time: hms(x.start_time), end_time: hms(x.end_time), specific_date: x.specific_date } : b;
      const e = edits.get(b.id);
      if (e) out = { ...out, ...e, start_time: hms(e.start_time), end_time: hms(e.end_time), specific_date: e.specific_date ?? null, link_ref: e.link_ref ?? null };
      for (const sk of ops.skip) if (sk.id === b.id) out = withDate(out, sk.date, sk.on);
      return out;
    }),
    ...added,
  ];
}

export function draftBlock(d: BlockFormData, id: string): ScheduleBlock {
  return { id, owner_id: "", created_at: "", last_notified_at: null, ...d, specific_date: d.specific_date ?? null, start_time: hms(d.start_time), end_time: hms(d.end_time) } as ScheduleBlock;
}

/** L'inverse exact, pour « Annuler ». */
export function undoOps(before: ScheduleBlock[], ops: AgendaOps, addedIds: string[]): AgendaOps {
  const byId = new Map(before.map((b) => [b.id, b]));
  return {
    times: ops.times.flatMap((x) => {
      const b = byId.get(x.id);
      return b ? [{ id: b.id, day_of_week: b.day_of_week, start_time: hms(b.start_time), end_time: hms(b.end_time), specific_date: b.specific_date ?? null }] : [];
    }),
    skip: ops.skip.map((x) => ({ ...x, on: !x.on })),
    add: ops.remove.flatMap((id) => { const b = byId.get(id); return b ? [dataOf(b)] : []; }),
    remove: addedIds,
    edit: ops.edit.flatMap((x) => { const b = byId.get(x.id); return b ? [{ id: b.id, data: dataOf(b) }] : []; }),
    hide: ops.hide.map((x) => ({ ...x, on: !x.on })),
  };
}

/** Les identifiants provisoires remplacés par les vrais ; un bloc jamais enregistré n'est pas envoyé. */
export function remapOps(ops: AgendaOps, ids: Map<string, string>, isDraft: (id: string) => boolean): AgendaOps {
  const known = <T extends { id: string }>(list: T[]): T[] => list.map((x) => ({ ...x, id: ids.get(x.id) ?? x.id })).filter((x) => !isDraft(x.id));
  return { ...ops, times: known(ops.times), skip: known(ops.skip), edit: known(ops.edit), remove: ops.remove.map((id) => ids.get(id) ?? id).filter((id) => !isDraft(id)) };
}

/** Ce qui est retiré, tenu à jour ; les jours passés s'effacent. */
export function applyHidden(hidden: string[], ops: Pick<AgendaOps, "hide">, today?: string): string[] {
  if (!ops.hide.length) return hidden;
  const set = new Set(hidden);
  for (const { key, on } of ops.hide) {
    if (on) set.add(key);
    else set.delete(key);
  }
  return [...set].filter((k) => !today || !k.includes("@") || k.slice(k.lastIndexOf("@") + 1) >= today);
}
