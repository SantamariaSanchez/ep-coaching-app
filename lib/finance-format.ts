import { frNumber } from "./fr-number";

/** Un montant en euros : sans centimes quand ils sont ronds (« 45 € », « 12,99 € »). */
export function eur(n: number): string {
  const digits = Math.abs(n % 1) < 0.005 ? 0 : 2;
  return `${frNumber(n, { minimumFractionDigits: digits, maximumFractionDigits: digits })} €`;
}

/** Sans centimes, pour un grand chiffre. */
export function eurRound(n: number): string {
  return `${frNumber(Math.round(n))} €`;
}

/** Un montant tapé à la main (« 1 200,50 ») ; null si ce n'est pas un nombre positif. */
export function parseEuros(raw: string): number | null {
  const n = Number.parseFloat(raw.replace(/[\s€]/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}
