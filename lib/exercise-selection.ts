// Choix des exercices pour les programmes générés. Module pur.
//
// Source : critères de sélection du Mastermind (niveau 3) : tension sur le
// muscle visé, position de résistance, charge ajustable par petits paliers,
// facilité à reproduire d'une salle à l'autre, stabilité, et surtout
// accessibilité pour CE client. Statut : enseignement du mentor ; les listes
// ci-dessous sont un classement de départ (décision produit), toujours
// éditable par le coach. Le coach garde la main sur chaque exercice.
//
// Corrige aussi un défaut constaté : la bibliothèque contient des drills de
// mobilité, d'échauffement ou de rééducation rangés en « isolation » (bird
// dog, étirement de fléchisseurs, protocole Alfredson...) que l'ancien tri
// alphabétique pouvait proposer comme exercice d'hypertrophie.

import type { LibraryExercise } from "@/utils/exercise-library";
import type { TrainingLevel } from "@/lib/coaching-knowledge";
import { MOVEMENTS, movementOf } from "@/lib/exercise-catalogue";

export type SlotCategory = "compose" | "isolation";

/** Exercices qui ne comptent jamais comme séries d'hypertrophie (échauffement, mobilité, rééducation, positions statiques). */
const NON_TRAINING =
  /stretch|étirement|mobilit|drill|\bcars?\b|circles|cercles|cat-cow|rotation (externe|interne)|y-t-w|bird dog|dead bug|activation|clam shell|monster walk|alfredson|tibialis|wall sit|hip hinge avec|thoracic|t-spine|dead hang|pigeon|leg swing|corde|double unders|mountain climbers|terminal knee|marchette|squeeze ballon|copenhagen|\(position|progression (tuck|advanced)|bus driver|lu raises|cuban|svend/i;

export function isTrainingExercise(ex: Pick<LibraryExercise, "name" | "muscle_group">): boolean {
  if (ex.muscle_group === "Full Body / Cardio") return false;
  return !NON_TRAINING.test(ex.name);
}

interface Preferred {
  compose: string[];
  isolation: string[];
}

/** Ordre de préférence par groupe : celui du catalogue (lib/exercise-catalogue.ts). */
export const PREFERRED_EXERCISES: Record<string, Preferred> = Object.fromEntries(
  [...new Set(MOVEMENTS.map((m) => m.group))].map((group) => {
    const names = (category: SlotCategory) => MOVEMENTS.filter((m) => m.group === group && m.category === category).map((m) => m.name);
    return [group, { compose: names("compose"), isolation: names("isolation") }];
  })
);

/** Candidats venant d'un autre groupe que celui visé (soulevé de terre roumain pour les ischios, par exemple). */
export function crossGroupCandidates(library: LibraryExercise[], group: string, category: SlotCategory): LibraryExercise[] {
  const names = PREFERRED_EXERCISES[group]?.[category] ?? [];
  const out: LibraryExercise[] = [];
  for (const name of names) {
    const found = library.find((ex) => ex.name === name && ex.muscle_group !== group);
    if (found) out.push({ ...found, muscle_group: group, category });
  }
  return out;
}

const DIFFICULTY_ORDER: Record<string, number> = { debutant: 0, intermediaire: 1, avance: 2 };

/**
 * Rang d'un candidat pour un créneau (petit = meilleur). Liste de préférence
 * d'abord, puis un bonus pour la position étirée et les charges ajustables,
 * et une pénalité quand l'exercice dépasse le niveau de la personne.
 */
/** Minuscules sans accents, pour comparer ce que le client a écrit aux noms d'exercices. */
export function normalizeFr(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/**
 * Le texte libre « ce qui marche pour lui » (fiche client) cite-t-il cet
 * exercice ? Comparaison par expression complète d'au moins 6 caractères
 * (« chest press », « développé couché », « leg extension »), jamais par mot
 * isolé, pour éviter qu'un seul mot comme « press » rattache tout.
 */
export function mentionedInText(exName: string, text: string | null | undefined): boolean {
  if (!text || !text.trim()) return false;
  const name = normalizeFr(exName);
  return normalizeFr(text)
    .split(/[,;\n\/]|\bet\b|\bou\b/)
    .map((f) => f.trim())
    .filter((f) => f.length >= 6)
    .some((f) => name.includes(f) || movementOf(f)?.name === exName);
}

/** Bonus de rang pour un exercice que le client fait déjà avec succès : il passe avant la liste de départ. */
const KEEP_WHAT_WORKS_BONUS = 30;

export function exerciseRank(
  ex: LibraryExercise,
  group: string,
  category: SlotCategory,
  level: TrainingLevel = "intermediaire",
  keepText: string | null = null
): number {
  const list = PREFERRED_EXERCISES[group]?.[category] ?? [];
  const idx = list.indexOf(ex.name);
  let rank = idx >= 0 ? idx : 40 + (DIFFICULTY_ORDER[ex.difficulty ?? "intermediaire"] ?? 1) * 3;

  const exLevel = DIFFICULTY_ORDER[ex.difficulty ?? "intermediaire"] ?? 1;
  const personLevel = DIFFICULTY_ORDER[level] ?? 1;
  if (exLevel > personLevel) rank += (exLevel - personLevel) * 6;

  if (ex.position === "Étirée") rank -= 1.5;
  if (ex.microloadable === true) rank -= 0.5;
  // Conserver ce qui fonctionne : un exercice cité dans « ce qui marche pour
  // lui » n'est pas remplacé par la liste de départ.
  if (mentionedInText(ex.name, keepText)) rank -= KEEP_WHAT_WORKS_BONUS;
  return rank;
}

export function rankCandidates(
  candidates: LibraryExercise[],
  group: string,
  category: SlotCategory,
  level: TrainingLevel = "intermediaire",
  keepText: string | null = null
): LibraryExercise[] {
  return [...candidates].sort(
    (a, b) => exerciseRank(a, group, category, level, keepText) - exerciseRank(b, group, category, level, keepText) || a.name.localeCompare(b.name, "fr")
  );
}

/**
 * Précautions mécaniques à partir d'une blessure ou douleur écrite en texte
 * libre. Jamais un diagnostic : on écarte seulement les exercices qui
 * sollicitent le plus la zone déclarée, et la fiche rappelle de demander un
 * avis à un professionnel de santé.
 */
// Les noms à droite sont ceux du catalogue (lib/exercise-catalogue.ts) et les
// anciens. Depuis le catalogue simple du 24/12, une douleur à l'épaule
// n'écartait plus rien : le développé épaules restait dans la séance.
const INJURY_AVOID: { test: RegExp; avoid: string[] }[] = [
  { test: /genou|rotul|ménisq|menisq|croisé|croise|tendin\w* rotulien/i, avoid: ["fente", "pistol", "sissy", "sauté", "step-up", "bulgare", "leg extension", "spanish", "hack squat", "pendulum"] },
  { test: /dos|lombaire|lombalg|hernie|sciatique|vertèbre|vertebre|rachis/i, avoid: ["soulevé de terre", "good morning", "rack pull", "hyperextension", "extension de hanche", "rowing buste penché", "t-bar", "yates", "pendlay", "squat barre", "front squat", "zercher", "swing", "trap bar", "safety squat", "glute-ham"] },
  { test: /épaule|epaule|coiffe|acromion|clavicule/i, avoid: ["développé épaules", "écarté", "au-dessus de la tête", "extension triceps haltère", "militaire barre", "nuque", "tirage menton", "upright", "dips", "arnold", "pike", "appui renversé", "développé couché barre", "écarté couché", "shrug press", "ring", "décliné"] },
  { test: /coude|épicondyl|epicondyl|golfeur|tennis elbow/i, avoid: ["barre au front", "skull", "french", "nuque haltère", "curl barre droite", "21s", "jm press", "tate", "spider", "pupitre", "au-dessus de la tête", "extension triceps haltère"] },
  { test: /poignet|canal carpien/i, avoid: ["flexion du poignet", "extension du poignet", "curl poignet", "wrist", "pompes", "dips", "farmer", "barre droite", "appui renversé"] },
  { test: /hanche|aine|adducteur|pubalg/i, avoid: ["sumo", "fente", "pieds hauts", "copenhagen", "adduction", "bulgare"] },
  { test: /cheville|achille|talon|fasciite/i, avoid: ["sauté", "step-up", "mollets", "fente"] },
  { test: /nuque|cervical/i, avoid: ["shrug", "nuque", "tirage menton", "soulevé de terre", "pull-over"] },
];

export function injuryAvoidKeywords(injuries: string | null | undefined): string[] {
  if (!injuries || !injuries.trim()) return [];
  const out = new Set<string>();
  for (const rule of INJURY_AVOID) {
    if (rule.test.test(injuries)) rule.avoid.forEach((k) => out.add(k));
  }
  return [...out];
}

/** Vrai si le texte de blessure déclenche au moins une précaution. */
export function hasInjuryPrecautions(injuries: string | null | undefined): boolean {
  return injuryAvoidKeywords(injuries).length > 0;
}

/** Exercices lourds : haut de la fourchette de repos (2 à 3 minutes, plus sur presse et soulevé roumain). */
const HEAVY = /squat|presse|leg press|soulevé|deadlift|hip thrust|hack|développé couché barre|développé militaire barre|rowing t-bar|tirage horizontal barre/i;
export function isHeavyLift(name: string): boolean {
  return HEAVY.test(name);
}
