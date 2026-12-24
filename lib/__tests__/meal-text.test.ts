import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMeal, splitMeal } from "../meal-text";
import type { Food } from "@/utils/nutrition";

const food = (name: string, category: string, kcal = 100): Food =>
  ({ id: name, name, category, calories_per_100: kcal, proteins_per_100: 10, carbs_per_100: 10, fats_per_100: 5, fibers_per_100: 1 }) as Food;
const foods = [
  food("Riz au lait", "Sucreries"), food("Riz blanc (cuit)", "Féculent"), food("Riz cantonais", "Fast food"), food("Galette de riz (nature)", "Snack"),
  food("Œuf entier", "Œufs"), food("Blanc d'œuf", "Œufs"), food("Oeuf de caille", "Oeufs"), food("Skyr nature", "Laitier"), food("Skyr (fiche diète)", "Laitier"),
  food("Poulet (blanc)", "Viande blanche"), food("Poulet basquaise", "Fast food"), food("Banane", "Fruit"), food("Banane plantain cuite", "Fruits"),
  food("Beurre de cacahuète", "Oléagineux"), food("Beurre", "Matière grasse"), food("Pain blanc", "Feculents"), food("Jambon blanc", "Viandes"), food("Lait demi-écrémé", "Laitier"), food("Avocat", "Matière grasse"),
];
const ctx = { planIds: new Set<string>(), recentIds: [], counts: new Map<string, number>() };
const run = (t: string, c = ctx) => parseMeal(t, foods, c, () => 100).map((i) => [i.food?.name ?? null, i.grams]);

test("phrase courante : pièces, grammes et pots", () => {
  assert.deepEqual(run("2 œufs, 100 g de riz et un skyr"), [["Œuf entier", 120], ["Riz blanc (cuit)", 100], ["Skyr nature", 150]]);
});
test("dictée sans ponctuation ni chiffres", () => {
  assert.deepEqual(run("ce matin j'ai mangé deux bananes et une cuillère à soupe de beurre de cacahuète"), [["Banane", 240], ["Beurre de cacahuète", 15]]);
});
test("quantité collée, à la fin, décimale, demi", () => {
  assert.deepEqual(run("150g de poulet, riz 200 g, un demi avocat, 0,5 banane"), [["Poulet (blanc)", 150], ["Riz blanc (cuit)", 200], ["Avocat", 75], ["Banane", 60]]);
});
test("contenants : tranches, verre, bol", () => {
  assert.deepEqual(run("2 tranches de pain, 2 tranches de jambon, un verre de lait, un bol de riz"), [["Pain blanc", 60], ["Jambon blanc", 80], ["Lait demi-écrémé", 200], ["Riz blanc (cuit)", 250]]);
});
test("ce qu'elle mange déjà passe avant l'aliment courant", () => {
  assert.equal(run("un skyr", { ...ctx, planIds: new Set(["Skyr (fiche diète)"]) })[0][0], "Skyr (fiche diète)");
});
test("sans quantité dite : quantité habituelle, marquée à vérifier ; inconnu gardé dans la liste", () => {
  const [a, b] = parseMeal("du poulet, xzqwk", foods, ctx, () => 130);
  assert.equal(a.grams, 130);
  assert.equal(a.sure, false);
  assert.equal(b.food, null);
  assert.equal(b.text, "xzqwk");
});
test("découpage", () => {
  assert.deepEqual(splitMeal("1,5 l de lait + pain"), ["1.5 l de lait", "pain"]);
});
