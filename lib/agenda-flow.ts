// La journée qui s'ajuste toute seule (24/12/2026, « ça doit être fluide et
// simple »). On change un bloc : le travail autour raccourcit, le reste se
// décale. Et le changement vaut pour ce jour, pour ce jour de la semaine, ou
// pour tous les jours où ce bloc existe. Calcul pur, sans import serveur.

import { AUTO, dataOf, emptyOps, hideKey, planDelete, sameThing, type AgendaOps, type DateOf, type PlannedKey } from "@/lib/agenda-bulk";
import { ALL_DAYS, KIND_STYLE, blockKind, findGaps, overlaps, toCalendar, type DayWindow, type Placed } from "@/lib/agenda-engine";
import type { ScheduleBlock } from "@/utils/agenda";
import type { BlockFormData } from "@/components/agenda/types";

type P = Placed<ScheduleBlock>;
export interface Span { s: number; e: number }
/** Jusqu'où vaut un changement. */
export type Reach = "jour" | "semaine" | "tous";

/** Durée en dessous de laquelle un bloc ne se raccourcit plus ; null : il garde sa durée et se décale. */
function shrinkTo(b: { icon: string | null; label: string }): number | null {
  const kind = blockKind(b);
  if (kind === "travail" || kind === "autre") return 15;
  return kind === "trajet" ? 10 : null;
}

export interface FlowItem extends Span { id: string; min: number | null }

/**
 * Range une journée autour de ce qui vient de bouger (`fixed`). Rend les
 * nouvelles heures de ce qui change, et les morceaux ajoutés quand un bloc de
 * travail est coupé en deux.
 */
export function settle(items: FlowItem[], fixed: Span[], day: Span = { s: 0, e: 1440 }): { moved: Map<string, Span>; split: { id: string; span: Span }[] } {
  const moved = new Map<string, Span>();
  const split: { id: string; span: Span }[] = [];
  const busy = [...fixed];
  const left = [...items].sort((a, b) => a.s - b.s || a.e - b.e);
  const hitsOf = (x: Span) => busy.filter((b) => overlaps(x, b)).sort((a, b) => a.s - b.s);
  /** Ce qui reste d'un bloc quand on lui enlève ce qui est pris. */
  const pieces = (x: Span) => hitsOf(x).reduce<Span[]>((acc, h) => acc.flatMap((p) => (overlaps(p, h) ? [{ s: p.s, e: h.s }, { s: h.e, e: p.e }].filter((q) => q.e > q.s) : [p])), [x]);

  /** Vrai si le bloc a trouvé sa place en se raccourcissant. */
  const trim = (it: FlowItem): boolean => {
    if (it.min === null) return false;
    const rest = pieces(it).filter((p) => p.e - p.s >= it.min!);
    if (!rest.length) return false;
    const cut = it.min === 15 && rest.length > 1 && rest.every((p) => p.e - p.s >= 30);
    moved.set(it.id, cut ? rest[0] : rest.reduce((a, b) => (b.e - b.s > a.e - a.s ? b : a)));
    if (cut) split.push(...rest.slice(1).map((span) => ({ id: it.id, span })));
    return true;
  };

  // Ce qui était avant recule, du plus proche au plus loin.
  const after: FlowItem[] = [];
  for (const it of [...left].reverse()) {
    const hits = hitsOf(it);
    if (!hits.length) { after.unshift(it); continue; }
    if (trim(it)) continue;
    const e = hits[0].s;
    const s = e - (it.e - it.s);
    if (it.s < e && s >= day.s) {
      moved.set(it.id, { s, e });
      busy.push({ s, e });
    } else after.unshift(it);
  }
  // Ce qui était après avance dans la journée.
  for (const it of after) {
    if (!hitsOf(it).length) continue;
    if (trim(it)) continue;
    const length = it.e - it.s;
    let s = it.s;
    for (let hit = hitsOf({ s, e: s + length }); hit.length; hit = hitsOf({ s, e: s + length })) s = Math.max(...hit.map((h) => h.e));
    const e = Math.min(day.e, s + length);
    if (e - s < 5) s = e - Math.min(length, 5);
    moved.set(it.id, { s, e });
    busy.push({ s, e });
  }
  for (const it of items) {
    const m = moved.get(it.id);
    if (m && m.s === it.s && m.e === it.e) moved.delete(it.id);
  }
  return { moved, split };
}

/** Glisser une ligne de la liste : tout se remet bout à bout dans le nouvel ordre, les temps libres suivent. */
export function reorder<T extends Span>(rows: T[], from: number, to: number): { row: T; s: number; e: number }[] {
  if (from === to || !rows[from] || !rows[to]) return [];
  const lo = Math.min(from, to);
  const part = rows.slice(lo, Math.max(from, to) + 1);
  const [held] = part.splice(from - lo, 1);
  part.splice(to - lo, 0, held);
  let at = rows[lo].s;
  return part.map((row) => {
    const s = at;
    at = s + row.e - row.s;
    return { row, s, e: at };
  });
}

export interface Change extends Span { p: P; data?: Partial<BlockFormData> }

export interface FlowCtx {
  /** La semaine affichée, repas et séances prévus compris. */
  shown: P[];
  /** La semaine type, repas et séances prévus compris. */
  weekly: P[];
  dateOf: DateOf;
  plannedKey: PlannedKey;
  day?: Span;
}

const isAuto = (b: ScheduleBlock) => b.id.startsWith(AUTO);
const itemOf = (p: P): FlowItem => ({ id: p.block.id, s: p.s, e: p.e, min: shrinkTo(p.block) });

/** Le même moment un autre jour : n'importe quelle séance pour une séance, le même repas, ou le même nom à 1 h 30 près. */
function sameMoment(list: P[], p: P): P | null {
  const kind = blockKind(p.block);
  const near = list
    .filter((x) => x.block.id !== p.block.id && (kind === "seance" ? blockKind(x.block) === "seance" : sameThing(x.block, p.block)))
    .map((x) => ({ x, d: Math.abs(x.s - p.s) }))
    .sort((a, b) => a.d - b.d)[0];
  return near && (kind === "repas" || kind === "seance" || near.d <= 90) ? near.x : null;
}

/** Les jours (1 à 7) où ce moment revient chaque semaine. */
export function momentDays(weekly: P[], p: P): number[] {
  return ALL_DAYS.filter((d) => (d === p.col && !p.block.specific_date) || sameMoment(weekly.filter((x) => x.col === d), p));
}

/** Ce qui change autour quand ce bloc prend ces heures, ce jour-là. */
export function whatMoves(ctx: FlowCtx, p: P, span: Span): { p: P; s: number; e: number }[] {
  const list = ctx.shown.filter((x) => x.col === p.col && x.block.id !== p.block.id);
  const { moved } = settle(list.map(itemOf), [span], ctx.day);
  return list.filter((x) => moved.has(x.block.id)).map((x) => ({ p: x, ...moved.get(x.block.id)! })).sort((a, b) => a.s - b.s);
}

/**
 * Ce que la base doit faire pour que ces blocs prennent ces heures et ce contenu.
 * `days` : les jours de la semaine choisis à la main, posés là et enlevés ailleurs.
 */
export function planChange(ctx: FlowCtx, changes: Change[], reach: Reach, days?: number[]): AgendaOps {
  const ops = emptyOps();
  const { shown, weekly, dateOf, plannedKey } = ctx;

  /** Écrit un bloc à une heure : sur cette date (`date`), ou dans la semaine type. */
  const write = (p: P, span: Span, date: string | null, data: Partial<BlockFormData> = {}) => {
    const b = p.block;
    const piece = toCalendar(p.col, span.s, span.e)[0];
    if (!piece) return;
    const { specific_date: _old, ...rest } = dataOf(b);
    void _old;
    const row: BlockFormData = { ...rest, ...data, day_of_week: piece.day_of_week, start_time: piece.start_time.slice(0, 5), end_time: piece.end_time.slice(0, 5) };
    delete row.specific_date;
    if (date) row.specific_date = date;
    // Un repas prévu devenu autre chose : la diète ne le remet pas à côté.
    const key = plannedKey(b, p.col);
    if (key && key !== plannedKey({ ...b, ...row } as ScheduleBlock, p.col)) ops.hide.push({ key: hideKey(key, date ?? p.col), on: true });
    if (isAuto(b)) ops.add.push(row);
    else if (b.specific_date || !date) ops.edit.push({ id: b.id, data: row });
    else {
      ops.skip.push({ id: b.id, date, on: true });
      ops.add.push(row);
    }
  };
  // Un réveil sonne, il ne prend la place de rien.
  const alone = changes.every((c) => /r[ée]veil/i.test(c.p.block.label));
  /** Le reste de la journée se range autour. */
  const around = (list: P[], fixed: Span[], date: (p: P) => string | null) => {
    if (alone) return;
    const { moved, split } = settle(list.map(itemOf), fixed, ctx.day);
    const byId = new Map(list.map((p) => [p.block.id, p]));
    for (const [id, span] of moved) write(byId.get(id)!, span, date(byId.get(id)!));
    for (const { id, span } of split) {
      const p = byId.get(id)!;
      const piece = toCalendar(p.col, span.s, span.e)[0];
      if (piece) ops.add.push({ ...dataOf(p.block), day_of_week: piece.day_of_week, start_time: piece.start_time.slice(0, 5), end_time: piece.end_time.slice(0, 5), ...(date(p) ? { specific_date: date(p) } : {}) });
    }
  };

  const held = new Set(changes.map((c) => c.p.block.id));
  const col = changes[0]?.p.col;
  if (!col) return ops;
  const dateFor = (p: P) => p.block.specific_date ?? dateOf(p.col, p.block.day_of_week);

  if (reach === "jour" && !days) {
    for (const c of changes) write(c.p, c, dateFor(c.p), c.data);
    around(shown.filter((x) => x.col === col && !held.has(x.block.id)), changes, dateFor);
    return ops;
  }

  // Un bloc qui n'existe qu'un jour, réglé pour « tous les jours », se pose partout.
  const spread = new Map(changes.map((c) => {
    const usual = momentDays(weekly, c.p);
    return [c, days ?? (reach === "tous" && blockKind(c.p.block) !== "seance" && !usual.some((d) => d !== col) ? ALL_DAYS : usual)];
  }));
  for (const d of days || reach === "tous" ? ALL_DAYS : [col]) {
    const list = weekly.filter((x) => x.col === d);
    if (days && !days.includes(d)) {
      for (const c of changes) {
        const twin = d === col && !c.p.block.specific_date ? c.p : sameMoment(list, c.p);
        if (twin && sameThing(twin.block, c.p.block)) merge(ops, planDelete([twin], "toujours", dateOf, plannedKey));
        if (d === col && c.p.block.specific_date) ops.remove.push(c.p.block.id);
      }
      continue;
    }
    const taken = new Set<string>();
    const fixed: Span[] = [];
    for (const c of changes) {
      const { block: b } = c.p;
      const own = d === col;
      const twin = own && !b.specific_date ? c.p : sameMoment(list.filter((x) => !taken.has(x.block.id)), c.p);
      if (!twin && !own && !spread.get(c)!.includes(d)) continue;
      fixed.push({ s: c.s, e: c.e });
      if (twin) {
        taken.add(twin.block.id);
        // Le nom d'une séance reste celui du jour ; un même bloc prend aussi le nouveau contenu.
        const same = twin.block.id === b.id || sameThing(twin.block, b);
        write(twin, c, null, same ? { ...c.data, ...(own && b.specific_date ? contentOf(b) : {}) } : {});
        if (own && b.specific_date && (twin.block.skipped_dates ?? []).includes(b.specific_date)) ops.skip.push({ id: twin.block.id, date: b.specific_date, on: false });
      } else {
        const { specific_date: _d, ...rest } = { ...dataOf(b), ...c.data };
        void _d;
        const piece = toCalendar(d, c.s, c.e)[0];
        if (piece) ops.add.push({ ...rest, day_of_week: piece.day_of_week, start_time: piece.start_time.slice(0, 5), end_time: piece.end_time.slice(0, 5) });
      }
      if (own && b.specific_date) ops.remove.push(b.id);
    }
    if (!fixed.length) continue;
    around(list.filter((x) => !taken.has(x.block.id)), fixed, () => null);
    // Ce qui n'est posé que cette semaine laisse aussi la place.
    around(shown.filter((x) => x.col === d && x.block.specific_date && !held.has(x.block.id)), fixed, dateFor);
  }
  return ops;
}

const contentOf = (b: ScheduleBlock): Partial<BlockFormData> => ({ label: b.label, color: b.color, icon: b.icon, notes: b.notes, tasks: b.tasks ?? [], notify: b.notify, link_ref: b.link_ref ?? null });

/** Supprimer : ce jour, ce jour de la semaine, ou partout où le même bloc revient. */
export function planRemove(ctx: FlowCtx, p: P, reach: Reach): AgendaOps {
  if (reach === "jour") return planDelete([p], "jour", ctx.dateOf, ctx.plannedKey);
  const list = p.block.specific_date ? [p] : [];
  for (const d of reach === "tous" ? ALL_DAYS : [p.col]) {
    const twin = d === p.col && !p.block.specific_date ? p : sameMoment(ctx.weekly.filter((x) => x.col === d), p);
    if (twin && sameThing(twin.block, p.block)) list.push(twin);
  }
  return planDelete(list, "toujours", ctx.dateOf, ctx.plannedKey);
}

/**
 * Copier une journée entière sur d'autres jours de la semaine. Chaque jour
 * garde sa séance ; un jour de repos perd la séance et les marches qui la
 * touchent (l'aller et le retour).
 */
export function planCopyDay(ctx: FlowCtx, from: number, to: number[], sessionOf: (day: number) => string | null): AgendaOps {
  const ops = emptyOps();
  const model = ctx.shown.filter((p) => p.col === from).sort((a, b) => a.s - b.s);
  const seances = model.filter((p) => blockKind(p.block) === "seance");
  const trip = (p: P) => blockKind(p.block) === "trajet" && seances.some((x) => x.s === p.e || x.e === p.s);
  // La journée copiée devient aussi la règle si elle avait été changée juste cette fois.
  const special = model.some((p) => p.block.specific_date) || ctx.weekly.some((p) => p.col === from && !isAuto(p.block) && !model.some((x) => x.block.id === p.block.id));
  for (const d of ALL_DAYS) {
    if (d === from ? !special : !to.includes(d)) continue;
    const kept = new Set<string>();
    const session = sessionOf(d);
    for (const p of model) {
      const kind = blockKind(p.block);
      const { specific_date: _d, ...data } = dataOf(p.block);
      void _d;
      if (d !== from && kind === "seance") {
        if (!session) continue;
        Object.assign(data, { label: `Séance : ${session}`, link_ref: session, notes: null, tasks: [] });
      }
      if (d !== from && !session && trip(p)) continue;
      const piece = toCalendar(d, p.s, p.e)[0];
      if (!piece) continue;
      const row = { ...data, day_of_week: piece.day_of_week, start_time: piece.start_time.slice(0, 5), end_time: piece.end_time.slice(0, 5) };
      ops.add.push(row);
      const key = ctx.plannedKey(row as unknown as ScheduleBlock, d);
      if (key) kept.add(key);
    }
    for (const p of ctx.weekly.filter((x) => x.col === d)) {
      if (!isAuto(p.block)) ops.remove.push(p.block.id);
      const key = ctx.plannedKey(p.block, d);
      if (key && !kept.has(key)) ops.hide.push({ key: hideKey(key, d), on: true });
    }
    if (d === from) ops.remove.push(...model.filter((p) => p.block.specific_date).map((p) => p.block.id));
  }
  return ops;
}

/** Un nouveau bloc trouve sa place : ce jour, ce jour chaque semaine, ou tous les jours. */
export function planAdd(ctx: FlowCtx, col: number, data: Omit<BlockFormData, "day_of_week" | "start_time" | "end_time" | "specific_date">, span: Span, reach: Reach): AgendaOps {
  const ops = emptyOps();
  for (const d of reach === "tous" ? ALL_DAYS : [col]) {
    const piece = toCalendar(d, span.s, span.e)[0];
    if (!piece) continue;
    const date = reach === "jour" ? ctx.dateOf(d, piece.day_of_week) : null;
    ops.add.push({ ...data, day_of_week: piece.day_of_week, start_time: piece.start_time.slice(0, 5), end_time: piece.end_time.slice(0, 5), ...(date ? { specific_date: date } : {}) });
    const list = (reach === "jour" ? ctx.shown : ctx.weekly).filter((x) => x.col === d);
    const { moved, split } = settle(list.map(itemOf), [span], ctx.day);
    for (const p of list) {
      const m = moved.get(p.block.id);
      if (m) merge(ops, planChange({ ...ctx, shown: [], weekly: [] }, [{ p, ...m }], reach === "jour" ? "jour" : "semaine"));
      for (const x of split.filter((y) => y.id === p.block.id)) {
        const q = toCalendar(d, x.span.s, x.span.e)[0];
        if (q) ops.add.push({ ...dataOf(p.block), day_of_week: q.day_of_week, start_time: q.start_time.slice(0, 5), end_time: q.end_time.slice(0, 5), ...(date ? { specific_date: date } : {}) });
      }
    }
  }
  return ops;
}

function merge(into: AgendaOps, more: AgendaOps): void {
  for (const k of Object.keys(into) as (keyof AgendaOps)[]) (into[k] as unknown[]).push(...more[k]);
}

/** Moins d'une demi-heure entre 2 repas : on ne pose pas de bloc de travail pour ça. */
const WORK_MIN = 30;

/** Travail ou cours, aux mêmes heures ces jours-là : posé autour des repas et de la séance, jamais dessus. */
export function planWork(label: string, days: number[], span: Span, w: DayWindow, busyOn: (col: number) => Span[], notify: boolean): AgendaOps {
  const ops = emptyOps();
  for (const col of days) {
    for (const g of findGaps(busyOn(col), w, WORK_MIN)) {
      const s = Math.max(g.s, span.s);
      const e = Math.min(g.e, span.e);
      if (e - s < WORK_MIN) continue;
      for (const piece of toCalendar(col, s, e)) ops.add.push({ day_of_week: piece.day_of_week, start_time: piece.start_time.slice(0, 5), end_time: piece.end_time.slice(0, 5), label, ...KIND_STYLE.travail, notes: null, tasks: [], notify, link_ref: null });
    }
  }
  return ops;
}
