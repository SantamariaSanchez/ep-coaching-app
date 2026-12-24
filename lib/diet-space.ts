import type { DietModel } from "@/components/diet-builder/DietSpace";
import type { DietPlanWithMeals } from "@/utils/nutrition";
import type { DietPlanTemplateWithMeals } from "@/utils/diet-templates";

/** Diète ou modèle de la base, au format de l'espace diète. */
export const planModel = (p: DietPlanWithMeals): DietModel => ({ id: p.id, name: p.name, mode: p.mode, structure: p.structure, meals: p.diet_plan_meals.map(slim) });
export const templateModel = (p: DietPlanTemplateWithMeals): DietModel => ({ id: p.id, name: p.name, mode: p.mode, structure: p.structure, meals: p.diet_plan_template_meals.map(slim) });

/** Anciennes diètes à reprendre : la plus récente de chaque nom, sans celle en cours. */
export function pastModels(plans: DietPlanWithMeals[], activeId?: string): DietModel[] {
  const seen = new Set<string>();
  return plans.filter((p) => p.id !== activeId && p.diet_plan_meals.length > 0 && !seen.has(p.name) && seen.add(p.name)).map(planModel);
}

function slim(m: DietModel["meals"][number]): DietModel["meals"][number] {
  return { meal_slot: m.meal_slot, food_id: m.food_id, quantity_g: Number(m.quantity_g), day_of_week: m.day_of_week, notes: m.notes ?? null, variant_group: m.variant_group ?? null };
}
