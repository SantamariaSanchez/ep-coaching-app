import type { FoodLogWithFood } from "@/utils/nutrition";

export interface ShoppingListItem {
  foodId: string;
  name: string;
  category: string;
  totalGrams: number;
}

// Ordre d'affichage façon rayons de supermarché plutôt qu'alphabétique brut.
export const CATEGORY_ORDER = [
  "Viandes", "Poissons", "Oeufs", "Laitiers",
  "Feculents", "Cereales", "Legumineuses",
  "Legumes", "Fruits",
  "Oleagineux", "Sauces",
  "Boissons", "Sucreries", "Complements", "Divers",
];

// Sans plan : ce qui a vraiment été mangé sur la période, au moins 2 fois,
// pour ne pas remplir la liste d'aliments mangés une fois par hasard.
export function habitsList(logs: FoodLogWithFood[], today: string, days = 7): ShoppingListItem[] {
  const since = new Date(Date.parse(today) - days * 86400000).toISOString().slice(0, 10);
  const perFood = new Map<string, { name: string; category: string; grams: number; count: number }>();
  for (const log of logs) {
    if (!log.food_id || !log.foods || log.logged_at < since) continue;
    const food = perFood.get(log.food_id) ?? { name: log.foods.name, category: log.foods.category ?? "Divers", grams: 0, count: 0 };
    food.grams += log.quantity_g;
    food.count += 1;
    perFood.set(log.food_id, food);
  }
  return [...perFood]
    .filter(([, f]) => f.count >= 2)
    .map(([foodId, f]) => ({ foodId, name: f.name, category: f.category, totalGrams: Math.round(f.grams / 10) * 10 }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

// Idées de sources d'aliments par macro — pour varier en mode flexible,
// sans dépendre uniquement de ce qui a déjà été loggé.
export const FOOD_IDEAS: { key: "proteine" | "glucide" | "lipide"; label: string; items: string[] }[] = [
  {
    key: "proteine",
    label: "Sources de protéines",
    items: [
      "Poulet, dinde", "Bœuf, veau maigre", "Poisson blanc (cabillaud, colin)",
      "Poisson gras (saumon, maquereau)", "Œufs", "Skyr / fromage blanc 0%",
      "Cottage cheese", "Tofu, tempeh", "Lentilles, pois chiches, haricots rouges",
      "Protéine en poudre (whey ou végétale)",
    ],
  },
  {
    key: "glucide",
    label: "Sources de glucides",
    items: [
      "Riz (blanc, basmati, complet)", "Pâtes (blanches ou complètes)",
      "Pomme de terre, patate douce", "Quinoa, boulgour", "Avoine (flocons)",
      "Pain complet", "Fruits frais (banane, pomme, baies)", "Légumineuses",
    ],
  },
  {
    key: "lipide",
    label: "Sources de lipides",
    items: [
      "Huile d'olive", "Avocat", "Amandes, noix, noisettes",
      "Beurre de cacahuète (naturel)", "Graines (chia, lin, courge)",
      "Poissons gras", "Fromage (avec modération)",
    ],
  },
];

/** Ce qui est coché ou ajouté, gardé sur l'appareil. */
export interface Cart {
  planKey: string;
  days: number;
  /** Un seul repas, ou null pour tous. */
  slot: string | null;
  checked: string[];
  extra: string[];
  /** Dernier jour où on y a touché. */
  on: string;
}

export const EMPTY_CART: Cart = { planKey: "", days: 7, slot: null, checked: [], extra: [], on: "" };
/** Au bout de 3 jours sans y toucher, ce sont de nouvelles courses : rien n'est coché. */
const CART_DAYS = 3;

export function cleanCart(raw: unknown, planKey: string, today: string): Cart {
  if (!raw || typeof raw !== "object") return EMPTY_CART;
  const c = raw as Partial<Cart>;
  const strings = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);
  const age = (Date.parse(today) - Date.parse(c.on ?? "")) / 86400000;
  const fresh = age >= 0 && age < CART_DAYS;
  const same = c.planKey === planKey;
  const checked = fresh ? strings(c.checked) : [];
  return {
    planKey,
    days: [1, 3, 7, 14].includes(Number(c.days)) ? Number(c.days) : 7,
    slot: same && typeof c.slot === "string" ? c.slot : null,
    checked: same ? checked : checked.filter((x) => x.startsWith("mine:")),
    // Un article acheté la dernière fois ne revient pas dans la nouvelle liste.
    extra: fresh ? strings(c.extra) : strings(c.extra).filter((x) => !strings(c.checked).includes(`mine:${x}`)),
    on: c.on ?? "",
  };
}
