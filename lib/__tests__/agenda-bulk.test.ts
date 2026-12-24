import { test } from "node:test";
import assert from "node:assert/strict";
import { applyOps, clampSpan, draftBlock, planCopy, planDelete, planTimes, undoOps } from "@/lib/agenda-bulk";
import { placeAll } from "@/lib/agenda-engine";
import type { ScheduleBlock } from "@/utils/agenda";

const win = { start: 360, end: 1320 };
const dateOf = (col: number) => `2026-12-${20 + col}`;
const block = (id: string, day: number, s: string, e: string, date: string | null = null) =>
  ({ id, owner_id: "u", created_at: "", last_notified_at: null, day_of_week: day, start_time: `${s}:00`, end_time: `${e}:00`, label: id, color: "x", icon: null, notes: null, tasks: ["a"], notify: true, link_ref: null, skipped_dates: [], specific_date: date }) as unknown as ScheduleBlock;

const blocks = [block("cours", 4, "09:00", "12:00"), block("rdv", 4, "14:00", "15:00", "2026-12-24")];
const placed = placeAll(blocks, win);

test("ce jour seulement : la semaine type ne bouge pas", () => {
  const ops = planTimes(placed.map((p) => ({ p, s: p.s + 30, e: p.e + 30 })), "jour", dateOf);
  assert.deepEqual(ops.skip, [{ id: "cours", date: "2026-12-24", on: true }]);
  assert.equal(ops.add[0].start_time, "09:30");
  assert.equal(ops.add[0].specific_date, "2026-12-24");
  assert.deepEqual(ops.times.map((x) => [x.id, x.start_time]), [["rdv", "14:30:00"]]);
});

test("chaque semaine : le bloc change d'heure et de jour, sans copie", () => {
  const ops = planTimes([{ p: placed.find((p) => p.block.id === "cours")!, s: 600, e: 780, col: 5 }], "toujours", dateOf);
  assert.deepEqual(ops.times, [{ id: "cours", day_of_week: 5, start_time: "10:00:00", end_time: "13:00:00", specific_date: null }]);
  assert.equal(ops.add.length + ops.skip.length, 0);
});

test("un rendez-vous changé de jour change aussi de date", () => {
  const ops = planTimes([{ p: placed.find((p) => p.block.id === "rdv")!, s: 840, e: 900, col: 6 }], "toujours", dateOf);
  assert.equal(ops.times[0].specific_date, "2026-12-26");
});

test("supprimer : masqué ce jour, ou retiré pour de bon", () => {
  assert.deepEqual(planDelete(placed, "jour", dateOf), { times: [], add: [], edit: [], hide: [], skip: [{ id: "cours", date: "2026-12-24", on: true }], remove: ["rdv"] });
  assert.deepEqual(planDelete(placed, "toujours", dateOf).remove.sort(), ["cours", "rdv"]);
});

test("copier : même heure les autres jours, juste après le même jour", () => {
  const p = placed.find((x) => x.block.id === "rdv")!;
  const ops = planCopy([p], [4, 5], "jour", dateOf);
  assert.deepEqual(ops.add.map((a) => [a.day_of_week, a.start_time, a.specific_date]), [[4, "15:00", "2026-12-24"], [5, "14:00", "2026-12-25"]]);
  assert.equal(planCopy([p], [5], "toujours", dateOf).add[0].specific_date, undefined);
});

test("un bloc prévu par la diète devient un vrai bloc quand on le bouge", () => {
  const [p] = placeAll([block("auto:diner:4", 4, "19:00", "19:30")], win);
  const ops = planTimes([{ p, s: 1200, e: 1230 }], "jour", dateOf);
  assert.equal(ops.add.length, 1);
  assert.equal(ops.skip.length + ops.times.length, 0);
});

test("annuler remet exactement la journée d'avant", () => {
  const ops = planTimes(placed.map((p) => ({ p, s: p.s + 15, e: p.e + 15 })), "jour", dateOf);
  const after = applyOps(blocks, ops, ops.add.map((d) => draftBlock(d, "new")));
  assert.equal(after.length, 3);
  assert.deepEqual(applyOps(after, undoOps(blocks, ops, ["new"]), []), blocks);
});

test("un bloc ne traverse pas minuit", () => {
  assert.deepEqual(clampSpan(1380, 1450), { s: 1380, e: 1440 });
  assert.deepEqual(clampSpan(1430, 1500), { s: 1440, e: 1500 });
});
