import { test } from "node:test";
import assert from "node:assert/strict";
import { scaleIngredient, clampPortions } from "../recipe-portions";

test("grammes et millilitres multipliés et arrondis", () => {
  assert.equal(scaleIngredient("120g de poulet", 2), "240g de poulet");
  assert.equal(scaleIngredient("200ml de lait", 3), "600ml de lait");
  assert.equal(scaleIngredient("90g de pâtes complètes (crues)", 3), "270g de pâtes complètes (crues)");
  assert.equal(scaleIngredient("7g de chia", 3), "20g de chia");
});

test("pièces et cuillères en quarts", () => {
  assert.equal(scaleIngredient("1 oignon", 2), "2 oignon");
  assert.equal(scaleIngredient("1/2 poivron", 3), "1 1/2 poivron");
  assert.equal(scaleIngredient("1 c. à café de miel", 2), "2 c. à café de miel");
  assert.equal(scaleIngredient("1,5 banane", 2), "3 banane");
});

test("sans quantité en tête : inchangé", () => {
  assert.equal(scaleIngredient("Sel, poivre", 4), "Sel, poivre");
  assert.equal(scaleIngredient("1 pâte à pizza fine", 1), "1 pâte à pizza fine");
});

test("bornes des portions", () => {
  assert.equal(clampPortions(0), 1);
  assert.equal(clampPortions(20), 8);
  assert.equal(clampPortions(2.4), 2);
  assert.equal(clampPortions(NaN), 1);
});
