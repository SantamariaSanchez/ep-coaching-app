import { test } from "node:test";
import assert from "node:assert/strict";
import { parseIngredientLine, matchFood, computeRecipeNutrition, nutritionSource } from "../recipe-nutrition";

const F = (id: string, name: string, k: number, p: number, c: number, f: number) => ({
  id, name, calories_per_100: k, proteins_per_100: p, carbs_per_100: c, fats_per_100: f,
});
const FOODS = [
  F("poulet", "Blanc de poulet", 110, 23, 0, 2),
  F("riz", "Riz basmati cuit", 130, 3, 28, 0),
  F("riz-cru", "Riz basmati cru", 350, 8, 78, 1),
  F("huile", "Huile d'olive", 900, 0, 0, 100),
  F("oeuf", "Oeuf entier", 145, 12.5, 0.5, 10),
];

test("quantité en tête, en fin, en kg ; pas de grammes → indéfini", () => {
  assert.deepEqual(parseIngredientLine("120g de blanc de poulet"), { grams: 120, name: "de blanc de poulet" });
  assert.deepEqual(parseIngredientLine("Riz basmati cuit 150 g"), { grams: 150, name: "Riz basmati cuit" });
  assert.equal(parseIngredientLine("1,5 kg de riz").grams, 1500);
  assert.equal(parseIngredientLine("2 oeufs").grams, undefined);
  assert.equal(parseIngredientLine("1 c. à s. d'huile").grams, undefined);
});

test("correspondance prudente : exacte, début, mots ; le plus générique gagne", () => {
  assert.equal(matchFood("de blanc de poulet", FOODS)?.id, "poulet");
  assert.equal(matchFood("huile d'olive", FOODS)?.id, "huile");
  assert.equal(matchFood("riz basmati cuit", FOODS)?.id, "riz");
  assert.equal(matchFood("saumon", FOODS), null);
});

test("total pour 1 portion, lignes non comptées listées, aliments réels seulement si complet", () => {
  const r = computeRecipeNutrition(["200g de blanc de poulet", "300g riz basmati cuit", "", "10 g d'huile d'olive"], FOODS, 2);
  assert.equal(r.complete, true);
  // 220+390+90 = 700 kcal / 2
  assert.equal(r.perPortion.kcal, 350);
  assert.equal(r.perPortion.protein, Math.round((46 + 9) / 2));
  assert.deepEqual(r.foodsUsed, [
    { food_id: "poulet", grams: 100 },
    { food_id: "riz", grams: 150 },
    { food_id: "huile", grams: 5 },
  ]);

  const partial = computeRecipeNutrition(["100g blanc de poulet", "2 oeufs", "50g de saumon"], FOODS);
  assert.equal(partial.complete, false);
  assert.equal(partial.foodsUsed, null);
  assert.equal(partial.perPortion.kcal, 110);
  assert.deepEqual(partial.lines.map((l) => l.status), ["ok", "sans-quantite", "aliment-inconnu"]);
});

test("provenance des valeurs", () => {
  assert.equal(nutritionSource({ isCommunity: true, foodsUsed: [{}] }), "ingredients");
  assert.equal(nutritionSource({ isCommunity: true, foodsUsed: null }), "auteur");
  assert.equal(nutritionSource({ isCommunity: false, foodsUsed: null }), "coach");
});

import { applySwaps, totalsOf } from "../recipe-nutrition";

test("remplacement : seule la ligne choisie change, total recalculé, aliment inconnu → null", () => {
  const base = [{ food_id: "poulet", grams: 100 }, { food_id: "riz", grams: 150 }];
  const swapped = applySwaps(base, { 1: { food_id: "riz-cru", grams: 55 } });
  assert.deepEqual(swapped, [{ food_id: "poulet", grams: 100 }, { food_id: "riz-cru", grams: 55 }]);
  assert.equal(base[1].food_id, "riz");
  assert.equal(totalsOf(base, FOODS)?.kcal, 110 + 195);
  assert.equal(totalsOf(swapped, FOODS)?.kcal, Math.round(110 + 192.5));
  assert.equal(totalsOf([{ food_id: "inconnu", grams: 10 }], FOODS), null);
});
