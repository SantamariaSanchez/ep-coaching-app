import { ALLERGEN_LABELS, type Allergen, type Diet, type MealType, type Phase, type Recipe, type Season } from "@/lib/recipe-labels";

// Dans quel ordre montrer les recettes à CETTE personne (25/12/2026). Avant :
// l'ordre alphabétique, et « Pour toi » sur un plat auquel elle est allergique.
// Fichier pur, testé dans lib/__tests__/recipe-fit.test.ts.

/** Une recette végane convient à tout le monde, une omnivore seulement à qui mange de tout. */
const STRICTNESS: Record<Diet, number> = { omnivore: 0, pescetarien: 1, vegetarien: 2, vegan: 3 };
export function canEat(diet: Diet | null | undefined, recipe: Pick<Recipe, "diet">): boolean {
  if (!diet) return true;
  return recipe.diet.some((d) => STRICTNESS[d] >= STRICTNESS[diet]);
}

export interface RecipeTaste {
  diet: Diet | null;
  allergens: Allergen[];
  /** « Thon, champignons » : ce qu'elle a écrit ne pas aimer. */
  disliked: string[];
}

const plain = (s: string) => s.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function tasteFrom(intake: { diet_type?: string | null; allergens?: string[] | null; disliked_foods?: string | null } | null | undefined): RecipeTaste {
  return {
    diet: (intake?.diet_type ?? null) as Diet | null,
    allergens: (intake?.allergens ?? []) as Allergen[],
    disliked: (intake?.disliked_foods ?? "").split(/[,;\n.]+|\bet\b/).map((s) => plain(s).trim().replace(/^(les |le |la |l'|du |des |de la |de l'|de )/, "").replace(/s$/, "")).filter((s) => s.length > 2),
  };
}

/** Ce qui cloche pour elle, en 2 ou 3 mots. Null : elle peut la faire. */
export function recipeProblem(recipe: Pick<Recipe, "name" | "diet" | "allergens" | "ingredients">, taste: RecipeTaste): string | null {
  const hit = recipe.allergens.find((a) => taste.allergens.includes(a));
  if (hit) return ALLERGEN_LABELS[hit];
  if (!canEat(taste.diet, recipe)) return "Pas dans ton régime";
  const words = plain([recipe.name, ...recipe.ingredients].join(" , "));
  const no = taste.disliked.find((d) => new RegExp(`(?<![a-z])${d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(words));
  return no ? "Tu n'aimes pas" : null;
}

export interface RecipeMoment {
  /** « 2026-12-25 » : les idées tournent chaque jour. */
  day: string;
  /** Heure de Paris, 0 à 23. */
  hour: number;
}

const SEASONS: Season[] = ["hiver", "hiver", "printemps", "printemps", "printemps", "ete", "ete", "ete", "automne", "automne", "automne", "hiver"];

function nextMeals(hour: number): MealType[] {
  if (hour < 10) return ["petit-dej"];
  if (hour < 14) return ["dejeuner"];
  if (hour < 17) return ["collation"];
  if (hour < 22) return ["diner"];
  return ["petit-dej"];
}

/** Un petit nombre stable, pour que 2 recettes à égalité changent d'ordre d'un jour à l'autre. */
function shuffle(id: string, day: string): number {
  let h = 2166136261;
  for (const c of day + id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Plus c'est haut, plus tôt elle la voit. */
export function recipeScore(r: Pick<Recipe, "id" | "meal" | "phases" | "season" | "prepMinutes" | "price" | "protein" | "ingredients">, phase: Phase | null, at: RecipeMoment): number {
  const season = SEASONS[Number(at.day.slice(5, 7)) - 1];
  let s = 0;
  if (nextMeals(at.hour).includes(r.meal)) s += 4;
  if (phase && r.phases.includes(phase)) s += 2;
  if (r.season.includes(season)) s += 1.5;
  else if (!r.season.includes("toute-saison")) s -= 4;
  if (r.prepMinutes <= 20) s += 1.5;
  else if (r.prepMinutes > 40) s -= 1.5;
  if (r.price === 1) s += 0.5;
  if (r.price === 3) s -= 1;
  if (r.protein >= 20) s += 1;
  // Peu d'ingrédients : elle la fait vraiment.
  if (r.ingredients.length <= 6) s += 1;
  return s + shuffle(r.id, at.day) * 1.5;
}
