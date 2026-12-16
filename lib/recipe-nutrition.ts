// Calcul des valeurs nutritionnelles d'une recette à partir de ses ingrédients
// (chantier « Suite intégrée », lot Recettes, 16/12/2026).
//
// Règle : aucune valeur inventée. Une ligne n'entre dans le total que si elle
// a une quantité en grammes ET un aliment de la base reconnu sans ambiguïté.
// Tout le reste est listé comme « non compté », et le total est alors marqué
// incomplet : l'auteur voit exactement ce qui manque.
import type { Food } from "@/utils/nutrition";
import { macrosFor, normalize } from "@/lib/nutrition-engine";

type Per100Food = Pick<Food, "id" | "name" | "calories_per_100" | "proteins_per_100" | "carbs_per_100" | "fats_per_100">;

export type LineStatus = "ok" | "sans-quantite" | "aliment-inconnu";

export interface RecipeLine {
  text: string;
  status: LineStatus;
  grams?: number;
  food?: Per100Food;
}

export interface RecipeNutrition {
  lines: RecipeLine[];
  /** Totaux pour UNE portion, arrondis (kcal et grammes entiers). */
  perPortion: { kcal: number; protein: number; carbs: number; fat: number };
  /** Toutes les lignes non vides ont été comptées. */
  complete: boolean;
  /** Aliments réels pour 1 portion (bouton « Loguer aujourd'hui »), seulement si complet. */
  foodsUsed: { food_id: string; grams: number }[] | null;
}

// « 120g de poulet », « 120 g poulet », « 1,5 kg de riz », « poulet 120 g »
const QTY_FIRST = /^(\d+(?:[.,]\d+)?)\s*(kg|g|gr|grammes?)\b\.?\s*(.*)$/i;
const QTY_LAST = /^(.*?)\s*[(:-]?\s*(\d+(?:[.,]\d+)?)\s*(kg|g|gr|grammes?)\b\.?\)?\s*$/i;

/** Extrait la quantité en grammes et le nom. Pas de grammes (pièces, ml, c. à s.) → grams indéfini. */
export function parseIngredientLine(line: string): { grams?: number; name: string } {
  const text = line.trim();
  const toGrams = (n: string, unit: string) => {
    const v = Number(n.replace(",", "."));
    if (!Number.isFinite(v) || v <= 0) return undefined;
    return unit.toLowerCase() === "kg" ? v * 1000 : v;
  };
  let m = text.match(QTY_FIRST);
  if (m) return { grams: toGrams(m[1], m[2]), name: m[3] };
  m = text.match(QTY_LAST);
  if (m && m[1]) return { grams: toGrams(m[2], m[3]), name: m[1] };
  return { name: text };
}

function cleanName(name: string): string {
  return normalize(name)
    .replace(/^(de la|de l'|d'|de|du|des|la|le|les|l')\s*/i, "")
    .replace(/[(),.;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOP = new Set(["de", "du", "des", "la", "le", "les", "et", "a", "au", "aux", "en", "d", "l"]);
const words = (s: string) => s.split(/[\s'-]+/).filter((w) => w.length > 1 && !STOP.has(w));

/**
 * Aliment de la base correspondant au nom, ou null. Volontairement prudent :
 * nom exact, puis nom de la base qui commence par le nom saisi, puis tous les
 * mots saisis présents dans le nom de la base. À égalité, le nom le plus court
 * (le plus générique) gagne.
 */
export function matchFood<F extends Per100Food>(rawName: string, foods: F[]): F | null {
  const q = cleanName(rawName);
  if (!q) return null;
  const qWords = words(q);
  if (qWords.length === 0) return null;
  let best: { f: F; tier: number } | null = null;
  for (const f of foods) {
    const n = normalize(f.name);
    let tier = 0;
    if (n === q) tier = 3;
    else if (n.startsWith(q + " ") || n.startsWith(q + ",") || n.startsWith(q + " (")) tier = 2;
    else {
      const nWords = new Set(words(n));
      if (qWords.every((w) => nWords.has(w) || nWords.has(w.replace(/s$/, "")) || nWords.has(w + "s"))) tier = 1;
    }
    if (tier === 0) continue;
    if (!best || tier > best.tier || (tier === best.tier && f.name.length < best.f.name.length)) {
      best = { f, tier };
    }
  }
  return best?.f ?? null;
}

export function computeRecipeNutrition<F extends Per100Food>(
  ingredients: string[],
  foods: F[],
  portions = 1
): RecipeNutrition {
  const n = Math.max(1, Math.round(portions));
  const lines: RecipeLine[] = ingredients
    .map((t) => t.trim())
    .filter(Boolean)
    .map((text) => {
      const { grams, name } = parseIngredientLine(text);
      if (!grams) return { text, status: "sans-quantite" as const };
      const food = matchFood(name, foods);
      if (!food) return { text, status: "aliment-inconnu" as const, grams };
      return { text, status: "ok" as const, grams, food };
    });

  let kcal = 0, protein = 0, carbs = 0, fat = 0;
  for (const l of lines) {
    if (l.status !== "ok" || !l.food || !l.grams) continue;
    const m = macrosFor(l.food, l.grams);
    kcal += m.calories;
    protein += m.proteins;
    carbs += m.carbs;
    fat += m.fats;
  }
  const complete = lines.length > 0 && lines.every((l) => l.status === "ok");
  return {
    lines,
    perPortion: {
      kcal: Math.round(kcal / n),
      protein: Math.round(protein / n),
      carbs: Math.round(carbs / n),
      fat: Math.round(fat / n),
    },
    complete,
    foodsUsed: complete
      ? lines.map((l) => ({ food_id: l.food!.id, grams: Math.round((l.grams! / n) * 10) / 10 }))
      : null,
  };
}

export type NutritionSource = "ingredients" | "auteur" | "coach";

/** D'où viennent les valeurs affichées d'une recette (jamais de source externe montrée au client). */
export function nutritionSource(r: { isCommunity: boolean; foodsUsed: unknown[] | null }): NutritionSource {
  if (r.foodsUsed && r.foodsUsed.length > 0) return "ingredients";
  return r.isCommunity ? "auteur" : "coach";
}

export const NUTRITION_SOURCE_LABEL: Record<NutritionSource, string> = {
  ingredients: "Calculé depuis les ingrédients",
  auteur: "Valeurs indiquées par l'auteur",
  coach: "Valeurs de la fiche EP Coaching",
};

// ── Remplacements (lot Recettes, 16/12/2026) ─────────────────────────────
// Sur une recette dont on connaît les aliments réels, la personne remplace
// un aliment par un équivalent (même famille, quantité équivalente calculée
// par lib/nutrition-engine). Rien n'est réécrit en base : la recette reste
// celle de l'auteur, seul l'affichage et le log du jour changent.

export type FoodUse = { food_id: string; grams: number };

export function applySwaps(base: FoodUse[], swaps: Record<number, FoodUse>): FoodUse[] {
  return base.map((u, i) => swaps[i] ?? u);
}

/** Total d'une liste d'aliments réels ; null si un aliment est introuvable dans la base (pas de chiffre inventé). */
export function totalsOf<F extends Per100Food>(
  uses: FoodUse[],
  foods: F[]
): { kcal: number; protein: number; carbs: number; fat: number } | null {
  let kcal = 0, protein = 0, carbs = 0, fat = 0;
  for (const u of uses) {
    const f = foods.find((x) => x.id === u.food_id);
    if (!f) return null;
    const m = macrosFor(f, u.grams);
    kcal += m.calories;
    protein += m.proteins;
    carbs += m.carbs;
    fat += m.fats;
  }
  return { kcal: Math.round(kcal), protein: Math.round(protein), carbs: Math.round(carbs), fat: Math.round(fat) };
}
