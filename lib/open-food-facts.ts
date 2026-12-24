// Lecture des fiches Open Food Facts (code-barres et recherche par nom) :
// une seule conversion vers le format d'aliment de l'appli, valeurs bornées,
// fiches sans calories ou incohérentes écartées. Fichier pur, testé.

import type { Food } from "@/utils/nutrition";

export type BrandFood = Omit<Food, "id">;

type Raw = { product_name?: unknown; generic_name?: unknown; brands?: unknown; nutriments?: Record<string, unknown> } | null | undefined;

const num = (v: unknown): number => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
const g = (v: unknown): number => Math.min(100, Math.round(num(v) * 10) / 10);

export function brandFood(p: Raw): BrandFood | null {
  const n = p?.nutriments;
  const kcal = n?.["energy-kcal_100g"];
  if (!p || !n || kcal == null || !Number.isFinite(Number(kcal))) return null;
  const base = String(p.product_name || p.generic_name || "").replace(/\s+/g, " ").trim();
  if (!base) return null;
  const list = Array.isArray(p.brands) ? p.brands : String(p.brands ?? "").split(",");
  // « xx:danone » : identifiant technique, on garde le nom de la marque.
  const brand = String(list[list.length - 1] ?? "").replace(/^[a-z]{2}:/, "").replace(/-/g, " ").trim();
  const name = brand && !base.toLowerCase().includes(brand.toLowerCase()) ? `${base}, ${brand}` : base;
  const food = {
    name: name.slice(0, 200),
    category: "Divers",
    calories_per_100: Math.min(1000, Math.round(num(kcal))),
    proteins_per_100: g(n.proteins_100g),
    carbs_per_100: g(n.carbohydrates_100g),
    fats_per_100: g(n.fat_100g),
    fibers_per_100: g(n.fiber_100g),
  } as BrandFood;
  // Fiche mal remplie : les calories ne collent pas du tout aux macros.
  const fromMacros = food.proteins_per_100 * 4 + food.carbs_per_100 * 4 + food.fats_per_100 * 9;
  if (fromMacros > 40 && food.calories_per_100 < fromMacros * 0.5) return null;
  return food;
}

export function brandFoods(hits: unknown): BrandFood[] {
  const out: BrandFood[] = [];
  const seen = new Set<string>();
  for (const h of Array.isArray(hits) ? hits : []) {
    const f = brandFood(h as Raw);
    const key = f?.name.toLowerCase();
    if (!f || !key || seen.has(key)) continue;
    seen.add(key);
    out.push(f);
    if (out.length === 15) break;
  }
  return out;
}
