import { test } from "node:test";
import assert from "node:assert/strict";
import { isMealSentence, parseMeal, splitMeal } from "../meal-text";
import { DISHES } from "../meal-dishes";
import { usualPortion } from "../diet-day";
import { searchFoods, similarFoods } from "../nutrition-engine";
import type { Food } from "@/utils/nutrition";

const food = (name: string, category: string, kcal = 100): Food =>
  ({ id: name, name, category, calories_per_100: kcal, proteins_per_100: 10, carbs_per_100: 10, fats_per_100: 5, fibers_per_100: 1 }) as Food;
const foods = [
  food("Riz au lait", "Sucreries"), food("Riz blanc (cuit)", "Féculent"), food("Riz cantonais", "Fast food"), food("Galette de riz (nature)", "Snack"),
  food("Œuf entier", "Œufs"), food("Blanc d'œuf", "Œufs"), food("Oeuf de caille", "Oeufs"), food("Skyr nature", "Laitier"), food("Skyr (fiche diète)", "Laitier"),
  food("Poulet (blanc)", "Viande blanche"), food("Poulet basquaise", "Fast food"), food("Banane", "Fruit"), food("Banane plantain cuite", "Fruits"),
  food("Beurre de cacahuète", "Oléagineux"), food("Beurre", "Matière grasse"), food("Pain blanc", "Feculents"), food("Jambon blanc", "Viandes"), food("Lait demi-écrémé", "Laitier"), food("Avocat", "Matière grasse"),
  food("Pizza margherita", "Fast food"), food("Pâte à pizza crue", "Feculents"), food("Tiramisu", "Sucreries"), food("Tarte aux pommes", "Sucreries"), food("Pomme", "Fruits"), food("Ramen (soupe)", "Fast food"), food("Glace vanille", "Sucreries"),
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
test("un plat pèse un plat : la phrase du site compte une vraie pizza", () => {
  assert.deepEqual(run("une pizza et un tiramisu"), [["Pizza margherita", 350], ["Tiramisu", 120]]);
  assert.deepEqual(run("une demi pizza, 2 parts de pizza, 200 g de pizza"), [["Pizza margherita", 175], ["Pizza margherita", 120], ["Pizza margherita", 200]]);
  assert.deepEqual(run("une part de tarte aux pommes, une pomme, un bol de ramen, un bol de skyr, 2 boules de glace"), [["Tarte aux pommes", 120], ["Pomme", 150], ["Ramen (soupe)", 500], ["Skyr nature", 250], ["Glace vanille", 100]]);
});
test("découpage", () => {
  assert.deepEqual(splitMeal("1,5 l de lait + pain"), ["1.5 l de lait", "pain"]);
});

// Vraies phrases de tous les jours (25/12/2026), avec les noms de la base.
const real = [
  food("Boeuf braisé", "Viandes", 218), food("Beurre de cacahuète", "Oléagineux", 588), food("Sauce tomate", "Sauces", 35), food("Riz blanc (cuit)", "Féculent", 130), food("Café noir", "Boissons", 1),
  food("Lait demi-écrémé", "Laitier", 46), food("Lait d'avoine", "Boissons", 47), food("Dattes", "Fruit séché", 277), food("Salade verte", "Legumes", 15), food("Poulet blanc cuit", "Viandes", 165), food("Sauce caesar", "Sauces", 430),
  food("Parmesan", "Laitier", 431), food("Pain blanc", "Feculents", 265), food("Emmental", "Laitier", 382), food("Brie", "Laitiers", 334), food("Pâtes blanches (cuites)", "Féculent", 157), food("Pâte brisée crue", "Feculents", 450),
  food("Fromage frais à tartiner", "Laitiers", 250), food("Riz au lait", "Sucreries", 147), food("Burger végétarien (fast food)", "Fast food", 220), food("Ramen (soupe)", "Fast food", 95), food("Banane", "Fruit", 89), food("Skyr nature", "Laitier", 65),
  food("Whey protéine (nature)", "Protéine poudre", 380), food("Céréales muesli complètes", "Feculents", 355), food("Vin rouge", "Boissons", 85), food("Granola", "Cereales", 450), food("Baguette tradition", "Feculents", 272), food("Beurre", "Matière grasse", 745),
];
const say = (t: string, fits?: (f: Food) => boolean) => parseMeal(t, real, ctx, usualPortion, fits).map((i) => [i.food?.name ?? null, i.grams]);

test("un plat s'ouvre en ses aliments, et le riz dit ne compte pas 2 fois", () => {
  assert.deepEqual(say("mafé"), [["Boeuf braisé", 120], ["Beurre de cacahuète", 30], ["Sauce tomate", 60], ["Riz blanc (cuit)", 180]]);
  assert.deepEqual(say("un mafé avec 100 g de riz").at(-1), ["Riz blanc (cuit)", 100]);
  assert.equal(say("un mafé avec 100 g de riz").filter(([n]) => n === "Riz blanc (cuit)").length, 1);
  assert.equal(say("390 g de mafé").reduce((t, [, g]) => t + Number(g), 0), 390);
  assert.deepEqual(say("salade césar").map(([n]) => n), ["Salade verte", "Poulet blanc cuit", "Sauce caesar", "Parmesan", "Pain blanc"]);
});
test("un plat suit son régime : la viande s'enlève, le lait devient végétal", () => {
  const vegan = (f: Food) => !/Boeuf|Poulet|Lait demi|Parmesan/.test(f.name);
  assert.deepEqual(say("mafé", vegan).map(([n]) => n), ["Beurre de cacahuète", "Sauce tomate", "Riz blanc (cuit)"]);
  assert.deepEqual(say("un latte", vegan), [["Lait d'avoine", 200], ["Café noir", 40]]);
});
test("jamais un aliment qui n'a rien à voir", () => {
  assert.deepEqual(say("rien"), [[null, 0]]);
  assert.deepEqual(say("lait de riz"), [[null, 0]]);
  assert.deepEqual(say("fromage vegan"), [[null, 0]]);
  assert.deepEqual(say("bannane"), [["Banane", 120]]);
  assert.deepEqual(say("fromage frais"), [["Fromage frais à tartiner", 30]]);
});
test("quantités courantes selon l'aliment, pas 100 g de tout", () => {
  assert.deepEqual(say("un bol de céréales, un verre de vin, tranche de brie, du granola, du fromage"), [["Céréales muesli complètes", 50], ["Vin rouge", 125], ["Brie", 25], ["Granola", 50], ["Emmental", 30]]);
  assert.deepEqual(say("tartine de beurre"), [["Baguette tradition", 60], ["Beurre", 10]]);
  assert.deepEqual(say("100 g de pâtes crues"), [["Pâtes blanches (cuites)", 226]]);
  assert.deepEqual(say("200g skyr 30g whey 1 banane"), [["Skyr nature", 200], ["Whey protéine (nature)", 30], ["Banane", 120]]);
});
test("un plat tapé seul se lit comme une phrase, un aliment reste une recherche", () => {
  assert.equal(isMealSentence("Mafé"), true);
  assert.equal(isMealSentence("poulet"), false);
  assert.equal(isMealSentence("2 œufs"), true);
});
test("plats : noms écrits comme le texte est lu, sans doublon", () => {
  const seen = new Set<string>();
  for (const d of DISHES) {
    assert.match(d.words, /^[a-z ]+$/, d.words);
    assert.ok(!seen.has(d.words), d.words);
    seen.add(d.words);
    assert.ok(d.parts.length > 0 && d.parts.every(([, g]) => g > 0));
  }
});
test("un doublon de la base ne se propose pas 2 fois", () => {
  const twins = [food("Riz blanc (cuit)", "Féculent", 130), food("Riz blanc cuit", "Feculents", 130), food("Riz basmati (cuit)", "Féculent", 121), food("Veau (escalope)", "Viande blanche", 112), food("Veau escalope", "Viandes", 109)];
  assert.deepEqual(searchFoods(twins, "riz", ctx).length, 2);
  assert.deepEqual(searchFoods(twins, "veau", ctx).length, 1);
  assert.deepEqual(similarFoods(twins[0], 100, twins).map((s) => s.food.name), ["Riz basmati (cuit)"]);
});
