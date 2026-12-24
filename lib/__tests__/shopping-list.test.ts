import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregatePlan } from "@/lib/diet-day";
import { cleanCart, habitsList } from "@/lib/shopping-list";
import type { DietPlanWithMeals, FoodLogWithFood } from "@/utils/nutrition";

const food = (id: string, category = "Feculents") => ({ id, name: id, category, calories_per_100: 100, proteins_per_100: 0, carbs_per_100: 0, fats_per_100: 0 });
const meal = (id: string, slot: string, g: number) => ({ id: `${slot}-${id}`, meal_slot: slot, quantity_g: g, variant_group: 1, day_of_week: null, foods: food(id) });
const plan = { id: "p", mode: "fixed", structure: "daily", diet_plan_meals: [meal("riz", "lunch", 100), meal("riz", "dinner", 50), meal("oeufs", "dinner", 120)] } as unknown as DietPlanWithMeals;

test("courses pour un seul repas : seulement ses aliments, ses quantités", () => {
  const all = aggregatePlan(plan, "2026-12-24", 7);
  assert.equal(all.find((l) => l.foodId === "riz")!.grams, 1050);
  const dinner = aggregatePlan(plan, "2026-12-24", 1, undefined, "dinner");
  assert.deepEqual(dinner.map((l) => [l.foodId, l.grams]).sort(), [["oeufs", 120], ["riz", 50]]);
});

test("sans plan : ce qui est mangé au moins 2 fois dans la semaine", () => {
  const log = (id: string, d: string) => ({ food_id: id, foods: food(id), quantity_g: 100, logged_at: d }) as unknown as FoodLogWithFood;
  const list = habitsList([log("riz", "2026-12-23"), log("riz", "2026-12-22"), log("gâteau", "2026-12-22"), log("pain", "2026-12-01"), log("pain", "2026-12-02")], "2026-12-24");
  assert.deepEqual(list.map((x) => [x.name, x.totalGrams]), [["riz", 200]]);
});

test("les cases cochées tiennent 3 jours, puis la liste repart propre", () => {
  const cart = { planKey: "p", days: 3, slot: "dinner", checked: ["riz", "mine:éponge"], extra: ["éponge", "sel"], on: "2026-12-23" };
  assert.deepEqual(cleanCart(cart, "p", "2026-12-24").checked, ["riz", "mine:éponge"]);
  const later = cleanCart(cart, "p", "2026-12-30");
  assert.deepEqual([later.checked, later.extra, later.days, later.slot], [[], ["sel"], 3, "dinner"]);
  // Un nouveau plan : on garde ce qu'on a ajouté soi-même, pas les cases du plan d'avant.
  const other = cleanCart(cart, "autre", "2026-12-24");
  assert.deepEqual([other.checked, other.slot], [["mine:éponge"], null]);
  assert.equal(cleanCart("cassé", "p", "2026-12-24").days, 7);
});
