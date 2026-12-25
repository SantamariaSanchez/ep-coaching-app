import { existsSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { foodPic, mealPic, musclePic, picStyle, sessionPic } from "../pics";

test("place l'image dans la bonne case de sa planche", () => {
  assert.equal(picStyle("haltere").backgroundPosition, "0.000% 0.000%");
  assert.equal(picStyle("gourde").backgroundPosition, "100.000% 100.000%");
  assert.equal(picStyle("epaules").backgroundSize, "300% 300%");
  assert.equal(picStyle("epaules").backgroundPosition, "50.000% 50.000%");
});

test("chaque planche existe", () => {
  for (const n of ["haltere", "oeuf", "petitdej", "dos", "triceps", "pizza"] as const) {
    const url = picStyle(n).backgroundImage.slice(4, -1);
    assert.ok(existsSync(`public${url}`), url);
  }
});

test("reconnaît un aliment à son nom, puis à sa catégorie", () => {
  assert.equal(foodPic("Œuf entier", "Oeufs"), "oeuf");
  assert.equal(foodPic("Pâtes complètes cuites", "Feculents"), "pates");
  assert.equal(foodPic("Riz basmati", "Feculents"), "riz");
  assert.equal(foodPic("Beurre de cacahuète", "Oleagineux"), "noix");
  assert.equal(foodPic("Skyr nature", "Laitiers"), "laitage");
  assert.equal(foodPic("Courgette", "Legumes"), "legume");
  assert.equal(foodPic("Lentilles", "Légumineuse"), "bol");
  assert.equal(foodPic("Arepa de maïs sucrée au miel", null), "pain");
  assert.equal(foodPic("Pizza margherita", "Fast food"), "pizza");
  assert.equal(foodPic("Pancake nature", "Sucreries"), "pancakes");
  assert.equal(foodPic("Tarte aux pommes", "Sucreries"), "tiramisu");
  assert.equal(foodPic("Glace vanille", "Sucreries"), "cornet");
  assert.equal(foodPic("Machin", null), "bol");
});

test("montre le bon muscle", () => {
  assert.equal(musclePic("Ischio-jambiers"), "ischios");
  assert.equal(musclePic("Épaules"), "epaules");
  assert.equal(musclePic("Triceps"), "triceps");
  assert.equal(musclePic("Avant-bras"), "avantbras");
  assert.equal(musclePic("Full Body / Cardio"), "basket");
  assert.equal(musclePic(null), "haltere");
});

test("montre le bon repas", () => {
  assert.equal(mealPic("Petit-déjeuner"), "petitdej");
  assert.equal(mealPic("Déjeuner"), "dejeuner");
  assert.equal(mealPic("Collation après-midi"), "collation");
  assert.equal(mealPic("Repas 3", "19:45"), "diner");
});

test("la carte de séance montre un objet du bon étage", () => {
  assert.equal(sessionPic("Haut du corps", ["Quadriceps", "Dos"]), "haltere");
  assert.equal(sessionPic("Séance A", ["Quadriceps", "Fessiers", "Dos"]), "kettlebell");
  assert.equal(sessionPic(null, []), "haltere");
});
