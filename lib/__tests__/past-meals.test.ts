import test from "node:test";
import assert from "node:assert/strict";
import { leftoverLabel, pastMeals, type EatenFood } from "../past-meals";

type Day = Record<string, string[]>;
const run = (days: Record<string, Day>, date: string, slot: string) => {
  const eaten = (d: string, s: string): EatenFood[] => (days[d]?.[s] ?? []).map((foodId) => ({ foodId, grams: 100 }));
  return pastMeals(Object.keys(days), date, slot, eaten);
};

test("le plat du dîner d'hier se propose au déjeuner, avant les déjeuners plus anciens", () => {
  const out = run({ "2026-12-24": { lunch: ["pates", "thon"], dinner: ["poulet", "riz"] }, "2026-12-25": {} }, "2026-12-25", "lunch");
  assert.deepEqual(out.map((m) => [m.date, m.slot]), [["2026-12-24", "dinner"], ["2026-12-24", "lunch"]]);
  assert.equal(leftoverLabel(out[0], "lunch"), "Hier soir");
  assert.equal(leftoverLabel(out[1], "lunch"), null);
});

test("au dîner, le déjeuner du jour est déjà un reste", () => {
  const out = run({ "2026-12-25": { lunch: ["poulet", "riz"] }, "2026-12-24": { lunch: ["pates", "thon"], dinner: ["oeufs", "pain"] } }, "2026-12-25", "dinner");
  assert.deepEqual(out.map((m) => leftoverLabel(m, "dinner")), ["Ce midi", null]);
});

test("un seul reste, 3 repas du même moment, jamais 2 fois le même plat", () => {
  const days: Record<string, Day> = {};
  for (let d = 10; d <= 24; d++) days[`2026-12-${d}`] = { lunch: [`a${d}`, "riz"], dinner: [`b${d}`, "riz"] };
  const out = run(days, "2026-12-25", "lunch");
  assert.equal(out.filter((m) => m.slot === "dinner").length, 1);
  assert.equal(out.filter((m) => m.slot === "lunch").length, 3);
  const twice = run({ "2026-12-24": { lunch: ["riz", "poulet"], dinner: ["poulet", "riz"] } }, "2026-12-25", "lunch");
  assert.equal(twice.length, 1);
});

test("un fruit seul ou un plat de 3 jours n'est pas un reste, et le petit-déjeuner n'en a pas", () => {
  assert.equal(run({ "2026-12-24": { dinner: ["pomme"] } }, "2026-12-25", "lunch").length, 0);
  assert.equal(run({ "2026-12-22": { dinner: ["poulet", "riz"] } }, "2026-12-25", "lunch").length, 0);
  const recette = pastMeals(["2026-12-24"], "2026-12-25", "lunch", (_, s) => (s === "dinner" ? [{ foodId: "chili", grams: 300, dish: true }] : []));
  assert.equal(recette.length, 1);
  const matin = run({ "2026-12-24": { dinner: ["poulet", "riz"], breakfast: ["skyr"] } }, "2026-12-25", "breakfast");
  assert.deepEqual(matin.map((m) => m.slot), ["breakfast"]);
});

test("le passage à l'année suivante et un trou dans les jours se calculent bien", () => {
  const out = run({ "2026-12-31": { dinner: ["saumon", "riz"] }, "2026-12-20": { lunch: ["pates", "thon"] } }, "2027-01-01", "lunch");
  assert.deepEqual(out.map((m) => m.daysBefore), [1, 3]);
});
