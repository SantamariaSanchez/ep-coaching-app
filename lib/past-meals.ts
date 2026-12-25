/**
 * Un repas déjà mangé se remet en un tap. D'abord ceux du même moment de la journée,
 * et une fois au plus le dernier plat de l'autre grand repas : quand on cuisine pour
 * plusieurs fois, le dîner d'hier est le déjeuner d'aujourd'hui.
 */
import { addDaysToDateStr } from "@/lib/live-time";

/** `dish` : une recette notée en 1 ligne, donc un plat à elle seule. */
export interface EatenFood { foodId: string; grams: number; dish?: boolean }
export interface PastMealRow {
  date: string;
  slot: string;
  /** 0 = le même jour. */
  daysBefore: number;
  items: EatenFood[];
}

const SAME_MOMENT_MAX = 3;
/** Au-delà, un plat cuisiné n'est plus au frigo. */
const LEFTOVER_DAYS = 2;
const OTHER_MEAL: Record<string, string> = { lunch: "dinner", dinner: "lunch" };

/** `eaten` ne rend que ce qui a vraiment été mangé ce jour-là, à ce repas. */
export function pastMeals(dates: string[], date: string, slot: string, eaten: (date: string, slot: string) => EatenFood[]): PastMealRow[] {
  const other = OTHER_MEAL[slot];
  const known = new Set(dates);
  const moments: { date: string; slot: string; daysBefore: number }[] = [];
  const days = [...new Set(dates)].filter((d) => d < date).sort().reverse();
  // Au dîner, le déjeuner du jour compte déjà comme un reste.
  if (slot === "dinner" && known.has(date)) moments.push({ date, slot: "lunch", daysBefore: 0 });
  for (const d of days) {
    const daysBefore = Array.from({ length: LEFTOVER_DAYS }, (_, i) => i + 1).find((n) => addDaysToDateStr(date, -n) === d) ?? LEFTOVER_DAYS + 1;
    // Le soir passe avant le midi du même jour : du plus récent au plus ancien.
    const slots = other && daysBefore <= LEFTOVER_DAYS ? ["dinner", "lunch"] : [slot];
    for (const s of slots) moments.push({ date: d, slot: s, daysBefore });
  }

  const out: PastMealRow[] = [];
  const seen = new Set<string>();
  let same = 0;
  let leftover = 0;
  for (const m of moments) {
    const isSame = m.slot === slot;
    if (isSame ? same >= SAME_MOMENT_MAX : leftover >= 1) continue;
    const items = eaten(m.date, m.slot);
    // Un reste, c'est un plat : une pomme ou un yaourt n'en est pas un.
    if (!items.length || (!isSame && items.length < 2 && !items[0].dish)) continue;
    const sig = items.map((i) => i.foodId).sort().join("|");
    if (seen.has(sig)) continue;
    seen.add(sig);
    if (isSame) same++; else leftover++;
    out.push({ ...m, items });
    if (same >= SAME_MOMENT_MAX && (!other || leftover >= 1)) break;
  }
  return out;
}

/** « Hier soir », « Ce midi » : le reste se nomme par son moment. `null` = le nom du jour suffit. */
export function leftoverLabel(row: PastMealRow, slot: string): string | null {
  if (row.slot === slot) return null;
  if (row.slot === "dinner") return row.daysBefore === 1 ? "Hier soir" : "Avant-hier soir";
  return row.daysBefore === 0 ? "Ce midi" : row.daysBefore === 1 ? "Hier midi" : "Avant-hier midi";
}
