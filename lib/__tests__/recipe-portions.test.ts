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
  assert.equal(scaleIngredient("1 oignon", 2), "2 oignons");
  assert.equal(scaleIngredient("1/2 poivron", 3), "1 1/2 poivron");
  assert.equal(scaleIngredient("1 c. à café de miel", 2), "2 c. à café de miel");
  assert.equal(scaleIngredient("1,5 banane", 2), "3 bananes");
});

test("à partir de 2, le nom et son adjectif s'accordent, pas la suite", () => {
  assert.equal(scaleIngredient("1 pomme", 5), "5 pommes");
  assert.equal(scaleIngredient("1 pomme râpée", 2), "2 pommes râpées");
  assert.equal(scaleIngredient("1 tranche de pain complet", 4), "4 tranches de pain complet");
  assert.equal(scaleIngredient("1 fruit de la passion", 2), "2 fruits de la passion");
  assert.equal(scaleIngredient("1 poireau", 3), "3 poireaux");
  assert.equal(scaleIngredient("2 œufs", 3), "6 œufs");
  assert.equal(scaleIngredient("1/2 avocat", 3), "1 1/2 avocat");
  assert.equal(scaleIngredient("1 c. à soupe d'huile", 4), "4 c. à soupe d'huile");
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
