import { test } from "node:test";
import assert from "node:assert/strict";
import { AUTO, applyHidden, applyOps, dataOf, daysOf, draftBlock, nextDates, planDelete, planDeleteAll, planEdit, planTimes, remapOps, siblingOn, undoOps, type PlannedKey } from "@/lib/agenda-bulk";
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
const run = (list: ScheduleBlock[], ops: Parameters<typeof applyOps>[1]) => applyOps(list, ops, ops.add.map((d, i) => draftBlock(d, `n${i}`)));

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

test("tous les jours : les autres jours prennent l'heure, les manquants sont ajoutés, leur note reste", () => {
  const list = [block("jeu", 4, "20:00", "20:30"), block("ven", 5, "20:00", "20:30", { notes: "chez Léa" })];
  const ops = planEdit(list, at(list[0]), { ...dataOf(list[0]), start_time: "21:00", end_time: "21:30" }, { kind: "jours", days: [1, 2, 3, 4, 5, 6, 7] }, dateOf, planned);
  const after = run(list, ops);
  assert.equal(after.length, 7);
  assert.ok(after.every((b) => b.start_time === "21:00:00"));
  assert.equal(after.find((b) => b.id === "ven")!.notes, "chez Léa");
});

test("ce jour seulement, puis tous les jours : on revient en arrière sans rien perdre", () => {
  const list = [block("jeu", 4, "20:00", "20:30")];
  const p = at(list[0]);
  const data = { ...dataOf(list[0]), start_time: "21:00", end_time: "21:30", specific_date: "2026-12-24" };
  const once = planEdit(list, p, data, { kind: "jour" }, dateOf, planned);
  const after = run(list, once);
  assert.deepEqual(after.map((b) => [b.id, b.specific_date, (b.skipped_dates ?? []).length]), [["jeu", null, 1], ["n0", "2026-12-24", 0]]);
  assert.deepEqual(applyOps(after, undoOps(list, once, ["n0"]), []), list);
});

test("chaque semaine : c'est le même bloc, même quand on change son jour", () => {
  const list = [block("jeu", 4, "20:00", "20:30")];
  const ops = planEdit(list, at(list[0]), { ...dataOf(list[0]), day_of_week: 6 }, { kind: "jours", days: [6] }, dateOf, planned);
  assert.deepEqual(ops.edit.map((x) => [x.id, x.data.day_of_week]), [["jeu", 6]]);
  assert.deepEqual([ops.add.length, ops.remove.length, ops.hide], [0, 0, [{ key: "dinner:4", on: true }]]);
});

test("menu Répéter : la répétition choisie remplace l'ancienne", () => {
  const list = [1, 2, 3, 4, 5, 6, 7].map((d) => block(`b${d}`, d, "05:45", "10:00", { label: "Tournage", icon: "travail", link_ref: null }));
  assert.deepEqual(daysOf(list, list[3]), [1, 2, 3, 4, 5, 6, 7]);
  const week = run(list, planEdit(list, at(list[3]), dataOf(list[3]), { kind: "jours", days: [1, 2, 3, 4, 5] }, dateOf, planned, true));
  assert.deepEqual(week.map((b) => b.day_of_week), [1, 2, 3, 4, 5]);
  const once = run(list, planEdit(list, at(list[3]), { ...dataOf(list[3]), specific_date: "2026-12-24" }, { kind: "jour" }, dateOf, planned, true));
  assert.deepEqual(once.map((b) => b.specific_date), ["2026-12-24"]);
});

test("un bloc daté qui redevient chaque semaine ne se double pas ce jour-là", () => {
  const list = [block("jeu", 4, "20:00", "20:30", { skipped_dates: ["2026-12-24"] }), block("copie", 4, "21:00", "21:30", { specific_date: "2026-12-24" })];
  const after = run(list, planEdit(list, at(list[1]), dataOf(list[1]), { kind: "jours", days: [4] }, dateOf, planned, true));
  assert.deepEqual(after.map((b) => [b.id, b.skipped_dates]), [["jeu", []]]);
});

test("une semaine sur 2 et chaque mois tiennent sur un an", () => {
  assert.equal(nextDates("2026-12-24", "quinzaine")[0], "2027-01-07");
  assert.equal(nextDates("2026-12-24", "quinzaine").length, 25);
  assert.equal(nextDates("2026-12-24", "mois").at(-1), "2027-12-24");
  // Un 31 saute les mois qui n'en ont pas, sans glisser au 1er.
  assert.deepEqual(nextDates("2026-12-31", "mois").slice(0, 2), ["2027-01-31", "2027-03-31"]);
});

test("2 marches dans la journée ne se confondent pas", () => {
  const w = (id: string, day: number, s: string, e: string) => block(id, day, s, e, { label: "Marche", icon: "pas", link_ref: "marche" });
  const list = [w("a", 4, "12:00", "12:30"), w("b", 4, "19:30", "20:00"), w("c", 5, "12:00", "12:30"), w("d", 5, "19:30", "20:00")];
  assert.equal(siblingOn(list, list[1], 5)?.id, "d");
  assert.equal(siblingOn(list, list[0], 5)?.id, "c");
});

test("supprimer partout, ou un rendez-vous et les suivants", () => {
  const list = [1, 4].map((d) => block(`b${d}`, d, "20:00", "20:30"));
  const all = planDeleteAll(list, at(list[1]), dateOf, planned);
  assert.deepEqual([all.remove, all.hide.map((h) => h.key)], [["b1", "b4"], ["dinner:1", "dinner:4"]]);
  const dated = ["2026-12-10", "2026-12-24", "2027-01-07"].map((d) => block(d, 4, "18:00", "19:00", { label: "Kiné", icon: "rendezvous", link_ref: null, specific_date: d }));
  assert.deepEqual(planDeleteAll(dated, at(dated[1]), dateOf).remove, ["2026-12-24", "2027-01-07"]);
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
