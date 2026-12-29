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

// 24/12/2026, Emmanuel : « tu te rends compte de la stupidité des titres, "il a
// mis un poulet au four", ça rivalise pas du tout ». Une centaine de vrais titres
// de créatrices fitness relevés dans Notion : ils disent TOUS ce qu'elle veut ou
// ce qu'elle vit, avec ses mots (« taille fine et fessiers bombés », « le meilleur
// cardio pour perdre du gras », « je perds du poids mais je ne vois pas de
// différence »). Jamais un détail de l'histoire.
const SUBJECTS =
  "gras|graisse|ventre|taille|hanches?|fessiers?|fesses?|cuisses?|jambes?|bras|dos|epaules?|abdos|visage|cellulite|vergetures|peau|silhouette|physique|corps|formes|" +
  "poids|kilos?|kg|maigri\\w*|minci\\w*|grossi\\w*|mincir|perdre|muscl\\w*|muscu|tonique|seche|regimes?|dietes?|calories?|proteines?|creatine|whey|complements?|coupe-faim|glucides?|sucres?|manger?|manges?|mange|faim|fringales?|craqu\\w*|grignot\\w*|repas|assiette|dessert|petit-dej|restos?|frigo|aliments?|" +
  "salle|seances?|series?|repetitions?|repos|programme|exercices?|machines?|charges?|cardio|courir|course|marche|pas|pilates|sport|sportive|gym|squat|courbatures?|echauffement|progress\\w*|resultats?|debut\\w*|coach\\w*|entrain\\w*|routine|traction|leg curl|" +
  "metaboli\\w*|obesite|obese|burger|pizza|cheat meals?|prise de masse|transformation|abonnement|motivation|discipline|regle|regles|cycle|sommeil|dors|fatigu\\w*|stress|complex\\w*|miroir|photo|photos|maillot|bikini|jean|tenue|legging|regarde\\w*|regard|jug\\w*|compar\\w*|confiance|honte";
// 25/12/2026, Emmanuel : « je veux aussi partager du contenu exactement comme son créateur préféré sur
// comment gagner de l'argent ». Les mots de ses vrais titres sur ce sujet.
const MONEY_SUBJECTS =
  "argent|business|entreprises?|entrepren\\w*|boite|boulot|travail\\w*|metiers?|salari\\w*|salaires?|patrons?|clients?|clientes?|vendre|vends?|vendeurs?|vendeuses?|ventes?|prix|cher|chere|riches?|richesse|pauvres?|millionnaires?|reussi\\w*|echecs?|echou\\w*|se lancer|te lancer|lance toi|lances?|projets?|competences?|entourage|ecole|etudes|diplomes?";
const SUBJECT = new RegExp(`(^|[^a-z])(${SUBJECTS}|${MONEY_SUBJECTS})(?![a-z])`);
const flat = (s: string) => s.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'");

/** Le titre nomme-t-il ce que vit ou ce que veut quelqu'un qui va à la salle, ou de quoi parle un reel sur l'argent et le travail ? « pas » ne compte que précédé d'un nombre ou d'un article (10 000 pas, mes pas). */
export function reelTitleNamesHer(raw: string): boolean {
  const t = flat(raw ?? "").replace(/(^|[^a-z])pas(?![a-z])/g, (m, before, at: number, all: string) => (/(\d|\b(les|mes|tes|ses|de|des))\s$/.test(all.slice(0, at + String(before).length)) ? m : `${before}`));
  return SUBJECT.test(t);
}

export function reelTitleSubjectRefusal(title: string): string | null {
  if (reelTitleNamesHer(title)) return null;
  return `Titre refusé, rien n'est enregistré : « ${title} » ne dit pas de quoi parle le reel. ${REEL_TITLE_RULE}`;
}

/** 2 reels au même titre se confondent dans la liste du Studio et sur le compte. Les accents, la casse et la ponctuation ne comptent pas. */
export function duplicateTitleRefusal(title: string, others: (string | null | undefined)[]): string | null {
  const key = (s: string) => flat(s).replace(/[^a-z0-9]+/g, " ").trim();
  const mine = key(title ?? "");
  if (!mine || !others.some((o) => key(o ?? "") === mine)) return null;
  return `Titre refusé, rien n'est enregistré : « ${title} » est déjà le titre d'un autre reel. Dis ce que celui-ci a de différent.`;
}

export const REEL_TITLE_RULE =
  "Le titre dit ce que veut ou ce que vit quelqu'un qui va à la salle, avec les mots qu'on tape dans la recherche (gras, ventre, muscle, charge, kilos, salle, séance, manger). En le lisant une seconde, la personne sait que c'est pour elle. Jamais un détail de l'histoire, un personnage ou une énigme (« Il a mis un poulet au four »). Il ne s'invente jamais (TITLE_ORIGIN_RULE) : pars d'un vrai titre relevé dans Notion (page « Vrais titres et débuts des créatrices ») : un résultat (« Taille fine et fessiers bombés »), un problème qu'on se dit tout bas (« Je perds du poids et ça se voit pas »), une comparaison (« Marche ou course pour perdre du gras »), une erreur (« Ce qui bloque tes fessiers »), un classement (« Les 5 zones les plus dures à perdre »). Dans le format « Argent et travail », il dit de quoi ça parle avec les mots du vrai titre (argent, vendre, travail, se lancer).";
