// Version « Points clés » d'un script (Studio, 25/11) : au lieu de lire un
// texte mot pour mot, le coach tourne à partir d'une idée principale (ou une
// question, ou un cas à résoudre), de quelques points à développer à l'oral,
// et d'un appel à l'action. Fichier pur, client et serveur, testé.

export interface ScriptBullets {
  /** Idée principale, question à laquelle répondre, ou cas pratique. */
  main: string;
  /** Points à développer à l'oral, dans l'ordre. */
  points: string[];
  cta: string;
  /**
   * Première seconde, à l'image et avant de parler (16/12/2026, méthode
   * Callaway lue dans le Dépôt rapide : l'œil s'arrête d'abord sur un
   * mouvement, une couleur, un objet). Ex. « tu poses l'haltère de 6 kg
   * devant la caméra ». Facultatif.
   */
  opening?: string;
  /**
   * À l'écran pendant chaque point (16/12/2026, méthode Callaway, Dépôt
   * rapide « short form » : l'image montre ce qui est dit et change toutes
   * les une à deux secondes ; un seul objet à regarder). Même ordre que
   * points ; une case vide = rester face caméra. Facultatif.
   */
  screens?: string[];
  /**
   * Accroche B (16/12/2026, master class Instagram du Dépôt rapide) : une
   * autre première phrase, dite ailleurs ou autrement, tournée dans la même
   * session. Le reel part d'abord en reel d'essai (montré seulement aux
   * non-abonnées), puis dans le fil ; la version avec l'accroche B repart en
   * second reel d'essai sans être un doublon, le reste du montage ne change
   * pas. Facultatif.
   */
  hookB?: string;
}

export const MAX_BULLET_POINTS = 12;
const MAX_LEN = 400;

/**
 * Retire une puce ou une numérotation tapée en tête de ligne (« - », « • »,
 * « 1. », « 2) »), mais garde un nombre qui fait partie du point : « 5 minutes
 * de vélo », « 15 000 pas » (16/12/2026 : l'ancienne règle mangeait ces
 * chiffres, « 5 kg à perdre » devenait « kg à perdre »).
 */
export function stripBullet(line: string): string {
  return line.replace(/^\s*(?:[-•*]+|\d{1,2}\s*[.)](?!\d))\s*/, "").trim();
}

function clip(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, MAX_LEN) : "";
}

/** Nettoie une valeur reçue (navigateur, MCP, base) ; null si tout est vide. */
export function sanitizeBullets(raw: unknown): ScriptBullets | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const points = Array.isArray(r.points)
    ? r.points.map(clip).map(stripBullet).filter(Boolean).slice(0, MAX_BULLET_POINTS)
    : [];
  const out: ScriptBullets = { main: clip(r.main), points, cta: clip(r.cta) };
  const opening = clip(r.opening);
  if (opening) out.opening = opening;
  const hookB = clip(r.hookB);
  if (hookB) out.hookB = hookB;
  if (Array.isArray(r.screens) && points.length > 0) {
    const raw = r.screens as unknown[];
    const screens = points.map((_, i) => clip(raw[i]));
    if (screens.some(Boolean)) out.screens = screens;
  }
  return out.main || out.points.length || out.cta || out.opening ? out : null;
}

/** Une ligne par point, tirets acceptés : ce que le coach tape dans la zone des points. */
export function pointsFromText(text: string): string[] {
  return text
    .split(/\n+/)
    .map(stripBullet)
    .filter(Boolean)
    .slice(0, MAX_BULLET_POINTS);
}

/** Texte à copier ou à lire au prompteur. */
export function bulletsToText(b: ScriptBullets): string {
  return [
    b.opening ? `Première seconde : ${b.opening}` : "",
    b.main,
    ...b.points.map((p, i) => (b.screens?.[i] ? `- ${p} (à l'écran : ${b.screens[i]})` : `- ${p}`)),
    b.cta ? `→ ${b.cta}` : "",
    b.hookB ? `Accroche B (2e reel d'essai) : ${b.hookB}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Une ligne par point dans la zone « À l'écran » : la ligne n correspond au
 * point n (une ligne vide = rester face caméra). Les lignes en trop sont
 * ignorées.
 */
export function screensFromText(text: string, pointCount: number): string[] {
  const lines = text.split("\n").map(stripBullet);
  return Array.from({ length: pointCount }, (_, i) => lines[i] ?? "");
}

/**
 * Part des mots longs (6 lettres et plus) des points clés qu'on retrouve dans
 * le texte du script (16/12/2026). Le coach tourne depuis les points clés :
 * des points qui racontent un autre reel que le texte relu (25 reels sur 110
 * le 16/12, dont un avec les points d'un autre sujet et un autre code CTA)
 * font tourner le mauvais contenu. 1 quand il n'y a rien à comparer.
 */
export function bulletsOverlap(b: Pick<ScriptBullets, "points"> | null, content: string | null): number {
  const text = (content ?? "").toLowerCase();
  if (!b || !text.trim()) return 1;
  const words = b.points.join(" ").toLowerCase().split(/[^\p{L}']+/u).filter((w) => w.length >= 6);
  if (words.length === 0) return 1;
  return words.filter((w) => text.includes(w)).length / words.length;
}

export const BULLETS_MIN_OVERLAP = 0.5;

/** Message de refus quand les points clés ne suivent plus le texte, sinon null. */
export function bulletsDriftRefusal(b: Pick<ScriptBullets, "points"> | null, content: string | null): string | null {
  const o = bulletsOverlap(b, content);
  if (o >= BULLETS_MIN_OVERLAP) return null;
  return `Refusé : les points clés ne suivent pas le texte (${Math.round(o * 100)} % de leurs mots se retrouvent dans le script, il en faut au moins ${Math.round(BULLETS_MIN_OVERLAP * 100)} %). Le coach tourne depuis les points clés : réécris-les depuis le texte, dans le même ordre, avec les mêmes chiffres et le même CTA (champ points_cles). Rien n'a été enregistré.`;
}
