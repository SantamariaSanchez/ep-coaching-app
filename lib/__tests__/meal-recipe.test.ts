import test from "node:test";
import assert from "node:assert/strict";
import { mealRecipe, recipeName, recipeSteps, recipeTags } from "../meal-recipe";
import type { Food } from "../../utils/nutrition";

const F = (name: string, category: string, [k, p, c, f]: number[], tags = ["omnivore"], allergens: string[] = []): Food =>
  ({ id: name, name, category, calories_per_100: k, proteins_per_100: p, carbs_per_100: c, fats_per_100: f, diet_tags: tags, allergens });
const ALL = ["omnivore", "pescetarien", "vegetarien", "vegan"], VEG = ["omnivore", "pescetarien", "vegetarien"];
const poulet = F("Poulet blanc cuit", "Viandes", [165, 31, 0, 3.6]);
const riz = F("Riz basmati cuit", "Feculents", [121, 2.5, 25, 0.4], ALL);
const brocoli = F("Brocoli cuit", "Legumes", [35, 2.4, 7.2, 0.4], ALL);
const huile = F("Huile d'olive", "Matieres grasses", [884, 0, 0, 100], ALL);
const skyr = F("Skyr nature", "Laitiers", [65, 11, 4, 0.2], VEG, ["lactose"]);
const avoine = F("Flocons d'avoine", "Cereales", [389, 17, 66, 7], ALL, ["gluten"]);
const banane = F("Banane", "Fruits", [89, 1.1, 23, 0.3], ALL);
const plat = [[huile, 10], [riz, 180], [brocoli, 150], [poulet, 130]].map(([food, grams]) => ({ food: food as Food, grams: grams as number }));

test("le nom dit les 3 aliments du repas, sans l'huile ni « cuit »", () => {
  assert.equal(recipeName(plat), "Poulet, riz basmati et brocoli");
  assert.equal(recipeName([{ food: huile, grams: 10 }]), "Huile d'olive");
  assert.equal(recipeName([]), "");
});

test("les étapes suivent la cuisson de chaque aliment", () => {
  assert.deepEqual(recipeSteps(plat), [
    "Fais cuire : riz basmati.", "À la poêle, bien cuit à cœur : poulet.", "À la vapeur ou à la poêle, 5 à 8 minutes : brocoli.", "Un filet au moment de servir : huile d'olive.",
  ]);
  assert.deepEqual(recipeSteps([{ food: skyr, grams: 200 }, { food: avoine, grams: 50 }, { food: banane, grams: 130 }]), ["Mélange dans un bol : skyr, flocons d'avoine et banane."]);
});

test("un régime n'est promis que si tous les aliments le permettent", () => {
  assert.deepEqual(recipeTags(plat).diet, ["omnivore"]);
  assert.deepEqual(recipeTags([{ food: skyr, grams: 1 }, { food: avoine, grams: 1 }]), { diet: ["omnivore", "pescetarien", "vegetarien"], allergens: ["lactose", "gluten"] });
  assert.deepEqual(recipeTags([{ food: { ...riz, diet_tags: null }, grams: 1 }]).diet, ["omnivore"]);
});

test("les valeurs sont la somme des aliments", () => {
  const r = mealRecipe(plat);
  assert.equal(r.kcal, Math.round(165 * 1.3 + 121 * 1.8 + 35 * 1.5 + 884 * 0.1));
  assert.equal(r.minutes, 20);
});
