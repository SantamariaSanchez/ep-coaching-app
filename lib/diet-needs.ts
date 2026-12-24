// Ce qui manque dans un repas pendant qu'on crée sa diète (24/12) : des
// familles d'aliments, jamais un chiffre. Une puce, un doigt, et la liste
// s'ouvre sur la bonne famille.

import { foodFamily, type Family } from "@/lib/nutrition-engine";
import type { Food } from "@/utils/nutrition";

export type NeedKey = "proteine" | "feculent" | "legume" | "fruit" | "gras";

const NEEDS: Record<NeedKey, { label: string; ok: Family[] }> = {
  proteine: { label: "Protéines", ok: ["proteine", "poudre", "laitier", "legumineuse"] },
  feculent: { label: "Féculents", ok: ["feculent", "legumineuse"] },
  legume: { label: "Légumes", ok: ["legume"] },
  fruit: { label: "Fruits", ok: ["fruit"] },
  gras: { label: "Gras", ok: ["gras"] },
};

const BY_SLOT: Record<string, NeedKey[]> = {
  breakfast: ["proteine", "feculent", "fruit"],
  morning: ["proteine", "fruit"],
  lunch: ["proteine", "feculent", "legume", "gras"],
  afternoon: ["proteine", "fruit"],
  preworkout: ["feculent"],
  postworkout: ["proteine", "feculent"],
  dinner: ["proteine", "feculent", "legume", "gras"],
};

export function missingNeeds(slot: string, foods: Pick<Food, "category" | "name">[]): { key: NeedKey; label: string }[] {
  const have = new Set(foods.map(foodFamily));
  // Un plat tout prêt couvre déjà le repas : on ne réclame plus rien.
  if (have.has("plat")) return [];
  return (BY_SLOT[slot] ?? []).filter((k) => !NEEDS[k].ok.some((f) => have.has(f))).map((k) => ({ key: k, label: NEEDS[k].label }));
}
