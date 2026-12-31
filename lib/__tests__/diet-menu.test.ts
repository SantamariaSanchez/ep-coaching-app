import test from "node:test";
import assert from "node:assert/strict";
import { buildMeal, buildMenu } from "../diet-menu";
import { checkFoodWatch } from "../food-watch-keywords";
import { estimateEnergy } from "../energy-needs";
import { computeMacroTargets } from "../coaching-knowledge";
import type { Food } from "../../utils/nutrition";
import type { DietType } from "../diet-models";

const all = ["omnivore", "vegetarien", "vegan", "pescetarien"], veg = ["omnivore", "vegetarien", "pescetarien"], fish = ["omnivore", "pescetarien"], meat = ["omnivore"];
const F = (name: string, k: number, p: number, c: number, f: number, tags: string[], allergens: string[] = []): Food => ({ id: name, name, category: null, calories_per_100: k, proteins_per_100: p, carbs_per_100: c, fats_per_100: f, diet_tags: tags, allergens });
// Valeurs réelles du catalogue de l'appli.
const foods: Food[] = [
  F("Skyr nature", 65, 11, 4, 0.2, veg, ["lactose"]), F("Fromage blanc 0%", 45, 8, 4, 0.1, veg, ["lactose"]), F("Yaourt soja nature", 56, 4.4, 5.5, 2, all, ["soja"]),
  F("Poulet blanc cuit", 165, 31, 0, 3.6, meat), F("Saumon cuit", 208, 20, 0, 13, fish, ["poisson"]), F("Dinde escalope", 135, 29, 0, 1.5, meat), F("Cabillaud cuit", 105, 23, 0, 1, fish, ["poisson"]),
  F("Tofu ferme", 76, 8.1, 1.9, 4.2, all, ["soja"]), F("Oeuf entier cuit", 155, 13, 1.1, 11, veg, ["oeuf"]), F("Tempeh", 192, 20, 9, 11, all, ["soja"]),
  F("Riz basmati cuit", 121, 2.5, 25, 0.4, all), F("Pomme de terre cuite", 87, 1.9, 20, 0.1, all), F("Pâtes complètes (cuites)", 149, 5.8, 29, 0.9, all, ["gluten"]),
  F("Haricots verts cuits", 31, 1.8, 7, 0.2, all), F("Brocoli cuit", 35, 2.4, 7.2, 0.4, all), F("Courgette cuite", 17, 1.1, 3.5, 0.2, all),
  F("Lentilles cuites", 116, 9, 20, 0.4, all), F("Pois chiches cuits", 164, 9, 27, 2.6, all), F("Haricots rouges cuits", 127, 8.7, 23, 0.5, all),
  F("Pain sans gluten", 250, 2, 50, 4, all), F("Graines de courge", 559, 30, 11, 49, all),
  F("Banane", 89, 1.1, 23, 0.3, all), F("Pomme", 52, 0.3, 14, 0.2, all), F("Kiwi", 61, 1.1, 15, 0.5, all),
  F("Amandes", 579, 21, 22, 50, all, ["fruits-a-coque"]), F("Beurre de cacahuète", 588, 25, 20, 50, all, ["arachide"]),
  F("Huile d'olive", 884, 0, 0, 100, all), F("Flocons d'avoine", 389, 17, 66, 7, all), F("Pain complet", 247, 9, 47, 2.5, all, ["gluten"]), F("Protéine de pois (poudre)", 380, 80, 5, 3.5, all),
];

const sum = (m: ReturnType<typeof buildMenu>) => m.reduce((a, i) => ({ k: a.k + (i.food.calories_per_100 * i.grams) / 100, p: a.p + (i.food.proteins_per_100 * i.grams) / 100 }), { k: 0, p: 0 });

test("menu : proche des calories et des protéines, pour chaque régime et plusieurs gabarits", () => {
  for (const diet of ["omnivore", "vegetarien", "vegan", "pescetarien"] as DietType[]) {
    for (const [weightKg, tdee] of [[52, 1850], [65, 2150], [80, 2500]]) {
      const targets = computeMacroTargets({ weightKg, tdee, phase: "maintenance" });
      for (const meals of [3, 4, 5]) for (let seed = 0; seed < 7; seed++) {
        const menu = buildMenu({ foods, targets, meals, diet, seed, allowed: () => true });
        const s = sum(menu);
        const label = `${diet} ${weightKg} kg ${meals} repas jour ${seed} : ${Math.round(s.k)}/${targets.calories} kcal, ${Math.round(s.p)}/${targets.proteins} g`;
        assert.ok(Math.abs(s.k - targets.calories) / targets.calories < 0.12, label);
        assert.ok(s.p / targets.proteins > (diet === "omnivore" || diet === "pescetarien" ? 0.85 : 0.75), label);
        assert.ok(menu.every((i) => i.food.diet_tags!.includes(diet)), label);
        assert.equal(new Set(menu.map((i) => i.slot)).size, meals);
      }
    }
  }
});

test("menu : une allergie n'est jamais proposée, et la journée change d'un jour à l'autre", () => {
  const targets = computeMacroTargets({ weightKg: 60, tdee: 2000, phase: "maintenance" });
  const noMilk = buildMenu({ foods, targets, meals: 4, diet: "omnivore", allowed: (f) => !f.allergens?.includes("lactose") });
  assert.ok(noMilk.length > 8 && noMilk.every((i) => !i.food.allergens?.includes("lactose")));
  const names = (seed: number) => buildMenu({ foods, targets, meals: 4, diet: "omnivore", seed, allowed: () => true }).map((i) => i.food.id).join();
  assert.notEqual(names(0), names(1));
});

test("dépense : null sans fiche complète, plus haute avec des pas", () => {
  assert.equal(estimateEnergy({ gender: "Femme", weight: 60, height: 0, age: 25 }), null);
  const still = estimateEnergy({ gender: "Femme", weight: 60, height: 165, age: 25 })!;
  assert.equal(Math.round(still.bmr), 1345);
  assert.ok(estimateEnergy({ gender: "Femme", weight: 60, height: 165, age: 25, stepsPerDay: 8000 })!.tdee > still.tdee);
});

test("un seul repas : à la taille de la journée, et une autre idée change le plat", () => {
  const targets = { calories: 2000, proteins: 120, carbs: 230, fats: 65 };
  for (const [slot, share] of [["breakfast", 0.25], ["lunch", 0.3], ["dinner", 0.3], ["afternoon", 0.15]] as const) {
    const meal = buildMeal({ foods, slot, targets, diet: "omnivore", allowed: () => true });
    assert.ok(meal.length >= 3 && meal.every((i) => i.slot === slot), slot);
    assert.ok(Math.abs(sum(meal).k - 2000 * share) / (2000 * share) < 0.3, `${slot} ${Math.round(sum(meal).k)} kcal`);
  }
  const plat = (seed: number) => buildMeal({ foods, slot: "lunch", targets: null, diet: "omnivore", seed, allowed: (f) => f.name !== "Poulet blanc cuit" })[0].food.name;
  assert.notEqual(plat(0), plat(1));
  assert.notEqual(plat(0), "Poulet blanc cuit");
});

// ── N'importe quel régime, n'importe quelle allergie (25/12/2026) ──

const without = (...allergens: string[]) => (f: Food) => checkFoodWatch({ ...f, allergens: f.allergens?.length ? f.allergens : null }, { allergens: allergens as never, dislikedKeywords: [], excludedCategoryKeywords: [], dietLabel: null, diet: null }).length === 0;

test("menu : une allergie, ou deux, laisse des protéines à midi et le soir et une journée complète", () => {
  const ALL = ["gluten", "lactose", "oeuf", "arachide", "fruits-a-coque", "soja", "poisson", "crustaces"];
  const cases = [...ALL.map((a) => [a]), ["gluten", "lactose"], ["lactose", "soja"], ["fruits-a-coque", "arachide"], ["gluten", "soja"], ["soja", "oeuf"]];
  for (const diet of ["omnivore", "vegetarien", "vegan", "pescetarien"] as DietType[]) {
    for (const allergies of cases) {
      for (const [weightKg, tdee, phase] of [[62, 2050, "deficit"], [62, 2050, "maintenance"], [85, 3000, "maintenance"]] as const) {
        const targets = computeMacroTargets({ weightKg, tdee, phase });
        for (const meals of [3, 4]) for (let seed = 0; seed < 4; seed++) {
          const allowed = without(...allergies);
          const menu = buildMenu({ foods, targets, meals, diet, seed, allowed });
          const s = sum(menu);
          const label = `${diet} sans ${allergies.join(" ni ")} ${weightKg} kg ${phase} ${meals} repas jour ${seed} : ${Math.round(s.k)}/${targets.calories} kcal, ${Math.round(s.p)}/${targets.proteins} g`;
          assert.ok(menu.every((i) => allowed(i.food)), label);
          assert.ok(Math.abs(s.k - targets.calories) / targets.calories < 0.16, label);
          assert.ok(s.p / targets.proteins > 0.75, label);
          for (const slot of ["lunch", "dinner"]) assert.ok(menu.filter((i) => i.slot === slot).reduce((a, i) => a + (i.food.proteins_per_100 * i.grams) / 100, 0) >= 8, `${label}, ${slot}`);
          assert.ok(menu.filter((i) => /Oeuf/.test(i.food.name)).length <= 2, label);
        }
      }
    }
  }
});

test("allergies : « bar » n'est pas « barre », « lait » n'est pas « laitue », et le pain sans gluten passe", () => {
  const hit = (name: string, a: string) => checkFoodWatch({ name, category: null }, { allergens: [a] as never, dislikedKeywords: [], excludedCategoryKeywords: [], dietLabel: null, diet: null }).length > 0;
  for (const [n, a] of [["Pain sans gluten", "gluten"], ["Laitue", "lactose"], ["Barre de céréales", "poisson"], ["Lait de coco", "lactose"], ["Boisson d'avoine", "lactose"], ["Noix de coco râpée", "fruits-a-coque"], ["Beurre de cacahuète", "lactose"]]) assert.ok(!hit(n, a), n);
  for (const [n, a] of [["Pain complet", "gluten"], ["Pâtes au beurre", "gluten"], ["Yaourts nature", "lactose"], ["Lait demi-écrémé", "lactose"], ["Bar grillé", "poisson"], ["Noix", "fruits-a-coque"], ["Amandes", "fruits-a-coque"], ["Biscuits", "gluten"], ["Gâteaux", "gluten"], ["Œufs durs", "oeuf"], ["Crevettes", "crustaces"]]) assert.ok(hit(n, a), n);
});
