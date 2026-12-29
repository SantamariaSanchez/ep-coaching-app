// Les mini-jeux du temps de repos (29/12/2026) : facultatifs, un pouce suffit,
// une partie tient dans un repos. Ici les règles, sans écran, pour les tester.

export type RestGame = "disques" | "reflexe" | "memoire";
export const REST_GAMES: { id: RestGame; label: string; how: string }[] = [
  { id: "disques", label: "Les disques", how: "Touche pour poser le disque pile sur l'autre." },
  { id: "reflexe", label: "Réflexe", how: "Touche dès que ça s'allume." },
  { id: "memoire", label: "Mémoire", how: "Refais la suite dans l'ordre." },
];

// ── Les disques ──────────────────────────────────────────────────────────────
export interface Plate { x: number; w: number }
/** Largeur du terrain : 100. */
export const FIRST_PLATE: Plate = { x: 22, w: 56 };
/** En dessous de cet écart, c'est pile : le disque ne perd rien. */
export const PERFECT = 1.8;

/** Pose un disque sur le précédent. Ce qui dépasse tombe ; null : à côté. */
export function dropPlate(prev: Plate, x: number): { plate: Plate; perfect: boolean } | null {
  const gap = x - prev.x;
  if (Math.abs(gap) <= PERFECT) return { plate: { ...prev }, perfect: true };
  const left = Math.max(prev.x, x), right = Math.min(prev.x + prev.w, x + prev.w);
  return right - left < 1 ? null : { plate: { x: left, w: right - left }, perfect: false };
}
/** Trois « pile » de suite rendent un peu de largeur. */
export function regrow(p: Plate, streak: number): Plate {
  if (streak < 3 || p.w >= FIRST_PLATE.w) return p;
  const w = Math.min(FIRST_PLATE.w, p.w + 4);
  return { x: Math.max(0, Math.min(100 - w, p.x - (w - p.w) / 2)), w };
}
/** Unités par seconde : ça accélère doucement, puis plafonne. */
export const plateSpeed = (n: number): number => Math.min(118, 46 + n * 3.4);
/** Va et vient d'un bord à l'autre, le disque dépasse un peu des 2 côtés. */
export function platePosition(w: number, seconds: number, n: number): number {
  const min = -w * 0.55, span = 100 - w * 0.9 + w; // d'un bord à l'autre
  const d = (seconds * plateSpeed(n)) % (span * 2);
  const at = d < span ? d : span * 2 - d;
  return n % 2 ? min + at : min + span - at;
}

// ── Réflexe ──────────────────────────────────────────────────────────────────
export const REFLEX_ROUNDS = 5;
/** Moyenne des essais, le plus lent mis de côté : un raté ne gâche pas la partie. */
export function reflexScore(times: number[]): number {
  if (!times.length) return 0;
  const kept = times.length > 2 ? [...times].sort((a, b) => a - b).slice(0, -1) : times;
  return Math.round(kept.reduce((s, x) => s + x, 0) / kept.length);
}

// ── Mémoire ──────────────────────────────────────────────────────────────────
export const PADS = 4;
/** Une touche de plus, jamais 3 fois la même de suite. */
export function nextPad(seq: number[], rnd: number = Math.random()): number {
  const [a, b] = [seq[seq.length - 1], seq[seq.length - 2]];
  const free = Array.from({ length: PADS }, (_, i) => i).filter((i) => !(a === b && i === a));
  return free[Math.min(free.length - 1, Math.floor(rnd * free.length))];
}

/** Réflexe : le plus petit gagne. Les 2 autres : le plus grand. */
export const isBetter = (game: RestGame, score: number, best: number | null): boolean => score > 0 && (best === null || (game === "reflexe" ? score < best : score > best));
