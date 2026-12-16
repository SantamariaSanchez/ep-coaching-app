import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFoodHabits, habitualGrams, usualQuantities } from "../food-habits";

const L = (food_id: string, meal_slot: string, quantity_g: number, logged_at: string) => ({ food_id, meal_slot, quantity_g, logged_at });

test("quantité habituelle du repas, puis de n'importe quel repas", () => {
  const h = buildFoodHabits([
    L("skyr", "breakfast", 150, "2026-12-10"),
    L("skyr", "breakfast", 150, "2026-12-11"),
    L("skyr", "breakfast", 200, "2026-12-12"),
    L("skyr", "afternoon", 100, "2026-12-13"),
  ]);
  assert.equal(habitualGrams(h, "skyr", "breakfast"), 150);
  assert.equal(habitualGrams(h, "skyr", "afternoon"), 100);
  // Repas jamais noté avec cet aliment : sa quantité la plus fréquente ailleurs.
  assert.equal(habitualGrams(h, "skyr", "dinner"), 150);
  assert.equal(habitualGrams(h, "riz", "lunch"), null);
});

test("à égalité, la plus récente gagne", () => {
  const h = buildFoodHabits([L("riz", "lunch", 80, "2026-12-10"), L("riz", "lunch", 100, "2026-12-14")]);
  assert.equal(habitualGrams(h, "riz", "lunch"), 100);
});

test("puces de quantités : ses quantités, les plus fréquentes d'abord", () => {
  const h = buildFoodHabits([
    L("oeuf", "breakfast", 120, "2026-12-09"),
    L("oeuf", "breakfast", 60, "2026-12-10"),
    L("oeuf", "breakfast", 120, "2026-12-11"),
    L("oeuf", "lunch", 180, "2026-12-12"),
    L("oeuf", "lunch", 0, "2026-12-13"),
  ]);
  assert.deepEqual(usualQuantities(h, "oeuf"), [120, 180, 60]);
  assert.deepEqual(usualQuantities(h, "inconnu"), []);
});
