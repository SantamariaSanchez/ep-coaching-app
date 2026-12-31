import { test } from "node:test";
import assert from "node:assert/strict";
import { AUTO, applyHidden, dataOf, planDelete, planTimes, remapOps, type PlannedKey } from "@/lib/agenda-bulk";
import { mealSlotOf, placeAll, sanitizePrefs } from "@/lib/agenda-engine";
import { monthCells } from "@/components/agenda/CalendarViews";
import type { ScheduleBlock } from "@/utils/agenda";

// « Quand je bouge les blocs de repas et séance ça bug, et ça le remet comme
// avant » (Emmanuel, 24/12/2026). Semaine du lundi 21 au dimanche 27.
const win = { start: 300, end: 1380 };
const dateOf = (col: number) => `2026-12-${20 + col}`;
const planned: PlannedKey = (b) => (b.icon === "repas" ? mealSlotOf(b) : null);
const block = (id: string, day: number, s: string, e: string, more: Partial<ScheduleBlock> = {}) =>
  ({ id, owner_id: "u", created_at: "", last_notified_at: null, day_of_week: day, start_time: `${s}:00`, end_time: `${e}:00`, label: "Dîner", color: "x", icon: "repas", notes: null, tasks: [], notify: true, link_ref: "dinner", skipped_dates: [], specific_date: null, ...more }) as unknown as ScheduleBlock;
const at = (b: ScheduleBlock) => placeAll([b], win)[0];

test("un repas prévu, changé de jour, ne revient pas à son ancienne place", () => {
  const p = at(block(`${AUTO}dinner:4`, 4, "20:00", "20:30"));
  const day = planTimes([{ p, s: 1200, e: 1230, col: 5 }], "jour", dateOf, planned);
  assert.deepEqual(day.hide, [{ key: "dinner@2026-12-24", on: true }]);
  const week = planTimes([{ p, s: 1200, e: 1230, col: 5 }], "toujours", dateOf, planned);
  assert.deepEqual(week.hide, [{ key: "dinner:4", on: true }]);
  // Décalé dans la même journée : rien à cacher, le vrai bloc a pris la place.
  assert.deepEqual(planTimes([{ p, s: 1260, e: 1290 }], "jour", dateOf, planned).hide, []);
});

test("un repas supprimé reste supprimé, prévu ou posé à la main", () => {
  assert.deepEqual(planDelete([at(block(`${AUTO}dinner:4`, 4, "20:00", "20:30"))], "jour", dateOf, planned).hide, [{ key: "dinner@2026-12-24", on: true }]);
  const ops = planDelete([at(block("d", 4, "20:00", "20:30"))], "toujours", dateOf, planned);
  assert.deepEqual([ops.remove, ops.hide], [["d"], [{ key: "dinner:4", on: true }]]);
});

test("les identifiants provisoires sont remplacés avant l'envoi", () => {
  const ops = { times: [], add: [], skip: [], hide: [], remove: ["tmp-1", "tmp-9", "vrai"], edit: [{ id: "tmp-1", data: dataOf(block("x", 1, "10:00", "11:00")) }] };
  const out = remapOps(ops, new Map([["tmp-1", "real-1"]]), (id) => id.startsWith("tmp-"));
  assert.deepEqual([out.remove, out.edit[0].id], [["real-1", "vrai"], "real-1"]);
});

test("ce qui est retiré se garde, sans accumuler les jours passés", () => {
  const h = applyHidden(["dinner@2026-12-01", "lunch:2"], { hide: [{ key: "seance|Push:4", on: true }, { key: "lunch:2", on: false }] }, "2026-12-24");
  assert.deepEqual(h, ["seance|Push:4"]);
  assert.deepEqual(sanitizePrefs({ hidden: ["seance|Push:4", "dinner@2026-12-24", "n'importe quoi", 3] }).hidden, ["seance|Push:4", "dinner@2026-12-24"]);
});

test("décembre 2026 commence un mardi et tient en 5 semaines", () => {
  const cells = monthCells(2026, 12);
  assert.deepEqual([cells[0], cells[1], cells.length], [null, "2026-12-01", 35]);
});
