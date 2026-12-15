import { test } from "node:test";
import assert from "node:assert/strict";
import { validateRecipeDraft } from "../recipe-validation";
import { macrosToKcal } from "../coaching-knowledge";

const base = {
  name: "  Bowl poulet riz  ",
  meal: "dejeuner" as const,
  diet: ["omnivore" as const],
  phases: ["maintenance" as const],
  season: [],
  temp: "chaud" as const,
  texture: [],
  price: 1 as const,
  region: "France",
  prep_minutes: 20,
  kcal: 0,
  protein: 40,
  carbs: 60,
  fat: 12,
  allergens: [],
  ingredients: ["150 g de poulet", " ", "80 g de riz"],
  steps: ["Cuire le riz"],
  tip: "",
};

test("macrosToKcal applique 4/4/9", () => {
  assert.equal(macrosToKcal({ protein: 40, carbs: 60, fat: 12 }), 508);
});

test("calories vides : calculées depuis les macros", () => {
  const r = validateRecipeDraft(base);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.value.kcal, 508);
  assert.equal(r.kcalComputed, true);
  assert.equal(r.value.name, "Bowl poulet riz");
  assert.deepEqual(r.value.ingredients, ["150 g de poulet", "80 g de riz"]);
  assert.deepEqual(r.value.season, ["toute-saison"]);
});

test("calories proches des macros : acceptées telles quelles", () => {
  const r = validateRecipeDraft({ ...base, kcal: 530 });
  assert.ok(r.ok && r.value.kcal === 530 && !r.kcalComputed);
});

test("calories sans rapport avec les macros : refusées avec le bon chiffre", () => {
  const r = validateRecipeDraft({ ...base, kcal: 200 });
  assert.ok(!r.ok);
  if (r.ok) return;
  assert.match(r.error, /508 kcal/);
});

test("recette du créateur de repas : calories de la base d'aliments acceptées", () => {
  const r = validateRecipeDraft({ ...base, kcal: 400 }, { kcalFromCatalog: true });
  assert.ok(r.ok && r.value.kcal === 400);
});

test("valeurs négatives ou absurdes ramenées à des bornes", () => {
  const r = validateRecipeDraft({ ...base, protein: -5, fat: 99999, prep_minutes: -3, kcal: 0 });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.value.protein, 0);
  assert.equal(r.value.fat, 1000);
  assert.ok(r.value.prep_minutes >= 1);
});

test("valeurs hors liste filtrées, champs requis vérifiés", () => {
  const r = validateRecipeDraft({
    ...base,
    diet: ["omnivore", "carnivore" as never],
    allergens: ["gluten", "inconnu" as never, "gluten"],
  });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(r.value.diet, ["omnivore"]);
  assert.deepEqual(r.value.allergens, ["gluten"]);
  assert.ok(!validateRecipeDraft({ ...base, name: "  " }).ok);
  assert.ok(!validateRecipeDraft({ ...base, ingredients: ["  "] }).ok);
  assert.ok(!validateRecipeDraft({ ...base, diet: [] }).ok);
  assert.ok(!validateRecipeDraft({ ...base, meal: "brunch" as never }).ok);
});
