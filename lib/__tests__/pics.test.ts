import { existsSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { foodPic, mealPic, musclePic, picStyle, recipePic, recipeTitle, sessionPic } from "../pics";
import { RECIPES } from "../recipes-data";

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
  // Une vegan ne voit ni poulet, ni saumon, ni œuf, ni croissant ; une végétarienne ni viande ni poisson.
  for (const slot of ["Petit-déjeuner", "Déjeuner", "Collation", "Dîner", null]) {
    assert.ok(!["petitdej", "dejeuner", "diner", "bol"].includes(mealPic(slot, null, "vegan")), String(slot));
    assert.ok(!["dejeuner", "diner"].includes(mealPic(slot, null, "vegetarien")), String(slot));
    assert.notEqual(mealPic(slot, null, "pescetarien"), "dejeuner");
    assert.equal(mealPic(slot, null, "omnivore"), mealPic(slot));
  }
});

test("la carte de séance montre un objet du bon étage", () => {
  assert.equal(sessionPic("Haut du corps", ["Quadriceps", "Dos"]), "haltere");
  assert.equal(sessionPic("Séance A", ["Quadriceps", "Fessiers", "Dos"]), "kettlebell");
  assert.equal(sessionPic(null, []), "haltere");
});

test("recette : l'image vient de l'assiette, jamais de viande sur une recette sans viande", () => {
  assert.equal(recipePic("Tarte aux poireaux sans pâte", "diner", ["vegetarien"]), "legume");
  assert.equal(recipePic("Curry de pois chiches et lait de coco", "diner", ["vegan"]), "riz");
  assert.equal(recipePic("Truite meunière aux amandes", "diner", ["pescetarien"]), "poisson");
  assert.equal(recipePic("Tagine de poulet, abricots secs et amandes", "diner", ["omnivore"]), "poulet");
  assert.equal(recipePic("Tarte au citron meringuée, version allégée", "dessert", ["vegetarien"]), "tiramisu");
  assert.equal(recipePic("Bœuf haché maigre, riz et brocoli (le classique masse)", "dejeuner", ["omnivore"]), "boeuf");
  for (const r of RECIPES) {
    const pic = recipePic(r.name, r.meal, r.diet);
    if (r.diet.includes("vegan") || r.diet.includes("vegetarien")) assert.ok(!["poulet", "boeuf", "burger", "poisson", "sushi", "dejeuner", "diner"].includes(pic), `${r.name} : ${pic}`);
    assert.ok(recipeTitle(r.name).length > 3, r.name);
  }
  assert.equal(recipeTitle("Riz blanc, banane et miel : pré-training glucides rapides"), "Riz blanc, banane et miel");
  assert.equal(recipeTitle("Mug cake protéiné chocolat (2 minutes au micro-ondes)"), "Mug cake protéiné chocolat");
});
