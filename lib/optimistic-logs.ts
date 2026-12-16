// Journal alimentaire optimiste (2026-12-15) : chaque ajout, modification ou
// suppression s'affiche tout de suite, l'enregistrement part en arrière-plan
// et seule une erreur se voit (retour à l'état d'avant + message discret).
// Fonctions pures, testées dans lib/__tests__/optimistic-logs.test.ts.

import { macrosFor } from "@/lib/nutrition-engine";
import type { Food, FoodLogWithFood } from "@/utils/nutrition";

const TMP = "tmp-";
let seq = 0;

export function isTempLogId(id: string): boolean {
  return id.startsWith(TMP);
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Ligne affichée le temps que la base réponde (mêmes macros que le serveur, arrondies). */
export function draftLog(input: { food: Food; grams: number; slot: string; date: string; planMealId?: string | null }): FoodLogWithFood {
  const m = macrosFor(input.food, input.grams);
  seq += 1;
  return {
    id: `${TMP}${Date.now().toString(36)}-${seq}`,
    client_id: "",
    food_id: input.food.id,
    meal_slot: input.slot,
    quantity_g: input.grams,
    logged_at: input.date,
    diet_plan_meal_id: input.planMealId ?? null,
    calories: round1(m.calories),
    proteins: round1(m.proteins),
    carbs: round1(m.carbs),
    fats: round1(m.fats),
    foods: input.food,
  };
}

/** La même ligne avec un autre aliment ou une autre quantité, macros recalculées. */
export function withQuantity(log: FoodLogWithFood, food: Food, grams: number): FoodLogWithFood {
  const m = macrosFor(food, grams);
  return {
    ...log,
    food_id: food.id,
    foods: food,
    quantity_g: grams,
    calories: round1(m.calories),
    proteins: round1(m.proteins),
    carbs: round1(m.carbs),
    fats: round1(m.fats),
  };
}

/** Remplace les brouillons par les lignes enregistrées, dans le même ordre, sans toucher au reste. */
export function swapDrafts(list: FoodLogWithFood[], draftIds: string[], saved: FoodLogWithFood[]): FoodLogWithFood[] {
  const byDraft = new Map(draftIds.map((id, i) => [id, saved[i]]));
  const out: FoodLogWithFood[] = [];
  for (const l of list) {
    if (!byDraft.has(l.id)) out.push(l);
    else {
      const s = byDraft.get(l.id);
      if (s) out.push(s);
    }
  }
  // Lignes enregistrées en plus (le serveur en a créé davantage) : ajoutées à la fin.
  for (const s of saved.slice(draftIds.length)) if (!out.some((l) => l.id === s.id)) out.push(s);
  return out;
}
