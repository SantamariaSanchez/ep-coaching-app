// « Ce qui change dans ton plan » (2026-12-16, transcript ThePrepDad
// « coaching féminin » : dire au client ce que fait le coach et ce qui
// change). Quand le coach modifie le plan, la cliente voit en une carte ce
// qui a bougé depuis sa dernière visite. Fonctions pures, testées.

export interface PlanLine {
  slot: string;
  day: string | null;
  variant: number;
  foodId: string;
  name: string;
  grams: number;
}

export type PlanChange =
  | { kind: "ajout"; slot: string; name: string; grams: number }
  | { kind: "retrait"; slot: string; name: string; grams: number }
  | { kind: "quantite"; slot: string; name: string; from: number; to: number };

const keyOf = (l: PlanLine) => `${l.day ?? "*"}|${l.slot}|${l.variant}|${l.foodId}`;

/** Instantané compact du plan, à garder sur l'appareil. */
export function planSnapshot(meals: { meal_slot: string; food_id: string; quantity_g: number; day_of_week: string | null; variant_group?: number | null; foods?: { name: string } | null }[]): PlanLine[] {
  return meals.map((m) => ({
    slot: m.meal_slot,
    day: m.day_of_week,
    variant: m.variant_group ?? 1,
    foodId: m.food_id,
    name: m.foods?.name ?? "",
    grams: Math.round(Number(m.quantity_g)),
  }));
}

/** Différences entre l'ancien et le nouveau plan, une ligne par aliment (dédoublonné sur les jours). */
export function diffPlans(before: PlanLine[], after: PlanLine[]): PlanChange[] {
  const a = new Map(before.map((l) => [keyOf(l), l]));
  const b = new Map(after.map((l) => [keyOf(l), l]));
  const out: PlanChange[] = [];
  const seen = new Set<string>();
  const push = (c: PlanChange) => {
    const sig = JSON.stringify(c);
    if (seen.has(sig)) return;
    seen.add(sig);
    out.push(c);
  };
  for (const [k, n] of b) {
    const o = a.get(k);
    if (!o) push({ kind: "ajout", slot: n.slot, name: n.name, grams: n.grams });
    else if (o.grams !== n.grams) push({ kind: "quantite", slot: n.slot, name: n.name, from: o.grams, to: n.grams });
  }
  for (const [k, o] of a) if (!b.has(k)) push({ kind: "retrait", slot: o.slot, name: o.name, grams: o.grams });
  return out;
}
