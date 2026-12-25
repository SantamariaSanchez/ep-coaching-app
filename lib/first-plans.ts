// Ce que l'appli prépare toute seule à l'arrivée : les premiers repas et
// l'ordre des premières séances. Fichier pur, testé dans
// lib/__tests__/first-plans.test.ts.

import { buildMenu, type MenuTargets } from "@/lib/diet-menu";
import type { DietType } from "@/lib/diet-models";
import { checkFoodWatch } from "@/lib/food-watch-keywords";
import type { Allergen } from "@/lib/recipe-labels";
import type { Food } from "@/utils/nutrition";
import type { DietPlanMealInput } from "@/app/dashboard/coach/clients/[id]/nutrition/diet-plan-actions";

export const FIRST_DIET_MEALS = 4;

export function firstDietMeals(ask: { foods: Food[]; targets: MenuTargets; diet: DietType; allergens: string[]; meals: number }): DietPlanMealInput[] {
  // Le régime est vérifié par buildMenu sur l'aliment lui-même ; ici, les allergies.
  const watch = { allergens: ask.allergens as Allergen[], dislikedKeywords: [], excludedCategoryKeywords: [], dietLabel: null, diet: null };
  return buildMenu({ foods: ask.foods, targets: ask.targets, meals: ask.meals, diet: ask.diet, allowed: (f) => checkFoodWatch(f, watch).length === 0 })
    .map((m, i) => ({ meal_slot: m.slot, food_id: m.food.id, quantity_g: Math.round(m.grams), position: i, day_of_week: null, notes: null, variant_group: null }));
}

/**
 * « Mes fessiers d'abord » et la première séance est un Push ? On tourne la
 * semaine (l'ordre reste le même, la récupération aussi) pour commencer par
 * une séance qui travaille ce qu'elle a choisi.
 */
export function priorityFirst<D extends { exercises: { muscle_group: string }[] }>(days: D[], muscles: string[]): D[] {
  const has = (d: D, m: string) => d.exercises.some((e) => e.muscle_group === m);
  if (!days.length || !muscles.length || muscles.some((m) => has(days[0], m))) return days;
  const at = muscles.map((m) => days.findIndex((d) => has(d, m))).find((i) => i > 0);
  return at ? [...days.slice(at), ...days.slice(0, at)] : days;
}
