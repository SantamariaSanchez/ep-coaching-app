// D'une liste d'aliments à une recette : son nom, ses étapes, ses valeurs.
// Tout vient des aliments choisis, rien n'est inventé. Module pur, testé.

import { foodFamily, macrosFor, normalize, sumMacros } from "@/lib/nutrition-engine";
import type { Allergen, Diet } from "@/lib/recipes-data";
import type { Food } from "@/utils/nutrition";

export interface MealItem { food: Food; grams: number }

/** « Riz basmati cuit » → « riz basmati ». */
const short = (f: Food) => f.name.replace(/\s*\([^)]*\)/g, "").replace(/\s+(blanc\s+)?cuite?s?$/i, "").replace(/\s+(nature|entier|au naturel)\b/gi, "").trim().toLowerCase();
const join = (l: string[]) => (l.length < 2 ? l[0] ?? "" : `${l.slice(0, -1).join(", ")} et ${l[l.length - 1]}`);
const names = (l: MealItem[]) => join(l.map((i) => short(i.food)));

type Kind = "bol" | "pain" | "boite" | "oeuf" | "poele" | "legume" | "eau" | "huile" | "cote";
function kindOf(f: Food): Kind {
  const n = normalize(f.name), fam = foodFamily(f);
  if (/huile|beurre(?! de)/.test(n)) return "huile";
  if (/pain|baguette|wrap|tortilla|biscotte/.test(n)) return "pain";
  if (/oeuf/.test(n)) return "oeuf";
  if (/boite|en conserve/.test(n)) return "boite";
  if (/flocon|muesli|granola|cereale/.test(n) || ["laitier", "poudre", "fruit", "gras"].includes(fam)) return "bol";
  if (/jambon|saucisson|fume/.test(n) && !/tofu/.test(n)) return "cote";
  if (fam === "proteine" || /tofu|tempeh/.test(n)) return "poele";
  if (fam === "legume") return "legume";
  if (fam === "feculent" || fam === "legumineuse") return "eau";
  return "cote";
}

export function recipeSteps(items: MealItem[]): string[] {
  const of = (...k: Kind[]) => items.filter((i) => k.includes(kindOf(i.food)));
  const out: string[] = [];
  const put = (l: MealItem[], text: (n: string) => string) => { if (l.length) out.push(text(names(l))); };
  put(of("eau"), (n) => `Fais cuire : ${n}.`);
  put(of("poele"), (n) => `À la poêle, bien cuit à cœur : ${n}.`);
  put(of("oeuf"), () => "Fais cuire les œufs comme tu les aimes.");
  put(of("legume"), (n) => `À la vapeur ou à la poêle, 5 à 8 minutes : ${n}.`);
  put(of("boite"), (n) => `Égoutte : ${n}.`);
  put(of("pain"), (n) => `Fais griller : ${n}.`);
  const bowl = of("bol");
  if (bowl.length > 1) out.push(`Mélange dans un bol : ${names(bowl)}.`);
  else put(bowl, (n) => `À côté : ${n}.`);
  put(of("cote"), (n) => `Ajoute : ${n}.`);
  put(of("huile"), (n) => `Un filet au moment de servir : ${n}.`);
  return out;
}

const RANK: Record<string, number> = { proteine: 0, legumineuse: 1, feculent: 1, laitier: 2, legume: 3, fruit: 4, poudre: 5, gras: 6, sauce: 8 };

/** « Poulet, riz basmati et brocoli » : 3 aliments au plus, sans l'huile. */
export function recipeName(items: MealItem[]): string {
  const main = items.filter((i) => kindOf(i.food) !== "huile" && foodFamily(i.food) !== "sauce");
  const list = [...(main.length ? main : items)].sort((a, b) => (RANK[foodFamily(a.food)] ?? 7) - (RANK[foodFamily(b.food)] ?? 7)).slice(0, 3);
  const text = names(list);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const DIETS: Diet[] = ["omnivore", "pescetarien", "vegetarien", "vegan"];

/** Régimes et allergènes lus sur les aliments. Un aliment non vérifié ne promet rien. */
export function recipeTags(items: MealItem[]): { diet: Diet[]; allergens: Allergen[] } {
  return {
    diet: DIETS.filter((d) => d === "omnivore" || (items.length > 0 && items.every((i) => i.food.diet_tags?.includes(d)))),
    allergens: [...new Set(items.flatMap((i) => i.food.allergens ?? []))] as Allergen[],
  };
}

export function mealRecipe(items: MealItem[]) {
  const m = sumMacros(items.map((i) => macrosFor(i.food, i.grams)));
  const kinds = items.map((i) => kindOf(i.food));
  const cooked = kinds.some((k) => ["eau", "poele", "oeuf", "legume"].includes(k));
  return {
    name: recipeName(items),
    steps: recipeSteps(items),
    minutes: kinds.includes("eau") || kinds.includes("poele") ? 20 : cooked ? 10 : 5,
    kcal: Math.round(m.calories), protein: Math.round(m.proteins), carbs: Math.round(m.carbs), fat: Math.round(m.fats),
  };
}
