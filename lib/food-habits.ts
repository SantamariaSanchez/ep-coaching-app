// Habitudes de quantité (2026-12-15) : plus on note, plus l'appli propose
// d'office SA quantité habituelle, repas par repas. Ce n'est pas une règle
// de nutrition (aucun chiffre du coaching ici) : seulement ce que la
// personne a elle-même noté, pour taper moins.

export interface LoggedQty {
  food_id: string | null;
  meal_slot: string | null;
  quantity_g: number;
  logged_at: string;
}

export interface FoodHabits {
  /** foodId → slot → quantités, de la plus récente à la plus ancienne. */
  bySlot: Map<string, Map<string, number[]>>;
  /** foodId → quantités, de la plus récente à la plus ancienne. */
  all: Map<string, number[]>;
}

export function buildFoodHabits(logs: LoggedQty[]): FoodHabits {
  const sorted = [...logs].filter((l) => l.food_id && Number(l.quantity_g) > 0).sort((a, b) => (a.logged_at < b.logged_at ? 1 : a.logged_at > b.logged_at ? -1 : 0));
  const bySlot = new Map<string, Map<string, number[]>>();
  const all = new Map<string, number[]>();
  for (const l of sorted) {
    const id = l.food_id!;
    const g = Math.round(Number(l.quantity_g));
    (all.get(id) ?? all.set(id, []).get(id)!).push(g);
    const slot = l.meal_slot ?? "";
    const m = bySlot.get(id) ?? bySlot.set(id, new Map()).get(id)!;
    (m.get(slot) ?? m.set(slot, []).get(slot)!).push(g);
  }
  return { bySlot, all };
}

/** Quantité la plus souvent notée ; à égalité, la plus récente. */
function mostFrequent(list: number[] | undefined): number | null {
  if (!list || list.length === 0) return null;
  const count = new Map<number, number>();
  for (const g of list) count.set(g, (count.get(g) ?? 0) + 1);
  let best = list[0];
  for (const g of list) if ((count.get(g) ?? 0) > (count.get(best) ?? 0)) best = g;
  return best;
}

/** Sa quantité habituelle pour cet aliment à ce repas, sinon à n'importe quel repas. */
export function habitualGrams(h: FoodHabits, foodId: string, slot: string): number | null {
  return mostFrequent(h.bySlot.get(foodId)?.get(slot)) ?? mostFrequent(h.all.get(foodId));
}

/** Ses quantités déjà notées pour cet aliment, les plus fréquentes d'abord (max `n`). */
export function usualQuantities(h: FoodHabits, foodId: string, n = 3): number[] {
  const list = h.all.get(foodId) ?? [];
  const count = new Map<number, number>();
  const firstSeen = new Map<number, number>();
  list.forEach((g, i) => {
    count.set(g, (count.get(g) ?? 0) + 1);
    if (!firstSeen.has(g)) firstSeen.set(g, i);
  });
  return [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || firstSeen.get(a)! - firstSeen.get(b)!).slice(0, n);
}
