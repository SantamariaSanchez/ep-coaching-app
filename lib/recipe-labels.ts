// Types et mots des recettes, sans les 381 recettes : un écran qui n'a besoin que
// d'un nom d'allergie ne télécharge pas tout le livre.
// ── Types ──────────────────────────────────────────────────────────────────

export type MealType =
  | "petit-dej"
  | "dejeuner"
  | "diner"
  | "collation"
  | "pre-training"
  | "post-training"
  | "dessert";

export type Diet = "omnivore" | "vegetarien" | "vegan" | "pescetarien";

export type Phase = "surplus" | "maintenance" | "deficit";

export type Season = "printemps" | "ete" | "automne" | "hiver" | "toute-saison";

export type Temp = "chaud" | "froid" | "tiede";

export type Allergen =
  | "gluten"
  | "lactose"
  | "oeuf"
  | "fruits-a-coque"
  | "poisson"
  | "crustaces"
  | "soja"
  | "arachide";

export interface Recipe {
  id: string;
  name: string;
  meal: MealType;
  diet: Diet[];
  phases: Phase[];
  season: Season[];
  temp: Temp;
  texture: string[];
  price: 1 | 2 | 3; // € / €€ / €€€
  region: string;
  prepMinutes: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  allergens: Allergen[];
  ingredients: string[];
  steps: string[];
  tip: string;
  /** Recette signature réservée — débloquée par l'abonnement ou par rang (voir lib/gamification.ts). */
  exclusive?: boolean;
}

// ── Labels pour l'UI ──────────────────────────────────────────────────────

export const MEAL_LABELS: Record<MealType, string> = {
  "petit-dej": "Petit-déjeuner",
  dejeuner: "Déjeuner",
  diner: "Dîner",
  collation: "Collation",
  "pre-training": "Avant la séance",
  "post-training": "Après la séance",
  dessert: "Dessert",
};

export const DIET_LABELS: Record<Diet, string> = {
  omnivore: "De tout",
  vegetarien: "Végétarien",
  vegan: "Vegan",
  pescetarien: "Pescétarien",
};

export const PHASE_LABELS: Record<Phase, string> = {
  surplus: "Prendre du muscle",
  maintenance: "Rester stable",
  deficit: "Perdre du gras",
};

export const SEASON_LABELS: Record<Season, string> = {
  printemps: "Printemps",
  ete: "Été",
  automne: "Automne",
  hiver: "Hiver",
  "toute-saison": "Toute saison",
};

export const TEMP_LABELS: Record<Temp, string> = {
  chaud: "Chaud",
  froid: "Froid",
  tiede: "Tiède",
};

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  gluten: "Gluten",
  lactose: "Lactose",
  oeuf: "Œuf",
  "fruits-a-coque": "Fruits à coque",
  poisson: "Poisson",
  crustaces: "Crustacés",
  soja: "Soja",
  arachide: "Arachide",
};

export const PRICE_LABELS: Record<1 | 2 | 3, string> = {
  1: "€",
  2: "€€",
  3: "€€€",
};

// ── Base de recettes ──────────────────────────────────────────────────────


// ── Helpers ───────────────────────────────────────────────────────────────

// Déduit une phase nutritionnelle probable à partir de profiles.goal (texte
// libellé fixé par le quiz de personnalisation post inscription, voir
// app/onboarding/actions.ts GOAL_LABELS). Sert uniquement à mettre en avant
// des recettes déjà pertinentes, jamais à filtrer ou cacher quoi que ce soit.
export function goalToPhase(goal: string | null | undefined): Phase | null {
  switch (goal) {
    case "Perte de poids":
      return "deficit";
    case "Prise de muscle":
      return "surplus";
    case "Performance":
    case "Santé & bien-être":
    case "Remise en forme":
      return "maintenance";
    default:
      return null;
  }
}
