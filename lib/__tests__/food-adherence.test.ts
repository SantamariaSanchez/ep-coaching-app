import { test } from "node:test";
import assert from "node:assert/strict";
import { eatenRows, followedFoodDays } from "../food-adherence";

test("une journée pré-remplie par le plan ne compte pas comme suivie", () => {
  assert.equal(followedFoodDays([{ logged_at: "2026-12-09", diet_plan_meal_id: "a" }, { logged_at: "2026-12-10", diet_plan_meal_id: "b" }], []).size, 0);
});
test("un repas coché ou un aliment noté compte, une seule fois par jour", () => {
  const d = followedFoodDays([{ logged_at: "2026-12-15T12:00:00Z", diet_plan_meal_id: null }, { logged_at: "2026-12-16", diet_plan_meal_id: "a" }], [{ log_date: "2026-12-15" }, { log_date: "2026-12-16" }]);
  assert.deepEqual([...d].sort(), ["2026-12-15", "2026-12-16"]);
});
test("calories mangées : le repas du plan compte une fois coché, pas s'il est sauté", () => {
  const rows = [
    { logged_at: "2026-12-15", meal_slot: "breakfast", diet_plan_meal_id: "a", calories: 400 },
    { logged_at: "2026-12-15", meal_slot: "lunch", diet_plan_meal_id: "b", calories: 700 },
    { logged_at: "2026-12-15", meal_slot: "dinner", diet_plan_meal_id: "c", calories: 600 },
    { logged_at: "2026-12-15", meal_slot: "dinner", diet_plan_meal_id: null, calories: 300 },
  ];
  const eaten = eatenRows(rows, [{ log_date: "2026-12-15", meal_slot: "breakfast", status: "mange" }, { log_date: "2026-12-15", meal_slot: "lunch", status: "saute" }]);
  assert.deepEqual(eaten.map((r) => r.calories), [400, 300]);
});
