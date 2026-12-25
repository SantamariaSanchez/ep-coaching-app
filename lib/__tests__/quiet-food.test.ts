import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { EMPTY_SETUP, showsCycle } from "@/lib/app-setup";

// Une personne qui signale une relation compliquée à la nourriture ne voit de
// calories nulle part. Un écran de membre qui écrit « kcal » lit useQuietFood.
const DIRS = ["components/nutrition", "components/recipes", "components/diet-builder", "components/client", "components/checkin"];
const ALSO = ["components/ui/ClientBilanView.tsx", "components/ui/BilanProgressView.tsx", "components/ui/CheckinForm.tsx"];
/** Pas de chiffre montré à la membre concernée, et pourquoi. */
const FINE: Record<string, string> = {
  "components/nutrition/KcalRing.tsx": "affiché seulement par DietToday, qui le lit",
  "components/nutrition/NutritionTracker.tsx": "calcule, n'affiche rien",
  "components/recipes/RecipeForm.tsx": "ce qu'elle écrit pour sa propre recette",
  "components/diet-builder/NewFoodSheet.tsx": "ce qu'elle recopie de l'étiquette",
  "components/client/home/VitalRings.tsx": "coupé par nutritionHabits (tracking-profile)",
};

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : []));
}

test("aucun écran repas n'oublie le mode sans chiffres", () => {
  const missing = [...DIRS.flatMap(files), ...ALSO].filter((f) => {
    const code = readFileSync(f, "utf8").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    return /kcal/i.test(code) && !code.includes("useQuietFood()") && !FINE[f];
  });
  assert.deepEqual(missing, []);
});

test("le réglage est posé autour de toute l'appli, pas page par page", () => {
  assert.match(readFileSync("app/dashboard/layout.tsx", "utf8"), /<QuietFoodProvider quiet=\{eatingSafetyLevel\(eating\) === "stop"\}[ >]/);
});

test("enceinte ou jeune maman : le cycle seulement si elle le demande", () => {
  const her = { ...EMPTY_SETUP, answers: { pratique: ["musculation", "maternite"] } };
  assert.equal(showsCycle(EMPTY_SETUP, "Femme"), true);
  assert.equal(showsCycle(her, "Femme"), false);
  assert.equal(showsCycle({ ...her, modules: { cycle: true } }, "Femme"), true);
});
