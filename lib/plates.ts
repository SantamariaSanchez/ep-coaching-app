// Compteur de disques par côté (PPS, « plates per side ») pour le logbook.
//
// Demande d'Emmanuel (16/12/2026) : « dans le logbook ce serait bien d'avoir
// un compteur de plaques par côté, en pps, mais bien fait ». Deux sens :
//   - la charge totale tapée → quels disques mettre de chaque côté ;
//   - les disques posés d'un côté (un tap par disque) → la charge totale.
// Module PUR, testé dans lib/__tests__/plates.test.ts.

/** Disques standards d'une salle, en kg, du plus lourd au plus léger. */
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

/** Barres proposées : olympique homme, femme, technique, puis « sans barre »
 *  (presse à cuisses, hack squat, machines chargées par disques). */
export const BAR_OPTIONS = [20, 15, 10, 0] as const;

export interface PlateLoad {
  /** Disques d'un côté, du plus lourd au plus léger. */
  perSide: number[];
  /** Ce qui manque par côté pour tomber pile sur la charge (0 si exact). */
  remainderPerSide: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Disques à mettre de chaque côté pour atteindre `total` avec une barre de `bar` kg. */
export function platesPerSide(total: number, bar: number, plates: readonly number[] = PLATES): PlateLoad {
  if (!Number.isFinite(total) || total <= bar) return { perSide: [], remainderPerSide: 0 };
  let left = round2((total - bar) / 2);
  const perSide: number[] = [];
  for (const p of plates) {
    while (left + 1e-9 >= p) {
      perSide.push(p);
      left = round2(left - p);
    }
  }
  return { perSide, remainderPerSide: left };
}

/** Charge totale d'une barre chargée des disques `perSide` de chaque côté. */
export function totalFromPlates(bar: number, perSide: readonly number[]): number {
  return round2(bar + 2 * perSide.reduce((a, b) => a + b, 0));
}

/** Regroupe les disques d'un côté : « 20 + 2 × 10 + 2,5 ». */
export function formatPerSide(perSide: readonly number[]): string {
  const counts: [number, number][] = [];
  for (const p of perSide) {
    const last = counts[counts.length - 1];
    if (last && last[0] === p) last[1]++;
    else counts.push([p, 1]);
  }
  return counts
    .map(([p, n]) => `${n > 1 ? `${n} × ` : ""}${String(p).replace(".", ",")}`)
    .join(" + ");
}

function norm(v: string): string {
  return v.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

// Jamais de disques par côté : haltères, poulies, machines à plaque sélecteur,
// poids du corps, landmine et T-bar (chargés d'un seul bout), barre fixe.
const NOT_PLATES = /haltere|dumbbell|kettlebell|poulie|cable|elastique|poids du corps|landmine|t-bar|barre fixe|traction|dips|tirage|pulldown|goblet|pistol|saut|jump|zercher sac/;
// Chargés par disques sur un chariot ou des bras (pas de barre à compter).
const SLED = /presse a cuisses|leg press|hack squat|belt squat|pendulum|pendulaire|mollets a la presse|machine a disques|iso-?laterale|hammer strength/;
// Barre libre ou guidée chargée des deux côtés.
const BARBELL = /\bbarre\b|\bez\b|smith|souleve de terre|deadlift|developpe couche|developpe incline|developpe decline|developpe militaire|hip thrust|good morning|\brdl\b|roumain|front squat|back squat|squat barre|^squat$|bench press|overhead press/;

/** Exercice chargé avec des disques de chaque côté (barre, Smith, presse, hack, machine à disques). */
export function isPlateLoaded(name: string | null | undefined): boolean {
  if (!name) return false;
  const n = norm(name).trim();
  if (NOT_PLATES.test(n)) return false;
  if (SLED.test(n)) return true;
  if (/machine/.test(n)) return false;
  return BARBELL.test(n);
}

/** Barre par défaut : 0 sur presse, hack ou machine à disques ; 10 sur barre EZ ; 20 sinon. */
export function defaultBar(name: string | null | undefined): number {
  if (!name) return 20;
  const n = norm(name);
  if (SLED.test(n)) return 0;
  if (/\bez\b/.test(n)) return 10;
  return 20;
}

/** Couleurs de disques façon compétition, pour reconnaître le disque d'un coup d'œil. */
export const PLATE_COLORS: Record<string, string> = {
  "25": "#D62828",
  "20": "#1D4ED8",
  "15": "#E8B500",
  "10": "#15803D",
  "5": "#F1F1F1",
  "2.5": "#3F3F46",
  "1.25": "#A1A1AA",
};

/** Hauteur relative d'un disque (diamètre), 1 = disque de 20/25. */
export function plateSize(p: number): number {
  if (p >= 20) return 1;
  if (p >= 15) return 0.88;
  if (p >= 10) return 0.76;
  if (p >= 5) return 0.58;
  if (p >= 2.5) return 0.46;
  return 0.38;
}
