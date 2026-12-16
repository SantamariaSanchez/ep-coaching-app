import { test } from "node:test";
import assert from "node:assert/strict";
import { diffPlans, planSnapshot } from "../plan-changes";

const m = (slot: string, food_id: string, name: string, quantity_g: number, day_of_week: string | null = null) => ({ meal_slot: slot, food_id, quantity_g, day_of_week, foods: { name } });

test("ajout, retrait et quantité modifiée", () => {
  const before = planSnapshot([m("lunch", "riz", "Riz", 80), m("breakfast", "pain", "Pain", 60)]);
  const after = planSnapshot([m("lunch", "riz", "Riz", 100), m("breakfast", "skyr", "Skyr", 150)]);
  const d = diffPlans(before, after);
  assert.deepEqual(d, [
    { kind: "quantite", slot: "lunch", name: "Riz", from: 80, to: 100 },
    { kind: "ajout", slot: "breakfast", name: "Skyr", grams: 150 },
    { kind: "retrait", slot: "breakfast", name: "Pain", grams: 60 },
  ]);
});

test("plan identique : rien ; même changement sur 7 jours : une seule ligne", () => {
  const days = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
  const a = planSnapshot(days.map((d) => m("dinner", "pates", "Pâtes", 70, d)));
  assert.deepEqual(diffPlans(a, a), []);
  const b = planSnapshot(days.map((d) => m("dinner", "pates", "Pâtes", 90, d)));
  assert.equal(diffPlans(a, b).length, 1);
});
