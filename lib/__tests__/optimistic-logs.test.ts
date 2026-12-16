import { test } from "node:test";
import assert from "node:assert/strict";
import { draftLog, isTempLogId, swapDrafts, withQuantity } from "../optimistic-logs";
import type { Food, FoodLogWithFood } from "../../utils/nutrition";

const riz = { id: "riz", name: "Riz", category: "Féculent", calories_per_100: 130, proteins_per_100: 2.7, carbs_per_100: 28, fats_per_100: 0.3, fibers_per_100: 0.4 } as Food;
const poulet = { id: "poulet", name: "Poulet", category: "Viande", calories_per_100: 110, proteins_per_100: 23, carbs_per_100: 0, fats_per_100: 1.5, fibers_per_100: 0 } as Food;

test("brouillon : id temporaire, macros de la quantité", () => {
  const d = draftLog({ food: riz, grams: 150, slot: "lunch", date: "2026-12-15", planMealId: "pm1" });
  assert.ok(isTempLogId(d.id));
  assert.equal(d.calories, 195);
  assert.equal(d.proteins, 4.1);
  assert.equal(d.meal_slot, "lunch");
  assert.equal(d.diet_plan_meal_id, "pm1");
  assert.notEqual(draftLog({ food: riz, grams: 1, slot: "lunch", date: "2026-12-15" }).id, d.id);
});

test("changer d'aliment ou de quantité recalcule les macros", () => {
  const d = draftLog({ food: riz, grams: 100, slot: "dinner", date: "2026-12-15" });
  const n = withQuantity(d, poulet, 200);
  assert.equal(n.food_id, "poulet");
  assert.equal(n.calories, 220);
  assert.equal(n.proteins, 46);
  assert.equal(n.id, d.id);
});

test("les brouillons sont remplacés à leur place par les lignes enregistrées", () => {
  const a = { id: "a" } as FoodLogWithFood;
  const t1 = draftLog({ food: riz, grams: 100, slot: "lunch", date: "2026-12-15" });
  const t2 = draftLog({ food: poulet, grams: 100, slot: "lunch", date: "2026-12-15" });
  const out = swapDrafts([a, t1, t2], [t1.id, t2.id], [{ id: "r1" } as FoodLogWithFood, { id: "r2" } as FoodLogWithFood]);
  assert.deepEqual(out.map((l) => l.id), ["a", "r1", "r2"]);
  // Échec partiel : un brouillon sans ligne enregistrée disparaît.
  assert.deepEqual(swapDrafts([a, t1, t2], [t1.id, t2.id], [{ id: "r1" } as FoodLogWithFood]).map((l) => l.id), ["a", "r1"]);
  assert.ok(!isTempLogId("8c1f"));
});
