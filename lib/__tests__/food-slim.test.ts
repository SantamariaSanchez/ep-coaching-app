import { test } from "node:test";
import assert from "node:assert/strict";
import { slimFood } from "../food-slim";

test("aliment allégé : les cases vides partent, les 4 valeurs utiles restent même à 0", () => {
  const f = { id: "1", name: "Eau", category: null, calories_per_100: 0, proteins_per_100: 0, carbs_per_100: 0, fats_per_100: 0, created_at: "x", iron: 0, calcium: 12, is_custom: false, diet_tags: ["vegan"], allergens: [], prep_notes: null };
  assert.deepEqual(slimFood(f), { id: "1", name: "Eau", category: null, calories_per_100: 0, proteins_per_100: 0, carbs_per_100: 0, fats_per_100: 0, calcium: 12, diet_tags: ["vegan"], allergens: [] });
  assert.equal("allergens" in slimFood({ ...f, allergens: null }), false);
});
