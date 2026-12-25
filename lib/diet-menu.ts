// Une journée de repas remplie toute seule sur les calories de la personne.
// Les aliments viennent du catalogue de l'appli (jamais inventés), filtrés par
// régime, allergies et aliments détestés ; les grammes sont ajustés ensuite
// sur ses macros, dans des portions qu'on sert vraiment. Module pur, testé.

import type { Food } from "@/utils/nutrition";
import type { DietType } from "@/lib/diet-models";

export interface MenuTargets { calories: number; proteins: number; carbs: number; fats: number }
export interface MenuItem { slot: string; food: Food; grams: number }

type Role = "p" | "c" | "f" | "fixe";
interface Part { names: string[]; role: Role; grams: number; min: number; max: number; step?: number }

/** Repas selon le nombre voulu par jour. */
export const MENU_SLOTS: Record<number, string[]> = {
  3: ["breakfast", "lunch", "dinner"],
  4: ["breakfast", "lunch", "afternoon", "dinner"],
  5: ["breakfast", "morning", "lunch", "afternoon", "dinner"],
};

const LACTES = ["Skyr nature", "Fromage blanc 0%", "Yaourt soja nature"];
const PLATS = ["Poulet blanc cuit", "Saumon cuit", "Dinde escalope", "Cabillaud cuit", "Steak haché 5%", "Thon au naturel (boîte)", "Crevettes cuites"];
const VEGE = ["Tofu ferme", "Oeuf entier cuit", "Tempeh", "Tofu fumé"];
const FECULENTS = ["Riz basmati cuit", "Pomme de terre cuite", "Pâtes complètes (cuites)", "Quinoa cuit", "Patate douce cuite"];
const LEGUMES = ["Haricots verts cuits", "Brocoli cuit", "Courgette cuite", "Carotte cuite", "Épinards cuits"];
const FRUITS = ["Banane", "Pomme", "Kiwi", "Orange", "Fraises", "Myrtilles"];
const GRAS = ["Amandes", "Beurre de cacahuète", "Noix", "Noix de cajou"];

const fruit = (grams = 130): Part => ({ names: FRUITS, role: "fixe", grams, min: grams, max: grams });
const laitage = (grams: number): Part => ({ names: LACTES, role: "p", grams, min: 100, max: 300, step: 10 });
const gras = (grams: number): Part => ({ names: GRAS, role: "f", grams, min: 5, max: 35, step: 5 });
/** Pour une journée sans laitage ni viande : la poudre végétale tient les protéines. */
const poudre: Part = { names: ["Protéine de pois (poudre)", "Protéine végétale (pois/riz)"], role: "p", grams: 25, min: 15, max: 45, step: 5 };

function breakfast(seed: number, plant: boolean): Part[] {
  if (seed % 2 === 1 && !plant) return [
    { names: ["Pain complet", "Pain sans gluten"], role: "c", grams: 80, min: 30, max: 160, step: 10 },
    { names: ["Oeuf entier cuit", ...LACTES], role: "p", grams: 110, min: 110, max: 165, step: 55 },
    laitage(150),
    fruit(),
  ];
  return [
    { names: ["Flocons d'avoine"], role: "c", grams: 50, min: 20, max: 110, step: 5 },
    laitage(200),
    ...(plant ? [poudre] : []),
    fruit(),
    gras(15),
  ];
}

const snack = (plant: boolean): Part[] => [laitage(170), ...(plant ? [poudre] : []), fruit(150), gras(15)];

const plate = (): Part[] => [
  { names: [], role: "p", grams: 130, min: 80, max: 240, step: 10 },
  { names: FECULENTS, role: "c", grams: 180, min: 50, max: 420, step: 10 },
  { names: LEGUMES, role: "fixe", grams: 150, min: 150, max: 150 },
  { names: ["Huile d'olive", "Huile olive"], role: "f", grams: 10, min: 5, max: 20, step: 5 },
];

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

interface Ask {
  foods: Food[];
  /** Null : portions courantes, sans viser de chiffre. */
  targets: MenuTargets | null;
  diet: DietType;
  /** Change les aliments (un autre jour, une autre idée). */
  seed?: number;
  /** Allergies et aliments détestés. */
  allowed: (food: Food) => boolean;
}

/** Une journée entière. */
export function buildMenu({ meals, ...ask }: Ask & { meals: number }): MenuItem[] {
  return build(MENU_SLOTS[Math.min(5, Math.max(3, Math.round(meals)))], ask);
}

/** Ce que pèse un repas dans une journée. */
const SHARE: Record<string, number> = { breakfast: 0.25, lunch: 0.3, dinner: 0.3 };

/** Un seul repas, à la taille de la journée visée. */
export function buildMeal({ slot, targets, ...ask }: Ask & { slot: string }): MenuItem[] {
  const k = SHARE[slot] ?? 0.15;
  return build([slot], { ...ask, targets: targets && { calories: targets.calories * k, proteins: targets.proteins * k, carbs: targets.carbs * k, fats: targets.fats * k } });
}

function build(slots: string[], { foods, targets, diet, seed = 0, allowed }: Ask): MenuItem[] {
  const byName = new Map(foods.filter((f) => !f.is_custom).map((f) => [plain(f.name), f]));
  const ok = (name: string) => {
    const f = byName.get(plain(name));
    if (!f || !allowed(f)) return null;
    // Régime pas vérifié sur l'aliment : on ne le propose pas d'office.
    if (diet !== "omnivore" && !f.diet_tags?.includes(diet)) return null;
    return f;
  };
  const used = new Set<string>();
  const pick = (names: string[], turn: number): Food | null => {
    const list = names.map(ok).filter((f): f is Food => !!f);
    if (!list.length) return null;
    for (let i = 0; i < list.length; i++) {
      const f = list[(turn + i) % list.length];
      if (!used.has(f.id)) return f;
    }
    return list[turn % list.length];
  };

  const plant = diet === "vegan" || !ok("Skyr nature") && !ok("Fromage blanc 0%");
  const mains = diet === "omnivore" ? PLATS : diet === "pescetarien" ? [...PLATS, ...VEGE] : VEGE;
  const out: (MenuItem & Part)[] = [];
  slots.forEach((slot, at) => {
    const parts = slot === "breakfast" ? breakfast(seed, plant) : slot === "lunch" || slot === "dinner" ? plate() : snack(plant);
    for (const part of parts) {
      const names = part.names.length ? part.names : [...mains, ...PLATS, ...VEGE];
      // Un laitage ou l'huile peut revenir dans la journée, un plat non.
      const f = pick(names, names === part.names && (part.names === LACTES || part.role === "f" && part.names !== GRAS) ? 0 : seed + at);
      if (!f) continue;
      const same = out.find((x) => x.slot === slot && x.food.id === f.id);
      if (same) continue;
      used.add(f.id);
      const egg = /oeuf/.test(plain(f.name));
      out.push({ slot, food: f, ...part, ...(/tofu ferme/.test(plain(f.name)) ? { max: 320 } : egg ? { grams: 110, min: 110, max: 220, step: 55 } : part.step === 55 ? { grams: 200, min: 100, max: 300, step: 10 } : {}) });
    }
  });

  if (targets) fit(out, targets);
  return out.map(({ slot, food, grams }) => ({ slot, food, grams }));
}

const MACRO = { p: "proteins_per_100", c: "carbs_per_100", f: "fats_per_100" } as const;

/** Rapproche la journée des macros, groupe par groupe, sans sortir des portions courantes. */
function fit(items: (MenuItem & Part)[], t: MenuTargets) {
  const total = (k: (typeof MACRO)[keyof typeof MACRO]) => items.reduce((a, i) => a + (Number(i.food[k]) * i.grams) / 100, 0);
  const goal = { p: t.proteins, c: t.carbs, f: t.fats };
  for (let turn = 0; turn < 24; turn++) {
    for (const role of ["p", "f", "c"] as const) {
      const group = items.filter((i) => i.role === role);
      const mine = group.reduce((a, i) => a + (Number(i.food[MACRO[role]]) * i.grams) / 100, 0);
      if (!mine) continue;
      const scale = Math.max(0.1, (goal[role] - (total(MACRO[role]) - mine)) / mine);
      for (const i of group) i.grams = Math.min(i.max, Math.max(i.min, i.grams * scale));
    }
  }
  for (const i of items) {
    const step = i.step ?? 5;
    i.grams = Math.min(i.max, Math.max(i.min, Math.round(i.grams / step) * step));
  }
}
