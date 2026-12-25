import test from "node:test";
import assert from "node:assert/strict";
import { firstDietMeals, FIRST_DIET_MEALS, priorityFirst } from "../first-plans";
import { APP_QUESTIONS, PRIORITY_QUESTIONS, visibleQuestions, type Answers } from "../onboarding-questions";
import type { Food } from "../../utils/nutrition";

const all = ["omnivore", "vegetarien", "vegan", "pescetarien"], veg = ["omnivore", "vegetarien", "pescetarien"], meat = ["omnivore"];
const F = (name: string, k: number, p: number, c: number, f: number, tags: string[], allergens: string[] = []): Food => ({ id: name, name, category: null, calories_per_100: k, proteins_per_100: p, carbs_per_100: c, fats_per_100: f, diet_tags: tags, allergens });
const foods: Food[] = [
  F("Skyr nature", 65, 11, 4, 0.2, veg, ["lactose"]), F("Yaourt soja nature", 56, 4.4, 5.5, 2, all, ["soja"]), F("Poulet blanc cuit", 165, 31, 0, 3.6, meat),
  F("Tofu ferme", 76, 8.1, 1.9, 4.2, all, ["soja"]), F("Tempeh", 192, 20, 9, 11, all, ["soja"]), F("Oeuf entier cuit", 155, 13, 1.1, 11, veg, ["oeuf"]),
  F("Riz basmati cuit", 121, 2.5, 25, 0.4, all), F("Pomme de terre cuite", 87, 1.9, 20, 0.1, all), F("Lentilles cuites", 116, 9, 20, 0.4, all), F("Pois chiches cuits", 164, 9, 27, 2.6, all),
  F("Haricots verts cuits", 31, 1.8, 7, 0.2, all), F("Brocoli cuit", 35, 2.4, 7.2, 0.4, all), F("Banane", 89, 1.1, 23, 0.3, all), F("Pomme", 52, 0.3, 14, 0.2, all), F("Kiwi", 61, 1.1, 15, 0.5, all),
  F("Amandes", 579, 21, 22, 50, all, ["fruits-a-coque"]), F("Graines de courge", 559, 30, 11, 49, all), F("Huile d'olive", 884, 0, 0, 100, all), F("Flocons d'avoine", 389, 17, 66, 7, all), F("Protéine de pois (poudre)", 380, 80, 5, 3.5, all),
];
const targets = { calories: 1970, proteins: 110, carbs: 244, fats: 61 };

test("premiers repas : une végane allergique aux fruits à coque a 4 repas sans viande, œuf, laitage ni amandes", () => {
  const meals = firstDietMeals({ foods, targets, diet: "vegan", allergens: ["fruits-a-coque"], meals: FIRST_DIET_MEALS });
  assert.equal(new Set(meals.map((m) => m.meal_slot)).size, FIRST_DIET_MEALS);
  for (const m of meals) {
    const f = foods.find((x) => x.id === m.food_id)!;
    assert.ok(f.diet_tags!.includes("vegan"), f.name);
    assert.ok(!f.allergens!.includes("fruits-a-coque"), f.name);
    assert.ok(m.quantity_g > 0 && Number.isInteger(m.quantity_g));
  }
  const kcal = meals.reduce((a, m) => a + (Number(foods.find((x) => x.id === m.food_id)!.calories_per_100) * m.quantity_g) / 100, 0);
  assert.ok(Math.abs(kcal - targets.calories) / targets.calories < 0.03, String(Math.round(kcal)));
});

test("un plan à suivre : son régime est demandé avant la fin, une seule fois", () => {
  const ids = (a: Answers) => [visibleQuestions(APP_QUESTIONS, a), visibleQuestions(PRIORITY_QUESTIONS, a)].map((l) => l.filter((q) => q.id === "assiette").length);
  assert.deepEqual(ids({ nourriture: "plan" }), [1, 0]);
  assert.deepEqual(ids({ nourriture: "calories" }), [0, 1]);
  assert.deepEqual(ids({}), [0, 1]);
});

test("ses muscles en priorité ouvrent la semaine, dans le même ordre", () => {
  const d = (label: string, ...groups: string[]) => ({ label, exercises: groups.map((muscle_group) => ({ muscle_group })) });
  const week = [d("Push", "Pectoraux", "Épaules"), d("Pull", "Dos"), d("Legs", "Quadriceps", "Fessiers"), d("Upper", "Dos"), d("Lower", "Fessiers")];
  assert.deepEqual(priorityFirst(week, ["Fessiers"]).map((x) => x.label), ["Legs", "Upper", "Lower", "Push", "Pull"]);
  assert.equal(priorityFirst(week, ["Épaules"]), week);
  assert.equal(priorityFirst(week, []), week);
  assert.equal(priorityFirst(week, ["Mollets"]), week);
});
