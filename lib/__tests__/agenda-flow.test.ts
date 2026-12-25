import { test } from "node:test";
import assert from "node:assert/strict";
import { AUTO, applyOps, draftBlock, undoOps, type AgendaOps, type PlannedKey } from "@/lib/agenda-bulk";
import { mealSlotOf, placeAll } from "@/lib/agenda-engine";
import { momentDays, planAdd, planChange, planCopyDay, planRemove, planWork, reorder, settle, type FlowCtx, type Reach } from "@/lib/agenda-flow";
import type { ScheduleBlock } from "@/utils/agenda";

// « Quand je modifie un jour, ça modifie tout, et un bouton si jamais je ne le
// veux pas » (Emmanuel, 24/12/2026). Semaine du lundi 21 au dimanche 27.
const win = { start: 300, end: 1380 };
const dateOf = (col: number) => `2026-12-${20 + col}`;
const planned: PlannedKey = (b) => (b.icon === "repas" ? mealSlotOf(b) : null);
const block = (id: string, day: number, s: string, e: string, label: string, icon: string, link: string | null = null, more: Partial<ScheduleBlock> = {}) =>
  ({ id, owner_id: "u", created_at: "", last_notified_at: null, day_of_week: day, start_time: `${s}:00`, end_time: `${e}:00`, label, color: "x", icon, notes: null, tasks: [], notify: false, link_ref: link, skipped_dates: [], specific_date: null, ...more }) as unknown as ScheduleBlock;
/** Sa vraie journée : tout se touche, de 17 h à 23 h ; le samedi, du travail à la place de la séance. */
const day = (d: number, seance: string | null) => [
  block(`mo${d}`, d, "13:30", "17:00", "Montage", "travail"),
  block(`co${d}`, d, "17:00", "17:30", "Collation après-midi", "repas", "afternoon"),
  ...(seance
    ? [block(`m1${d}`, d, "17:30", "18:00", "Marche", "pas", "marche"), block(`se${d}`, d, "18:00", "19:30", `Séance : ${seance}`, "salle", seance), block(`m2${d}`, d, "19:30", "20:00", "Marche", "pas", "marche")]
    : [block(`tr${d}`, d, "17:30", "20:00", "Montage", "travail")]),
  block(`di${d}`, d, "20:00", "20:30", "Dîner", "repas", "dinner"),
  block(`mu${d}`, d, "20:30", "22:30", "Montage", "travail"),
  block(`le${d}`, d, "22:30", "23:00", "Lecture", "libre"),
];
const week = [day(1, "Pull"), day(2, "Legs"), day(3, "Push"), day(4, "Pull"), day(5, "Legs"), day(6, null), day(7, "Push")].flat();
const ctxOf = (blocks: ScheduleBlock[]): FlowCtx => ({
  shown: placeAll(blocks.filter((b) => (b.specific_date ? b.specific_date >= "2026-12-21" && b.specific_date <= "2026-12-27" : !(b.skipped_dates ?? []).includes(dateOf(b.day_of_week)))), win),
  weekly: placeAll(blocks.filter((b) => !b.specific_date), win),
  dateOf, plannedKey: planned,
});
const run = (list: ScheduleBlock[], ops: AgendaOps) => applyOps(list, ops, ops.add.map((d, i) => draftBlock(d, `n${i}`)));
const at = (list: ScheduleBlock[], id: string) => placeAll(list.filter((b) => b.id === id), win)[0];
const h = (list: ScheduleBlock[], id: string) => { const b = list.find((x) => x.id === id)!; return `${b.start_time.slice(0, 5)}-${b.end_time.slice(0, 5)}`; };
const change = (list: ScheduleBlock[], id: string, s: number, e: number, reach: Reach) => run(list, planChange(ctxOf(list), [{ p: at(list, id), s, e }], reach));
/** Aucun chevauchement un jour donné, dans la semaine affichée. */
const clean = (list: ScheduleBlock[], d: number) => {
  const xs = ctxOf(list).shown.filter((p) => p.col === d).sort((a, b) => a.s - b.s);
  return xs.every((x, i) => !i || xs[i - 1].e <= x.s);
};

test("dîner plus tard, tous les jours : le travail d'après commence plus tard, partout", () => {
  const after = change(week, "di4", 1230, 1260, "tous");
  for (let d = 1; d <= 7; d++) {
    assert.equal(h(after, `di${d}`), "20:30-21:00");
    assert.equal(h(after, `mu${d}`), "21:00-22:30");
    assert.equal(h(after, `le${d}`), "22:30-23:00");
    assert.ok(clean(after, d));
  }
  assert.equal(after.length, week.length);
});

test("ce jour seulement : les 6 autres jours ne bougent pas, et la semaine type non plus", () => {
  const after = change(week, "di4", 1230, 1260, "jour");
  assert.ok(week.filter((b) => b.day_of_week !== 4).every((b) => h(after, b.id) === h(week, b.id)));
  assert.equal(h(after, "di4"), "20:00-20:30");
  const seen = ctxOf(after).shown.filter((p) => p.col === 4).map((p) => `${p.block.label} ${p.s}`);
  assert.ok(seen.includes("Dîner 1230") && seen.includes("Montage 1260"));
  assert.ok(clean(after, 4) && clean(after, 5));
});

test("chaque jeudi : seul le jeudi change", () => {
  const after = change(week, "di4", 1230, 1260, "semaine");
  assert.equal(h(after, "di4"), "20:30-21:00");
  assert.equal(h(after, "di5"), "20:00-20:30");
});

test("l'heure d'une séance vaut pour toutes les séances, chacune garde son nom", () => {
  const after = change(week, "se4", 1050, 1140, "tous");
  assert.deepEqual([1, 2, 3, 4, 5, 7].map((d) => [h(after, `se${d}`), after.find((b) => b.id === `se${d}`)!.label]), [["17:30-19:00", "Séance : Pull"], ["17:30-19:00", "Séance : Legs"], ["17:30-19:00", "Séance : Push"], ["17:30-19:00", "Séance : Pull"], ["17:30-19:00", "Séance : Legs"], ["17:30-19:00", "Séance : Push"]]);
  assert.equal(after.filter((b) => b.day_of_week === 6 && b.icon === "salle").length, 0);
  for (let d = 1; d <= 7; d++) assert.ok(clean(after, d));
});

test("une marche réglée pour tous les jours ne revient pas le samedi", () => {
  assert.deepEqual(momentDays(ctxOf(week).weekly, at(week, "m14")), [1, 2, 3, 4, 5, 7]);
  const after = change(week, "m14", 1055, 1080, "tous");
  assert.equal(after.filter((b) => b.day_of_week === 6 && b.icon === "pas").length, 0);
});

test("changé juste ce vendredi, puis pour tous les jours : l'exception de vendredi reste", () => {
  const once = change(week, "di5", 1260, 1290, "jour");
  const after = run(once, planChange(ctxOf(once), [{ p: at(once, "di4"), s: 1215, e: 1245 }], "tous"));
  const friday = ctxOf(after).shown.filter((p) => p.col === 5 && p.block.icon === "repas" && p.s > 1100);
  assert.deepEqual(friday.map((p) => p.s), [1260]);
  assert.equal(h(after, "di5"), "20:15-20:45");
});

test("un bloc de ce jour devient la règle : plus de date à part, plus de double", () => {
  const once = change(week, "di4", 1230, 1260, "jour");
  const dated = once.find((b) => b.specific_date && b.icon === "repas")!;
  const after = run(once, planChange(ctxOf(once), [{ p: at(once, dated.id), s: 1230, e: 1260 }], "tous"));
  const seen = ctxOf(after).shown.filter((p) => p.col === 4 && p.block.link_ref === "dinner");
  assert.deepEqual(seen.map((p) => [p.s, p.block.specific_date]), [[1230, null]]);
  assert.equal(h(after, "di1"), "20:30-21:00");
});

test("annuler remet exactement la semaine d'avant", () => {
  const ops = planChange(ctxOf(week), [{ p: at(week, "di4"), s: 1230, e: 1260 }], "tous");
  assert.deepEqual(applyOps(run(week, ops), undoOps(week, ops, ops.add.map((_, i) => `n${i}`)), []), week);
});

test("glisser une ligne : tout se remet bout à bout, un temps libre suit", () => {
  const rows = [{ id: "a", s: 600, e: 660 }, { id: "vide", s: 660, e: 720 }, { id: "b", s: 720, e: 750 }];
  assert.deepEqual(reorder(rows, 2, 0).map((x) => [x.row.id, x.s, x.e]), [["b", 600, 630], ["a", 630, 690], ["vide", 690, 750]]);
  assert.deepEqual(reorder(rows, 0, 1).map((x) => [x.row.id, x.s]), [["vide", 600], ["a", 660]]);
  assert.deepEqual(reorder(rows, 1, 1), []);
});

test("un repas ne raccourcit jamais, il se décale et le travail absorbe", () => {
  const items = [{ id: "travail", s: 480, e: 720, min: 15 }, { id: "repas", s: 720, e: 780, min: null }, { id: "apres", s: 780, e: 1020, min: 15 }];
  const { moved, split } = settle(items, [{ s: 690, e: 750 }]);
  assert.deepEqual(moved.get("repas"), { s: 750, e: 810 });
  assert.deepEqual([moved.get("travail"), moved.get("apres")], [{ s: 480, e: 690 }, { s: 810, e: 1020 }]);
  assert.equal(split.length, 0);
});

test("un rendez-vous au milieu du travail le coupe en deux", () => {
  const ops = planAdd(ctxOf(week), 4, { label: "Rendez-vous", color: "x", icon: "rendezvous", notes: null, tasks: [], notify: true, link_ref: null }, { s: 870, e: 900 }, "jour");
  const after = run(week, ops);
  assert.deepEqual(ctxOf(after).shown.filter((p) => p.col === 4 && p.s < 1020).sort((a, b) => a.s - b.s).map((p) => [p.block.label, p.s, p.e]), [["Montage", 810, 870], ["Rendez-vous", 870, 900], ["Montage", 900, 1020]]);
  assert.equal(h(after, "mo4"), "13:30-17:00");
});

test("rien ne dépasse minuit", () => {
  const items = [{ id: "a", s: 1380, e: 1430, min: null }, { id: "b", s: 1430, e: 1440, min: null }];
  const { moved } = settle(items, [{ s: 1370, e: 1410 }]);
  for (const m of moved.values()) assert.ok(m.e <= 1440 && m.s >= 0 && m.e > m.s);
});

test("choisir les jours à la main : posé là, enlevé ailleurs", () => {
  const after = run(week, planChange(ctxOf(week), [{ p: at(week, "le4"), s: 1350, e: 1380 }], "tous", [1, 4]));
  assert.deepEqual(after.filter((b) => b.label === "Lecture").map((b) => b.day_of_week).sort(), [1, 4]);
});

test("un bloc posé un seul jour, réglé pour tous les jours, se pose partout", () => {
  const list = [...week, block("sol", 4, "05:00", "05:30", "Étirements", "libre")];
  const after = run(list, planChange(ctxOf(list), [{ p: at(list, "sol"), s: 300, e: 330 }], "tous"));
  assert.equal(after.filter((b) => b.label === "Étirements").length, 7);
});

test("supprimer partout : le même bloc chaque jour, sans confondre 2 marches ni 2 séances", () => {
  const walks = run(week, planRemove(ctxOf(week), at(week, "m24"), "tous"));
  assert.deepEqual(walks.filter((b) => b.label === "Marche").map((b) => b.start_time.slice(0, 5)), ["17:30", "17:30", "17:30", "17:30", "17:30", "17:30"]);
  const pull = planRemove(ctxOf(week), at(week, "se4"), "tous");
  assert.deepEqual(pull.remove.sort(), ["se1", "se4"]);
  assert.deepEqual(planRemove(ctxOf(week), at(week, "di4"), "tous").hide.map((x) => x.key).sort(), [1, 2, 3, 4, 5, 6, 7].map((d) => `dinner:${d}`));
});

test("copier une journée partout : chaque jour garde sa séance, le repos n'a ni séance ni aller-retour", () => {
  const list = day(4, "Pull");
  const names = ["", "Pull", "Legs", "Push", "Pull", "Legs", null, "Push"];
  const after = run(list, planCopyDay(ctxOf(list), 4, [1, 2, 3, 5, 6, 7], (d) => names[d] as string | null));
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((d) => after.find((b) => b.day_of_week === d && b.icon === "salle")?.link_ref ?? null), ["Pull", "Legs", "Push", "Pull", "Legs", null, "Push"]);
  assert.equal(after.filter((b) => b.day_of_week === 6 && b.icon === "pas").length, 0);
  assert.equal(after.filter((b) => b.day_of_week === 1).length, list.length);
  assert.ok(list.every((b) => after.some((x) => x.id === b.id)));
});

test("copier une journée changée juste cette fois : elle devient aussi la règle", () => {
  const once = change(week, "di4", 1230, 1260, "jour");
  const after = run(once, planCopyDay(ctxOf(once), 4, [5], () => "Legs"));
  assert.deepEqual([4, 5].map((d) => after.filter((b) => b.day_of_week === d && b.link_ref === "dinner").map((b) => [b.start_time.slice(0, 5), b.specific_date])), [[["20:30", null]], [["20:30", null]]]);
});

test("un repas prévu par la diète, touché pour tous les jours, devient un vrai bloc partout où il est prévu", () => {
  const auto = [1, 2, 3, 4, 5, 6, 7].map((d) => block(`${AUTO}dinner:${d}`, d, "20:00", "20:30", "Dîner", "repas", "dinner"));
  const ctx = { ...ctxOf([]), shown: placeAll(auto, win), weekly: placeAll(auto, win) };
  const ops = planChange(ctx, [{ p: ctx.shown[3], s: 1260, e: 1290 }], "tous");
  assert.deepEqual(ops.add.map((x) => [x.day_of_week, x.start_time, x.specific_date]), [1, 2, 3, 4, 5, 6, 7].map((d) => [d, "21:00", undefined]));
  assert.deepEqual([ops.edit, ops.hide, ops.remove], [[], [], []]);
});

test("travail ou cours : posé autour du déjeuner et de la séance, jamais dessus", () => {
  const busy = (col: number) => (col === 1 ? [{ s: 750, e: 780 }] : [{ s: 720, e: 750 }, { s: 960, e: 1035 }]);
  const ops = planWork("Cours", [1, 2], { s: 540, e: 1020 }, win, busy, true);
  assert.deepEqual(ops.add.map((b) => `${b.day_of_week} ${b.start_time}-${b.end_time}`), ["1 09:00-12:30", "1 13:00-17:00", "2 09:00-12:00", "2 12:30-16:00"]);
  assert.ok(ops.add.every((b) => b.label === "Cours" && b.icon === "travail" && b.notify));
  assert.equal(planWork("Cours", [], { s: 540, e: 1020 }, win, busy, true).add.length, 0);
});

test("une nuit de travail passe minuit sans déborder du coucher", () => {
  const ops = planWork("Travail", [1], { s: 1290, e: 1800 }, { start: 1200, end: 480 }, () => [], false);
  assert.deepEqual(ops.add.map((b) => `${b.day_of_week} ${b.start_time}-${b.end_time}`), ["1 21:30-24:00", "2 00:00-06:00"]);
});
