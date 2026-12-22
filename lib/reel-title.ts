/**
 * Titre hook d'un reel (texte à l'écran), règle du Guide production scripts
 * Reels (Notion) : 3 à 7 mots, une seule ligne, lisible en une seconde,
 * aucune ponctuation. L'apostrophe et le trait d'union restent permis.
 */
export const REEL_TITLE_MIN_WORDS = 3;
export const REEL_TITLE_MAX_WORDS = 7;
/** Une ligne de texte sur un reel 9:16, police lisible. */
export const REEL_TITLE_MAX_CHARS = 40;

const PUNCT = /[.,;:!?«»"“”…()\[\]—–]/;

export function reelTitleIssues(raw: string): string[] {
  const t = (raw ?? "").trim();
  const issues: string[] = [];
  const words = t.split(/\s+/).filter(Boolean).length;
  if (words < REEL_TITLE_MIN_WORDS || words > REEL_TITLE_MAX_WORDS) issues.push(`${words} mots (il en faut ${REEL_TITLE_MIN_WORDS} à ${REEL_TITLE_MAX_WORDS})`);
  const len = Array.from(t).length;
  if (len > REEL_TITLE_MAX_CHARS) issues.push(`${len} caractères (une ligne, ${REEL_TITLE_MAX_CHARS} au plus)`);
  if (PUNCT.test(t)) issues.push("ponctuation (aucun point, virgule, point d'interrogation, deux-points ni guillemet)");
  if (/(^|\s)à ton avis\b/i.test(t)) issues.push("« à ton avis » (formule usée)");
  // Le texte à l'écran se lit en un coup d'œil : des mots qui portent, pas une
  // phrase. Les connecteurs de phrase le rallongent sans rien dire (méthode
  // Callaway, transcription « hooks », Dépôt rapide, 16/12/2026 : enseignement
  // de créateur, pas un fait prouvé). « ou » reste permis : « Leg curl assis ou
  // allongé » oppose deux choix, c'est le sujet.
  const connector = t.match(/(?:^|\s)(mais|donc|car|parce que|alors|pourtant|sauf que)(?=\s|$)/i);
  if (connector) issues.push(`connecteur « ${connector[1].toLowerCase()} » (le titre est une étiquette, pas une phrase)`);
  return issues;
}

export function reelTitleRefusal(title: string): string | null {
  const issues = reelTitleIssues(title);
  if (!issues.length) return null;
  return `Titre hook refusé, rien n'est enregistré : « ${title} » a ${issues.join(", ")}. Un titre de reel, c'est le texte à l'écran : une ligne, 3 à 7 mots, sans ponctuation (ex. « Un kilo de plus en une nuit »).`;
}
