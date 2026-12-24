// Bouger, copier ou supprimer un ou plusieurs blocs d'agenda d'un coup
// (24/12/2026, « je peux pas sélectionner plusieurs éléments »). Calcul pur :
// ce que la base doit faire, ce que l'écran montre tout de suite, et comment
// revenir en arrière.
//
// « jour » : seule cette date change, la semaine type reste. Un bloc qui
// revient chaque semaine est masqué à cette date et une copie datée prend sa
// place. « toujours » : la semaine type change.

import { snap, toCalendar, type Placed } from "@/lib/agenda-engine";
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
}

export const emptyOps = (): AgendaOps => ({ times: [], skip: [], add: [], remove: [] });
export const isEmptyOps = (o: AgendaOps) => !o.times.length && !o.skip.length && !o.add.length && !o.remove.length;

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
export function planTimes(moves: { p: P; s: number; e: number; col?: number }[], scope: Scope, dateOf: DateOf): AgendaOps {
  const ops = emptyOps();
  for (const { p, s, e, col = p.col } of moves) {
    const b = p.block;
    const span = clampSpan(s, e);
    if (span.s === p.s && span.e === p.e && col === p.col) continue;
    const piece = toCalendar(col, span.s, span.e)[0];
    if (!piece) continue;
    const date = dateOf(col, piece.day_of_week);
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

export function planDelete(list: P[], scope: Scope, dateOf: DateOf): AgendaOps {
  const ops = emptyOps();
  for (const p of list) {
    const b = p.block;
    if (b.id.startsWith(AUTO)) continue;
    const date = dateOf(p.col, b.day_of_week);
    if (b.specific_date || scope === "toujours" || !date) ops.remove.push(b.id);
    else ops.skip.push({ id: b.id, date, on: true });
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
  return [
    ...blocks.filter((b) => !gone.has(b.id)).map((b) => {
      const x = times.get(b.id);
      let out = x ? { ...b, day_of_week: x.day_of_week, start_time: hms(x.start_time), end_time: hms(x.end_time), specific_date: x.specific_date } : b;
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
  };
}
