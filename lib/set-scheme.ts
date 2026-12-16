/**
 * Séries construites écrites directement dans la case Reps du programme :
 *   « 5+2+1 »        → 5 reps, pause, 2 reps, pause, 1 rep (rest-pause)
 *   « 6+2p »         → 6 reps puis 2 partielles
 *   « 8-10 + 3p »    → 8 à 10 reps puis 3 partielles
 *   « 12+4+4+4 »     → myo-reps (activation puis mini-séries)
 * Le coach tape la structure, l'appli comprend la technique toute seule et la
 * séance propose exactement ces cibles, série par série.
 * Module pur : tourne côté client et serveur.
 */
export interface SetScheme {
  /** Partie principale telle qu'écrite (« 5 », « 8-10 »), lisible par parseRepScheme. */
  main: string;
  /** Cibles des mini-séries après pause (rest-pause, myo, cluster). */
  minis: number[];
  /** Reps partielles visées après la partie principale. */
  partials: number | null;
}

const PARTIAL_RE = /^(\d{1,2})\s*(?:p|part\.?|partielles?|partials?)$/i;

export function parseSetScheme(reps: string | null | undefined): SetScheme | null {
  if (!reps || !reps.includes("+")) return null;
  const pieces = reps
    .replace(/[–—−]/g, "-")
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  if (pieces.length < 2) return null;
  const main = pieces[0];
  if (!/^\d{1,3}(?:\s*-\s*\d{1,3})?$/.test(main)) return null;
  const minis: number[] = [];
  let partials: number | null = null;
  for (const p of pieces.slice(1)) {
    const part = p.match(PARTIAL_RE);
    if (part) {
      if (partials != null) return null;
      partials = parseInt(part[1], 10);
      continue;
    }
    if (partials != null || !/^\d{1,2}$/.test(p)) return null; // les partielles viennent en dernier
    minis.push(parseInt(p, 10));
  }
  if (minis.length > 6) return null;
  return { main: main.replace(/\s+/g, ""), minis, partials };
}

/** Partie principale d'une case Reps (la case entière si ce n'est pas une série construite). */
export function schemeMain(reps: string | null | undefined): string | null {
  if (!reps) return reps ?? null;
  return parseSetScheme(reps)?.main ?? reps;
}

/**
 * Technique déduite de la structure tapée, en un geste : « 6+2p » donne des
 * partielles, « 5+2+1 » un rest-pause. Une technique déjà choisie qui accepte
 * des mini-séries (myo-reps, cluster) est gardée.
 */
export function techniqueFromScheme(reps: string | null | undefined, current: string | null | undefined): string | null {
  const s = parseSetScheme(reps);
  if (!s) return current || null;
  if (s.minis.length > 0) {
    return current === "myo_reps" || current === "cluster" || current === "rest_pause" ? current : "rest_pause";
  }
  return s.partials != null ? "partials" : current || null;
}

/** Suffixe court de la cible : « + 2 + 1 », « + 2 part. ». */
export function schemeSuffix(s: SetScheme | null): string {
  if (!s) return "";
  const bits = s.minis.map((m) => `+ ${m}`);
  if (s.partials != null) bits.push(`+ ${s.partials} part.`);
  return bits.length ? ` ${bits.join(" ")}` : "";
}

// ── Unilatéral ─────────────────────────────────────────────────────────────

// Testé sur le nom sans accents. Retour d'Emmanuel 16/12 (« t'as pas tous
// les exos qui sont unilatéraux ») : liste revue sur tous les noms de la base
// (exercises et exercise_library), voir lib/__tests__/unilateral.test.ts.
const UNILATERAL_RE = /\b(unilateral(e)?|uni|1 bras|un bras|une main|1 jambe|une jambe|single[- ]?(arm|leg)|bulgare|bulgarian|pistol|fentes?|lunges?|step[- ]?up|kick[- ]?backs?|concentr\w*|split squat|copenhag\w*|cossack|planche laterale|side plank|pallof|altern\w*|cross[- ]?body|suitcase|valise)\b|rowing haltere(?!s)/;

function stripAccents(v: string): string {
  return v.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Proposé d'office quand le nom l'indique ; le coach peut toujours décocher. */
export function looksUnilateral(name: string | null | undefined): boolean {
  if (!name) return false;
  const n = stripAccents(name);
  // « Saut en hauteur sur box (step-up jump) » est un saut, pas un step-up.
  if (/saut|jump|stretch|etirement/.test(n)) return false;
  return UNILATERAL_RE.test(n);
}
