// Ma diète du jour (2026-10-14) : calculs purs pour l'écran d'ouverture de
// la diète. Retour direct du fondateur : « quand je vais sur ma diète je veux
// savoir quoi : qu'est-ce que je mange, combien, comment, mes courses, quand
// je mange, s'il faut racheter des choses, si j'ai bien suivi ma diète ».
//
// - équivalents simples d'une quantité (« ≈ 2 œufs », « ≈ 1 c. à soupe ») ;
// - repas actuel ou prochain selon l'heure ;
// - taux de suivi d'une journée (cases « mangé ») ;
// - liste de courses agrégée sur N jours, groupée par rayon.

import { MEAL_SLOT_TIMES, timeToMinutes } from "@/lib/meal-slots";
import { SLOT_END, dowOf, foodFamily, normalize, planItemsFor, planTotals, slotRank, type VariantChoice } from "@/lib/nutrition-engine";
import type { DietPlanWithMeals, Food } from "@/utils/nutrition";
import { frNumber } from "./fr-number";

// ── Équivalents simples ──────────────────────────────────────────────────

// [mot-clé normalisé, grammes d'une pièce, singulier, pluriel]. Le premier
// mot-clé trouvé dans le nom gagne : les plus précis d'abord.
const PIECES: [string, number, string, string][] = [
  // Plats et desserts d'abord : « une pizza » pèse une pizza, pas 100 g
  // (25/12/2026), et « Tarte aux pommes » n'est pas une pomme. Repères de
  // saisie courants, corrigeables à l'écran.
  ["pate a pizza", 230, "pâte", "pâtes"],
  ["burger vegetal", 100, "steak", "steaks"],
  ["pizza", 350, "pizza", "pizzas"],
  ["burger", 220, "burger", "burgers"],
  ["hot dog", 150, "hot dog", "hot dogs"],
  ["kebab", 350, "kebab", "kebabs"],
  ["burrito", 300, "burrito", "burritos"],
  ["tacos", 350, "tacos", "tacos"],
  ["wraps poulet", 200, "wrap", "wraps"],
  ["sandwich", 200, "sandwich", "sandwichs"],
  ["croque monsieur", 150, "croque-monsieur", "croque-monsieur"],
  ["cordon bleu", 100, "cordon bleu", "cordons bleus"],
  ["nuggets", 18, "nugget", "nuggets"],
  ["sushi", 30, "sushi", "sushis"],
  ["gyoza", 20, "gyoza", "gyozas"],
  ["nem", 60, "nem", "nems"],
  ["poke bowl", 400, "bol", "bols"],
  ["ramen", 500, "bol", "bols"],
  ["lasagne", 300, "assiette", "assiettes"],
  ["hachis parmentier", 300, "assiette", "assiettes"],
  ["pad thai", 350, "assiette", "assiettes"],
  ["quiche", 150, "part", "parts"],
  ["tarte", 120, "part", "parts"],
  ["clafoutis", 130, "part", "parts"],
  ["tiramisu", 120, "part", "parts"],
  ["fondant au chocolat", 90, "part", "parts"],
  ["brownie", 60, "part", "parts"],
  ["panna cotta", 110, "verrine", "verrines"],
  ["creme brulee", 110, "ramequin", "ramequins"],
  ["crepe suzette", 100, "crêpe", "crêpes"],
  ["crepe", 50, "crêpe", "crêpes"],
  ["pancake", 40, "pancake", "pancakes"],
  ["gaufre", 70, "gaufre", "gaufres"],
  ["cookie", 50, "cookie", "cookies"],
  ["donut", 60, "donut", "donuts"],
  ["eclair au chocolat", 80, "éclair", "éclairs"],
  ["madeleine", 25, "madeleine", "madeleines"],
  ["macaron", 15, "macaron", "macarons"],
  ["speculoos", 8, "spéculoos", "spéculoos"],
  ["croissant", 55, "croissant", "croissants"],
  ["pain au chocolat", 65, "pain au chocolat", "pains au chocolat"],
  ["barre de cereales", 25, "barre", "barres"],
  ["glace vanille", 50, "boule", "boules"],
  ["sorbet", 50, "boule", "boules"],
  // « Jus d'orange » n'est pas une orange, « Sauce tomate » n'est pas une tomate.
  ["jus ", 200, "verre", "verres"],
  ["smoothie", 250, "verre", "verres"],
  ["compote", 100, "gourde", "gourdes"],
  ["confiture", 20, "c. à soupe", "c. à soupe"],
  ["puree de pomme de terre", 200, "portion", "portions"],
  ["concentre de tomate", 15, "c. à soupe", "c. à soupe"],
  ["sauce tomate", 60, "portion", "portions"],
  ["coulis de tomate", 60, "portion", "portions"],
  ["puree de tomate", 60, "portion", "portions"],
  ["tomates sechees", 10, "tomate séchée", "tomates séchées"],
  ["abricots secs", 8, "abricot sec", "abricots secs"],
  ["abricot seche", 8, "abricot sec", "abricots secs"],
  ["oeuf de caille", 10, "œuf de caille", "œufs de caille"],
  ["blanc d oeuf", 33, "blanc d'œuf", "blancs d'œuf"],
  ["blanc doeuf", 33, "blanc d'œuf", "blancs d'œuf"],
  ["jaune d oeuf", 18, "jaune d'œuf", "jaunes d'œuf"],
  ["oeuf", 60, "œuf", "œufs"],
  ["banane", 120, "banane", "bananes"],
  ["pomme de terre", 150, "pomme de terre", "pommes de terre"],
  ["patate douce", 200, "patate douce", "patates douces"],
  ["pomme", 150, "pomme", "pommes"],
  ["poire", 170, "poire", "poires"],
  ["orange", 150, "orange", "oranges"],
  ["clementine", 70, "clémentine", "clémentines"],
  ["mandarine", 70, "mandarine", "mandarines"],
  ["kiwi", 75, "kiwi", "kiwis"],
  ["peche", 150, "pêche", "pêches"],
  ["nectarine", 150, "nectarine", "nectarines"],
  ["abricot", 40, "abricot", "abricots"],
  ["avocat", 150, "avocat", "avocats"],
  ["tomate cerise", 15, "tomate cerise", "tomates cerises"],
  ["tomate", 100, "tomate", "tomates"],
  ["carotte", 80, "carotte", "carottes"],
  ["courgette", 250, "courgette", "courgettes"],
  ["petit suisse", 60, "petit-suisse", "petits-suisses"],
  ["yaourt", 125, "pot", "pots"],
  ["skyr", 150, "pot", "pots"],
  ["tranche de pain", 35, "tranche", "tranches"],
  ["pain de mie", 25, "tranche", "tranches"],
  ["galette de riz", 8, "galette", "galettes"],
  ["wrap", 60, "wrap", "wraps"],
  ["tortilla", 60, "tortilla", "tortillas"],
  ["steak hache", 125, "steak", "steaks"],
  ["blanc de poulet", 150, "blanc", "blancs"],
  ["filet de poulet", 150, "filet", "filets"],
  ["escalope", 120, "escalope", "escalopes"],
  ["pave de saumon", 125, "pavé", "pavés"],
  ["tranche de jambon", 40, "tranche", "tranches"],
  ["jambon", 40, "tranche", "tranches"],
  ["carre frais", 25, "carré", "carrés"],
  ["babybel", 20, "mini fromage", "mini fromages"],
];

// Cuillères : [mot-clé, grammes par cuillère à soupe].
const SPOONS: [string, number][] = [
  ["huile", 10],
  ["beurre de cacahuete", 15],
  ["beurre d amande", 15],
  ["puree d amande", 15],
  ["puree de cacahuete", 15],
  ["beurre", 10],
  ["miel", 20],
  ["sirop", 20],
  ["confiture", 20],
  ["creme fraiche", 15],
  ["sucre", 12],
  ["graines de chia", 12],
  ["graines", 10],
  ["cacao", 8],
  ["sauce", 15],
  ["ketchup", 15],
  ["moutarde", 10],
  ["mayonnaise", 15],
  ["pesto", 15],
];

function hasWord(text: string, key: string): boolean {
  return (` ${text}`).includes(` ${key}`);
}

const pieceKey = (food: Pick<Food, "name">) => normalize(food.name).replace(/['’-]/g, " ").replace(/\s+/g, " ");

/** Poids d'une pièce (œuf, banane, pot de skyr), null si l'aliment ne se compte pas. */
export function pieceGrams(food: Pick<Food, "name">): number | null {
  const n = pieceKey(food);
  return PIECES.find(([key]) => hasWord(n, key))?.[1] ?? null;
}

/** Comment se compte cet aliment (« part », « bol », « pot »), null s'il ne se compte pas. */
export function pieceWord(food: Pick<Food, "name">): string | null {
  const n = pieceKey(food);
  const word = PIECES.find(([key]) => hasWord(n, key))?.[2];
  return word ? normalize(word) : null;
}

/** Poids d'une cuillère à soupe, null si inconnu. */
export function spoonGrams(food: Pick<Food, "name">): number | null {
  const n = pieceKey(food);
  return SPOONS.find(([key]) => hasWord(n, key))?.[1] ?? null;
}

// Portion courante quand rien n'a été dit : [mots du nom, grammes]. Le premier trouvé gagne.
const PORTIONS: [RegExp, number][] = [
  [/\b(whey|caseine|isolat|proteine .*poudre|gainer|proteine vegetale)/, 30],
  [/\b(creatine|collagene|bcaa|glutamine|carnitine|spiruline)/, 5],
  [/\bomega/, 2],
  [/\bbarres? /, 45],
  [/\b(whisky|vodka|gin|rhum|tequila|pastis|liqueur)/, 40],
  [/\b(vin |porto|champagne)/, 125],
  [/\b(biere|soda|cidre|boisson energisante)/, 330],
  [/\b(cafe avec lait|cappuccino|chocolat chaud|lait chocolate)/, 200],
  [/\b(cafe|expresso)/, 100],
  [/\b(jus de citron|vinaigre|sirop)/, 15],
  [/\b(noix de coco|cacao|graines|goji)/, 15],
  [/\b(granola|muesli|corn flakes|cereales muesli|flocons|avoine)/, 50],
  [/\b(chocolat|nougat|caramel|bonbon|reglisse|marshmallow)/, 20],
  [/\b(chips|popcorn|crackers|biscotte|biscuit|melange noix)/, 30],
  [/\bfrites/, 150],
  [/\b(brioche|baguette|naan|bagel|pita)/, 60],
  [/^pain/, 50],
  [/\b(houmous|guacamole|tarama|tapenade|tzatziki|rillettes|pate de campagne|terrine|foie gras)/, 40],
  [/\bsaumon fume/, 60],
  [/\b(lardons|bacon|chorizo|saucisson|salami|coppa|pancetta|jambon cru|jambon de|jambon sec|bresaola|mortadelle|kabanos)/, 40],
  [/\b(ail|basilic|persil|menthe|coriandre|ciboulette|gingembre|cornichons|olives)/, 15],
];

/** Une portion courante, quand la personne n'a pas dit combien : une pièce, une cuillère, ou ce qu'on met d'habitude dans l'assiette. */
export function usualPortion(food: Pick<Food, "name" | "category" | "calories_per_100">): number {
  const piece = pieceGrams(food);
  if (piece) return piece;
  const n = pieceKey(food);
  const known = PORTIONS.find(([re]) => re.test(n));
  if (known) return known[1];
  const fam = foodFamily(food);
  const spoon = fam === "gras" || fam === "sauce" || fam === "sucre" ? spoonGrams(food) : null;
  if (spoon) return spoon;
  const kcal = food.calories_per_100;
  if (fam === "plat") return kcal > 100 && /sauce/.test(n) ? 100 : 300;
  if (fam === "laitier") return kcal > 200 ? 30 : /lait|kefir|babeurre/.test(n) ? 200 : 100;
  if (fam === "boisson") return 200;
  if (fam === "feculent") return kcal > 300 ? 50 : 150;
  if (fam === "legumineuse") return kcal > 250 ? 80 : 150;
  if (fam === "legume") return 150;
  if (fam === "fruit") return kcal > 200 ? 30 : 100;
  if (fam === "gras") return 30;
  if (fam === "sauce") return kcal < 60 ? 60 : 15;
  if (fam === "proteine") return 120;
  return 100;
}

export type CountUnit = { grams: number; one: string; many: string };

/**
 * Comment on compte cet aliment sans balance : des œufs, des tranches, des
 * pots, ou des cuillères à soupe pour l'huile et le beurre de cacahuète.
 * null quand il ne se compte pas : on reste en grammes.
 */
export function countUnit(food: Pick<Food, "name" | "category">): CountUnit | null {
  const n = pieceKey(food);
  const piece = PIECES.find(([key]) => hasWord(n, key));
  if (piece) return { grams: piece[1], one: piece[2], many: piece[3] };
  const fam = foodFamily(food);
  const spoon = fam === "gras" || fam === "sauce" || fam === "sucre" || fam === "autre" ? spoonGrams(food) : null;
  return spoon ? { grams: spoon, one: "c. à soupe", many: "c. à soupe" } : null;
}

/** Le nombre d'unités, à la demie près. null quand la quantité ne tombe pas juste (137 g de banane). */
export function countOf(unit: CountUnit, grams: number): number | null {
  const count = grams / unit.grams;
  const half = Math.round(count * 2) / 2;
  return half > 0 && Math.abs(count - half) * unit.grams <= Math.max(2, unit.grams * 0.08) ? half : null;
}

function fmtHalf(n: number): string {
  const r = Math.round(n * 2) / 2;
  const whole = Math.floor(r);
  const half = r - whole >= 0.5;
  if (whole === 0 && half) return "½";
  return half ? `${whole} ½` : String(whole);
}

/** « 2 œufs », « 1 ½ banane » : la quantité comme on la dit, en grammes sinon. */
export function sayQuantity(food: Pick<Food, "name" | "category">, grams: number): string {
  const unit = countUnit(food);
  const n = unit && countOf(unit, grams);
  return unit && n ? `${fmtHalf(n)} ${n >= 2 ? unit.many : unit.one}` : fmtGrams(grams);
}

/**
 * Équivalent simple d'une quantité, quand il est fiable (sinon null) :
 * pièces (œufs, fruits, pots), cuillères (huile, beurre de cacahuète, miel),
 * paumes pour la viande et le poisson, cuillères à soupe bombées pour les
 * féculents cuits.
 */
export function simpleEquivalent(food: Pick<Food, "name" | "category">, grams: number): string | null {
  if (!Number.isFinite(grams) || grams <= 0) return null;
  const n = normalize(food.name).replace(/['’-]/g, " ").replace(/\s+/g, " ");
  for (const [key, g, one, many] of PIECES) {
    if (!hasWord(n, key)) continue;
    const count = grams / g;
    if (count < 0.4 || count > 20) return null;
    const r = Math.round(count * 2) / 2;
    // « Banane, ≈ 1 banane » ne dit rien : seul le nombre compte (24/12/2026).
    const piece = normalize(one).split(" ")[0];
    if (hasWord(n, piece) || hasWord(n, `${piece}s`)) return r === 1 ? null : `× ${fmtHalf(count)}`;
    return `≈ ${fmtHalf(count)} ${r > 1 ? many : one}`;
  }
  const fam = foodFamily(food);
  if (grams <= 80 && (fam === "gras" || fam === "sauce" || fam === "sucre" || fam === "autre")) {
    for (const [key, g] of SPOONS) {
      if (!hasWord(n, key)) continue;
      const tbsp = grams / g;
      if (tbsp < 0.45) {
        const tsp = Math.max(1, Math.round(tbsp * 3));
        return `≈ ${tsp} c. à café`;
      }
      return `≈ ${fmtHalf(tbsp)} c. à soupe`;
    }
  }
  if (fam === "feculent" && /flocon|avoine|muesli|granola/.test(n) && grams <= 150) {
    return `≈ ${Math.max(1, Math.round(grams / 10))} c. à soupe`;
  }
  if (fam === "feculent" && /\bcuit/.test(n) && grams >= 40 && grams <= 600) {
    return `≈ ${Math.max(1, Math.round(grams / 30))} c. à soupe bombées`;
  }
  if (fam === "proteine" && grams >= 50 && grams <= 400 && !hasWord(n, "oeuf")) {
    const palms = grams / 110;
    return `≈ ${fmtHalf(palms)} paume${palms > 1.25 ? "s" : ""} de main`;
  }
  if ((fam === "boisson" || /\blait\b/.test(n)) && grams >= 100 && grams <= 1000) {
    return `≈ ${fmtHalf(grams / 200)} verre${grams / 200 > 1.25 ? "s" : ""}`;
  }
  return null;
}

// Rendement à la cuisson (poids cuit / poids cru), pour acheter du cru
// quand le plan donne des grammes cuits.
const COOKED_YIELD: [RegExp, number][] = [
  [/\briz\b/, 2.6],
  [/\bpates?\b|spaghetti|penne|tagliatelle|coquillette|macaroni/, 2.3],
  [/quinoa|boulgour|semoule|ble\b|sarrasin|millet|orge/, 2.5],
  [/lentille|pois chiche|haricot|feve/, 2.5],
];

/** « ≈ 500 g cru » pour un féculent ou une légumineuse pesé cuit, sinon null. */
export function rawEquivalent(food: Pick<Food, "name">, grams: number): string | null {
  const n = normalize(food.name);
  if (!/\bcuit/.test(n) || grams <= 0) return null;
  for (const [re, y] of COOKED_YIELD) if (re.test(n)) return `≈ ${fmtGrams(Math.ceil(grams / y / 10) * 10)} cru`;
  return null;
}

/** Grammes lisibles : « 150 g », « 1,2 kg ». */
export function fmtGrams(g: number): string {
  if (g >= 1000) return `${frNumber(Math.round(g / 100) / 10)} kg`;
  return `${Math.round(g)} g`;
}

// ── Heure des repas, repas actuel ou prochain ───────────────────────────

export function slotTime(slot: string): string {
  return MEAL_SLOT_TIMES[slot] ?? "12:00";
}

/** L'heure de chaque repas pour cette personne (son agenda, sa journée). */
export type MealClock = Record<string, string>;

/** Jusqu'à quand un repas est encore à venir : autant de marge qu'à l'heure habituelle. */
export function slotEnd(slot: string, clock?: MealClock): string {
  const end = SLOT_END[slot] ?? "23:59", own = clock?.[slot], usual = MEAL_SLOT_TIMES[slot];
  if (!own || !usual || own === usual) return end;
  const m = timeToMinutes(own) + timeToMinutes(end) - timeToMinutes(usual);
  return m >= 1439 ? "23:59" : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Le repas qu'on est en train de noter, à cette heure. */
export function slotAt(hhmm: string, clock?: MealClock): string {
  const usual = hhmm < "10:30" ? "breakfast" : hhmm < "15:00" ? "lunch" : hhmm < "18:30" ? "afternoon" : "dinner";
  if (!clock || !clock.breakfast || !clock.dinner || clock.breakfast < clock.dinner) return usual;
  // Sa journée passe minuit : le repas le plus proche sur l'horloge.
  const now = timeToMinutes(hhmm);
  const far = (s: string) => { const d = Math.abs(timeToMinutes(clock[s] ?? slotTime(s)) - now); return Math.min(d, 1440 - d); };
  return ["breakfast", "lunch", "afternoon", "dinner"].sort((a, b) => far(a) - far(b))[0];
}

export type MealStatus = "mange" | "remplace" | "ecart" | "saute";

export const STATUS_SCORE: Record<MealStatus, number> = { mange: 1, remplace: 1, ecart: 0.5, saute: 0 };

export const STATUS_LABEL: Record<MealStatus, string> = {
  mange: "Mangé",
  remplace: "Remplacé",
  ecart: "Écart",
  saute: "Sauté",
};

export interface FocusMeal {
  slot: string;
  /** now : c'est l'heure ; next : à venir ; late : passé et pas encore coché. */
  when: "now" | "next" | "late";
}

/**
 * Repas à mettre en avant : le premier repas non coché encore à venir (en
 * cours si son heure approche à 45 min près), sinon le premier repas passé
 * resté sans réponse. null quand toute la journée est cochée.
 */
export function pickFocusMeal(slots: string[], status: Record<string, MealStatus | undefined>, hhmm: string, clock?: MealClock): FocusMeal | null {
  const at = (s: string) => clock?.[s] ?? slotTime(s);
  const ordered = [...slots].sort((a, b) => (clock ? at(a).localeCompare(at(b)) : 0) || slotRank(a) - slotRank(b));
  const open = ordered.filter((s) => !status[s]);
  if (open.length === 0) return null;
  const now = timeToMinutes(hhmm);
  const upcoming = open.find((s) => hhmm < slotEnd(s, clock));
  if (upcoming) {
    return { slot: upcoming, when: now >= timeToMinutes(at(upcoming)) - 45 ? "now" : "next" };
  }
  return { slot: open[0], when: "late" };
}

// ── Jour d'entraînement ou de repos ─────────────────────────────────────

export type DayKind = "training" | "rest" | "high";

export const DAY_KIND_LABEL: Record<DayKind, string> = {
  training: "Jour entraînement",
  rest: "Jour repos",
  high: "Jour haut",
};

/** Séance du programme posée sur un jour de semaine (1 = lundi ... 7 = dimanche). */
export interface TrainingDay {
  weekday: number;
  label: string;
}

export interface DayKindInfo {
  kind: DayKind;
  /** Calories prévues ce jour-là par la diète. */
  kcal: number;
  /** Séance du programme ce jour-là, s'il y en a une. */
  session: string | null;
}

const ISO_DOW: Record<string, number> = { lun: 1, mar: 2, mer: 3, jeu: 4, ven: 5, sam: 6, dim: 7 };

/**
 * Type de journée d'une diète hebdo dont les jours diffèrent vraiment (sinon
 * null : inutile d'afficher « jour repos » si on mange pareil tous les jours).
 * Ordre de confiance : la note du coach sur ce jour, puis les séances du
 * programme, puis les calories (les jours les plus hauts sont les jours
 * d'entraînement).
 */
export function dayKindOf(
  plan: DietPlanWithMeals | null,
  date: string,
  trainingDays: TrainingDay[] = [],
  choice: VariantChoice = {}
): DayKindInfo | null {
  if (!plan || plan.structure !== "weekly") return null;
  // Une semaine type quelconque : un plan hebdo dépend du jour de semaine.
  const ref = new Date(`${date}T12:00:00`);
  const monday = new Date(ref);
  monday.setDate(ref.getDate() - ((ref.getDay() + 6) % 7));
  const kcals: number[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    kcals.push(planTotals(planItemsFor(plan, iso, iso === date ? choice : {})).calories);
  }
  const max = Math.max(...kcals);
  const min = Math.min(...kcals);
  if (max <= 0 || max - min < Math.max(150, max * 0.06)) return null;
  const dow = dowOf(date);
  const kcal = planTotals(planItemsFor(plan, date, choice)).calories;
  const weekday = ISO_DOW[dow] ?? 1;
  const session = trainingDays.find((t) => t.weekday === weekday)?.label ?? null;
  const note = normalize(plan.day_notes?.[dow] ?? "");
  let kind: DayKind;
  if (/\b(repos|off|rest|recup)/.test(note)) kind = "rest";
  else if (/\b(high|recharge|refeed)/.test(note)) kind = "high";
  else if (/entrain|training|seance|jambe|push|pull|legs|upper|lower|full ?body|haut du corps|bas du corps/.test(note)) kind = "training";
  else if (trainingDays.length > 0) kind = session ? "training" : "rest";
  else kind = kcal >= (max + min) / 2 ? "training" : "rest";
  return { kind, kcal, session };
}

// ── Taux de suivi ────────────────────────────────────────────────────────

export interface DayAdherence {
  /** 0 à 100, null sans aucune donnée. */
  pct: number | null;
  /** checks : cases cochées ; estime : d'après les calories notées. */
  basis: "checks" | "estime" | null;
  answered: number;
  total: number;
}

export function dayAdherence(input: {
  slots: string[];
  status: Record<string, MealStatus | undefined>;
  consumedKcal: number;
  targetKcal: number;
}): DayAdherence {
  const total = input.slots.length;
  const answered = input.slots.filter((s) => input.status[s]).length;
  if (total > 0 && answered > 0) {
    const score = input.slots.reduce((sum, s) => sum + (input.status[s] ? STATUS_SCORE[input.status[s]!] : 0), 0);
    return { pct: Math.round((score / total) * 100), basis: "checks", answered, total };
  }
  if (input.consumedKcal > 0 && input.targetKcal > 0) {
    const ratio = (input.consumedKcal / input.targetKcal) * 100;
    return { pct: Math.max(0, Math.round(100 - Math.abs(100 - ratio))), basis: "estime", answered, total };
  }
  return { pct: null, basis: null, answered, total };
}

// ── Liste de courses ─────────────────────────────────────────────────────

export const RAYONS = [
  "Fruits et légumes",
  "Boucherie et volaille",
  "Poissonnerie",
  "Crèmerie et œufs",
  "Épicerie salée",
  "Épicerie sucrée",
  "Boissons",
  "Compléments",
  "Autres",
] as const;
export type Rayon = (typeof RAYONS)[number];

export function rayonOf(food: Pick<Food, "name" | "category">): Rayon {
  const fam = foodFamily(food);
  const c = normalize(food.category ?? "");
  const n = normalize(food.name);
  if (fam === "legume" || fam === "fruit") return c.includes("seche") ? "Épicerie sucrée" : "Fruits et légumes";
  if (fam === "proteine") {
    if (c.includes("oeuf") || /\boeuf/.test(n)) return "Crèmerie et œufs";
    if (c.includes("poisson")) return "Poissonnerie";
    return "Boucherie et volaille";
  }
  if (fam === "laitier") return "Crèmerie et œufs";
  if (fam === "feculent" || fam === "legumineuse" || fam === "sauce" || fam === "gras") return "Épicerie salée";
  if (fam === "sucre") return "Épicerie sucrée";
  if (fam === "boisson") return "Boissons";
  if (fam === "poudre") return "Compléments";
  return "Autres";
}

export interface ShoppingLine {
  foodId: string;
  food: Food;
  grams: number;
  rayon: Rayon;
  /** Nombre de jours où l'aliment apparaît sur la période. */
  days: number;
}

function addDays(date: string, delta: number): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Besoins du plan sur `days` jours à partir de `start`, jour par jour (un
 * plan hebdo n'a pas les mêmes repas le lundi et le samedi), dans l'option
 * choisie pour chaque repas quand elle est connue (sinon l'option 1).
 */
export function aggregatePlan(
  plan: DietPlanWithMeals | null,
  start: string,
  days: number,
  choiceFor: (date: string) => VariantChoice = () => ({}),
  /** Un seul repas de la journée ; null pour tous. */
  slot: string | null = null
): ShoppingLine[] {
  if (!plan) return [];
  const map = new Map<string, ShoppingLine>();
  for (let i = 0; i < days; i++) {
    const date = addDays(start, i);
    const seenToday = new Set<string>();
    for (const item of planItemsFor(plan, date, choiceFor(date))) {
      if (slot && item.slot !== slot) continue;
      const line = map.get(item.food.id) ?? { foodId: item.food.id, food: item.food, grams: 0, rayon: rayonOf(item.food), days: 0 };
      line.grams += item.grams;
      if (!seenToday.has(item.food.id)) {
        line.days += 1;
        seenToday.add(item.food.id);
      }
      map.set(item.food.id, line);
    }
  }
  return [...map.values()].sort(
    (a, b) => RAYONS.indexOf(a.rayon) - RAYONS.indexOf(b.rayon) || a.food.name.localeCompare(b.food.name, "fr")
  );
}

/** Quantité à acheter arrondie vers le haut (10 g, ou 50 g au-delà de 500 g). */
export function roundUpForShopping(g: number): number {
  if (g <= 0) return 0;
  return g > 500 ? Math.ceil(g / 50) * 50 : Math.ceil(g / 10) * 10;
}

/** Recette de l'appli qui utilise le plus d'aliments du repas (au moins 2), pour la vue cuisine. */
export function matchRecipe<R extends { ingredients: string[] }>(recipes: R[], foods: Pick<Food, "name">[]): R | null {
  const keys = [...new Set(foods.map((f) => normalize(f.name).replace(/[(),].*$/, "").split(/\s+/)[0]).filter((k) => k.length >= 3))];
  if (keys.length < 2) return null;
  let best: R | null = null;
  let bestScore = 1;
  for (const r of recipes) {
    const text = normalize(r.ingredients.join(" "));
    let score = 0;
    // Début de mot uniquement : « riz » compte (3 lettres), mais pas dans « chorizo ».
    for (const k of keys) if (new RegExp(`(^|[^a-z])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text)) score++;
    if (score > bestScore || (score === bestScore && best && r.ingredients.length < best.ingredients.length)) {
      if (score >= 2) {
        best = r;
        bestScore = score;
      }
    }
  }
  return best && bestScore >= Math.min(3, Math.max(2, Math.ceil(keys.length / 2))) ? best : null;
}
