// Validation serveur des recettes ajoutées par les membres (chantier « Suite
// intégrée », focus Recettes, 15/12/2026). Le formulaire envoyait les macros
// telles quelles : chiffres négatifs, calories à 0 ou sans rapport avec les
// macros, valeurs hors liste. On nettoie ici, côté serveur, pour que la
// fiche affichée aux autres membres reste fiable.
import { macrosToKcal } from "@/lib/coaching-knowledge";
import {
  MEAL_LABELS, DIET_LABELS, PHASE_LABELS, SEASON_LABELS, TEMP_LABELS, ALLERGEN_LABELS,
  type Allergen, type Diet, type MealType, type Phase, type Season, type Temp,
} from "@/lib/recipes-data";

export interface RecipeDraft {
  name: string;
  meal: MealType;
  diet: Diet[];
  phases: Phase[];
  season: Season[];
  temp: Temp;
  texture: string[];
  price: 1 | 2 | 3;
  region: string;
  prep_minutes: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  allergens: Allergen[];
  ingredients: string[];
  steps: string[];
  tip: string;
}

export const RECIPE_LIMITS = {
  nameMax: 120,
  itemMax: 300,
  ingredientsMax: 40,
  stepsMax: 30,
  tipMax: 500,
  prepMinutesMax: 600,
  gramsMax: 1000,
  kcalMax: 5000,
  /** Écart toléré entre les calories saisies et celles des macros. */
  kcalTolerance: { abs: 60, pct: 0.15 },
} as const;

const keysOf = (o: Record<string, string>) => new Set(Object.keys(o));
const MEALS = keysOf(MEAL_LABELS);
const DIETS = keysOf(DIET_LABELS);
const PHASES = keysOf(PHASE_LABELS);
const SEASONS = keysOf(SEASON_LABELS);
const TEMPS = keysOf(TEMP_LABELS);
const ALLERGENS = keysOf(ALLERGEN_LABELS);

function num(v: unknown, max: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(Math.round(n), max);
}

function list(v: unknown, max: number): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => (typeof x === "string" ? x.trim().slice(0, RECIPE_LIMITS.itemMax) : ""))
    .filter(Boolean)
    .slice(0, max);
}

function pick<T extends string>(v: unknown, allowed: Set<string>): T[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((x): x is T => typeof x === "string" && allowed.has(x)))];
}

export type RecipeValidation =
  | { ok: true; value: RecipeDraft; kcalComputed: boolean }
  | { ok: false; error: string };

/**
 * `kcalFromCatalog` : recette issue du créateur de repas, dont les calories
 * viennent de la base d'aliments (fibres, polyols…) et peuvent légitimement
 * s'écarter du calcul 4/4/9 : on ne les conteste pas.
 */
export function validateRecipeDraft(
  input: Partial<RecipeDraft>,
  opts: { kcalFromCatalog?: boolean } = {}
): RecipeValidation {
  const name = (input.name ?? "").trim().slice(0, RECIPE_LIMITS.nameMax);
  if (!name) return { ok: false, error: "Le nom de la recette est requis." };

  const ingredients = list(input.ingredients, RECIPE_LIMITS.ingredientsMax);
  if (ingredients.length === 0) return { ok: false, error: "Ajoute au moins un ingrédient." };

  if (!input.meal || !MEALS.has(input.meal)) return { ok: false, error: "Choisis un type de repas." };
  const diet = pick<Diet>(input.diet, DIETS);
  if (diet.length === 0) return { ok: false, error: "Choisis au moins un régime." };
  const phases = pick<Phase>(input.phases, PHASES);
  if (phases.length === 0) return { ok: false, error: "Choisis au moins une phase." };
  const season = pick<Season>(input.season, SEASONS);
  const temp: Temp = input.temp && TEMPS.has(input.temp) ? input.temp : "chaud";
  const price: 1 | 2 | 3 = input.price === 2 || input.price === 3 ? input.price : 1;

  const protein = num(input.protein, RECIPE_LIMITS.gramsMax);
  const carbs = num(input.carbs, RECIPE_LIMITS.gramsMax);
  const fat = num(input.fat, RECIPE_LIMITS.gramsMax);
  const fromMacros = macrosToKcal({ protein, carbs, fat });
  let kcal = num(input.kcal, RECIPE_LIMITS.kcalMax);
  let kcalComputed = false;

  if (kcal === 0 && fromMacros > 0) {
    kcal = fromMacros;
    kcalComputed = true;
  } else if (!opts.kcalFromCatalog && kcal > 0 && fromMacros > 0) {
    const { abs, pct } = RECIPE_LIMITS.kcalTolerance;
    if (Math.abs(kcal - fromMacros) > Math.max(abs, fromMacros * pct)) {
      return {
        ok: false,
        error: `Tes calories (${kcal} kcal) ne collent pas avec tes macros, qui font environ ${fromMacros} kcal. Corrige l'un des deux, ou laisse les calories vides pour qu'on les calcule.`,
      };
    }
  }

  return {
    ok: true,
    kcalComputed,
    value: {
      name,
      meal: input.meal,
      diet,
      phases,
      season: season.length ? season : ["toute-saison"],
      temp,
      texture: list(input.texture, 10),
      price,
      region: (input.region ?? "").trim().slice(0, 80),
      prep_minutes: Math.max(1, num(input.prep_minutes, RECIPE_LIMITS.prepMinutesMax) || 20),
      kcal,
      protein,
      carbs,
      fat,
      allergens: pick<Allergen>(input.allergens, ALLERGENS),
      ingredients,
      steps: list(input.steps, RECIPE_LIMITS.stepsMax),
      tip: (input.tip ?? "").trim().slice(0, RECIPE_LIMITS.tipMax),
    },
  };
}
