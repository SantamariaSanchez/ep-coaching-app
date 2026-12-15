/**
 * Portions d'une recette : les valeurs (kcal, macros, quantités) sont données pour 1 portion.
 * Ces fonctions multiplient l'affichage, sans rien écrire en base.
 */

export const PORTIONS_MIN = 1;
export const PORTIONS_MAX = 8;

const LEADING_QTY = /^(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?)(\s*)([\s\S]*)$/;
const MASS_OR_VOLUME = /^(g|kg|mg|ml|cl|dl|l)\b/i;

function parseQty(raw: string): number {
  if (raw.includes("/")) {
    const [a, b] = raw.split("/").map((x) => Number(x.trim()));
    return b ? a / b : NaN;
  }
  return Number(raw.replace(",", "."));
}

function formatCount(n: number): string {
  const r = Math.round(n * 4) / 4;
  const whole = Math.floor(r);
  const frac = r - whole;
  const fracStr = frac === 0.25 ? "1/4" : frac === 0.5 ? "1/2" : frac === 0.75 ? "3/4" : "";
  if (!fracStr) return String(whole);
  return whole === 0 ? fracStr : `${whole} ${fracStr}`;
}

function formatMass(n: number): string {
  if (n >= 20) return String(Math.round(n / 5) * 5);
  return String(Math.round(n * 10) / 10).replace(".", ",");
}

/** « 120g de poulet » × 2 → « 240g de poulet ». Un ingrédient sans quantité en tête reste tel quel. */
export function scaleIngredient(text: string, factor: number): string {
  if (factor === 1) return text;
  const m = text.match(LEADING_QTY);
  if (!m) return text;
  const qty = parseQty(m[1]);
  if (!Number.isFinite(qty) || qty <= 0) return text;
  const scaled = qty * factor;
  const rest = m[3];
  const formatted = MASS_OR_VOLUME.test(rest) ? formatMass(scaled) : formatCount(scaled);
  return `${formatted}${m[2]}${rest}`;
}

export function clampPortions(n: number): number {
  if (!Number.isFinite(n)) return PORTIONS_MIN;
  return Math.min(PORTIONS_MAX, Math.max(PORTIONS_MIN, Math.round(n)));
}
