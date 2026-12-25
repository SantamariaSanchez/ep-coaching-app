// Quiz public /diagnostic : 6 questions pour une débutante qui veut perdre du
// gras, un blocage principal, le guide gratuit qui y répond, puis l'audit.
// Décision produit d'Emmanuel (Chantiers business, 09/12/2026) : un quiz qui
// mène à l'audit, avec la question de sécurité alimentaire avant tout conseil
// nutrition (lib/eating-safety.ts : aucun déficit chiffré en niveau « stop »,
// orientation vers un professionnel de santé). Aucun chiffre ici.
//
// Module pur : testé dans lib/__tests__/diagnostic.test.ts.
import { eatingSafetyLevel, parseEatingRelation, EATING_RELATION_QUESTION, EATING_RELATION_OPTIONS, type EatingSafetyLevel } from "@/lib/eating-safety";

export type Blocker = "demarrage" | "programme" | "suivi" | "alimentation" | "ecart" | "assiette" | "tient";

export interface DiagnosticQuestion {
  id: "anciennete" | "programme" | "logbook" | "alimentation" | "seances" | "relation";
  question: string;
  options: { value: string; label: string }[];
}

export const DIAGNOSTIC_QUESTIONS: DiagnosticQuestion[] = [
  {
    id: "anciennete",
    question: "Tu fais de la muscu depuis combien de temps ?",
    options: [
      { value: "pas_commence", label: "J'ai pas encore commencé" },
      { value: "moins_6_mois", label: "Moins de 6 mois" },
      { value: "6_24_mois", label: "Entre 6 mois et 2 ans" },
      { value: "plus_2_ans", label: "Plus de 2 ans" },
    ],
  },
  {
    id: "programme",
    question: "En salle, tu fais comment ?",
    options: [
      { value: "feeling", label: "Au feeling, je fais les machines libres" },
      { value: "videos", label: "Je pioche des séances sur les réseaux" },
      { value: "ecrit", label: "J'ai un programme écrit que je suis" },
      { value: "coach", label: "Je suis déjà suivie par un coach" },
    ],
  },
  {
    id: "logbook",
    question: "Tu notes tes charges et tes reps dans un logbook ?",
    options: [
      { value: "jamais", label: "Jamais" },
      { value: "parfois", label: "Parfois, quand j'y pense" },
      { value: "toujours", label: "À chaque séance" },
    ],
  },
  {
    id: "alimentation",
    question: "Côté bouffe, ça ressemble à quoi ?",
    options: [
      { value: "culpabilite", label: "Je mange « clean » et je culpabilise au moindre écart" },
      { value: "abandon", label: "Je commence un régime et je lâche au bout de quelques semaines" },
      { value: "rien", label: "Je fais pas vraiment attention" },
      { value: "repere", label: "J'ai des repères simples et je les tiens" },
    ],
  },
  {
    id: "seances",
    question: "Tu peux t'entraîner combien de fois par semaine ?",
    options: [
      { value: "2", label: "2 fois" },
      { value: "3", label: "3 fois" },
      { value: "4plus", label: "4 fois ou plus" },
    ],
  },
  {
    id: "relation",
    question: EATING_RELATION_QUESTION,
    options: EATING_RELATION_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
  },
];

export type DiagnosticAnswers = Partial<Record<DiagnosticQuestion["id"], string>>;

export interface DiagnosticResult {
  blocker: Blocker;
  safety: EatingSafetyLevel;
  /** Slug du guide gratuit recommandé (lead_magnets officiels). */
  guideSlug: string;
  title: string;
  explanation: string;
  /** Cette semaine : 3 choses à faire au plus, tirées de ses réponses. Vide en niveau « stop ». */
  week: string[];
  /** Faux en niveau « stop » : on n'envoie pas vers un audit de perte de gras. */
  showAudit: boolean;
}

export const BLOCKER_GUIDES: Record<Blocker, string> = {
  demarrage: "guide-musculation-au-feminin-debuts",
  programme: "guide-structurer-semaine",
  suivi: "guide-lire-progression",
  alimentation: "checklist-signaux-abandon-diete",
  ecart: "guide-culpabilite-apres-ecart-alimentaire",
  assiette: "checklist-assiette-equilibree-sans-peser",
  tient: "guide-poids-stagne-deficit-respecte",
};

const BLOCKER_COPY: Record<Blocker, { title: string; explanation: string }> = {
  demarrage: {
    title: "T'attends d'être prête pour commencer",
    explanation:
      "T'as pas besoin d'être prête. Tu commences, et c'est en commençant que tu deviens prête. La salle, c'est 3 ou 4 exercices de base bien faits, pas 15 machines au hasard.",
  },
  programme: {
    title: "Tes séances repartent de 0 à chaque fois",
    explanation:
      "Tu bosses, mais tu changes d'exercices tout le temps, donc tu peux jamais faire un peu plus que la dernière fois. Le même programme pendant plusieurs semaines, avec un peu plus à chaque fois, c'est ça qui fait bouger les choses.",
  },
  suivi: {
    title: "Tu sais pas si tu progresses",
    explanation:
      "Si tu notes rien, tu peux pas savoir si t'as fait mieux que la semaine dernière. Un logbook, c'est 30 secondes par exercice, et la fois d'après tu sais exactement ce que t'as à battre.",
  },
  alimentation: {
    title: "Ton régime est trop dur à tenir",
    explanation:
      "Ta volonté, elle va très bien. Ta méthode est juste trop stricte pour être tenue. Perdre du gras, ça se fait avec des repères simples que tu tiens dans ta vraie vie. Les interdits, tu les lâches au premier resto.",
  },
  ecart: {
    title: "Tu te punis après un écart",
    explanation:
      "Un repas pas prévu, ça ruine rien. Ce qui coûte cher, c'est après : tu sautes le repas suivant, t'as trop faim le soir, et ça recommence. Au repas d'après, tu manges ce que t'avais prévu.",
  },
  assiette: {
    title: "T'as pas encore de repère dans ton assiette",
    explanation:
      "La muscu construit ton muscle. Ton gras, lui, dépend surtout de ce que tu manges. T'as pas besoin de peser : une protéine, des légumes et des glucides à chaque repas, c'est déjà un très bon début.",
  },
  tient: {
    title: "Tes bases sont déjà là",
    explanation:
      "T'as un programme et tu notes tes séances, c'est le plus dur. Si ton gras bouge pas depuis plusieurs semaines, ça se joue dans le détail, et 6 questions suffisent pas à le voir.",
  },
};

/** Ce qu'on mange passe avant le programme : c'est ce qui fait perdre du gras. */
const FOOD_BLOCKERS: Record<string, Blocker> = { abandon: "alimentation", culpabilite: "ecart", rien: "assiette" };

/** Débutante : 3 jours au plus pour commencer, même si elle en a 4 (TRAINING_RULES.frequencyPerMuscle). */
function weekPlan(answers: DiagnosticAnswers, blocker: Blocker, safety: EatingSafetyLevel): string[] {
  if (safety === "stop") return [];
  const starting = answers.anciennete === "pas_commence";
  const has4 = answers.seances === "4plus";
  const days = answers.seances === "2" ? "2 jours" : "3 jours";

  let training = "Garde ton programme, change aucun exercice.";
  if (starting) training = has4 ? "Choisis 3 jours fixes, même si t'en as 4 de libres, et fais ta première séance." : `Choisis ${days} fixes et fais ta première séance.`;
  else if (answers.programme !== "ecrit" && answers.programme !== "coach") {
    training = `Refais les mêmes exercices toutes les semaines, sur tes ${has4 ? "4 jours" : days}.`;
  }

  const log = answers.logbook === "toujours"
    ? "Ouvre ton logbook avant ta série et essaie une répétition de plus."
    : "Note ta charge et tes répétitions dans ton téléphone, juste après ta série.";

  const food: Record<string, string> = {
    abandon: "Garde tes plats habituels et ajoute juste une protéine, midi et soir.",
    culpabilite: "Quand tu manges un truc pas prévu, ton repas d'après reste normal.",
    rien: "Ajoute une protéine midi et soir. Le reste, tu verras après.",
    repere: "Côté repas, change rien.",
  };
  // Relation à la nourriture signalée : aucune consigne sur les repas.
  const eat = safety === "clear" ? food[answers.alimentation ?? ""] : undefined;

  const foodFirst = blocker === "alimentation" || blocker === "ecart" || blocker === "assiette";
  const order = foodFirst ? [eat, training, log] : blocker === "suivi" ? [log, training, eat] : [training, log, eat];
  return order.filter((l): l is string => !!l);
}

/** Toutes les questions ont une réponse connue. */
export function isComplete(answers: DiagnosticAnswers): boolean {
  return DIAGNOSTIC_QUESTIONS.every((q) => {
    const v = answers[q.id];
    return typeof v === "string" && q.options.some((o) => o.value === v);
  });
}

/**
 * Blocage principal. Le titre du quiz demande pourquoi elle perd pas de gras :
 * démarrage, puis l'assiette, puis le programme, puis le suivi. Quand tout est
 * déjà en place, on le dit. En niveau « stop » ou « watch », on ne désigne
 * jamais l'alimentation comme blocage (aucune pression sur la bouffe).
 */
export function computeDiagnostic(answers: DiagnosticAnswers): DiagnosticResult {
  const safety = eatingSafetyLevel(parseEatingRelation(answers.relation));
  const food = safety === "clear" ? FOOD_BLOCKERS[answers.alimentation ?? ""] : undefined;
  let blocker: Blocker;
  if (answers.anciennete === "pas_commence") blocker = "demarrage";
  else if (food) blocker = food;
  else if (answers.programme === "feeling" || answers.programme === "videos") blocker = "programme";
  else if (answers.logbook !== "toujours") blocker = "suivi";
  else blocker = "tient";

  return {
    blocker,
    safety,
    guideSlug: BLOCKER_GUIDES[blocker],
    title: BLOCKER_COPY[blocker].title,
    explanation: BLOCKER_COPY[blocker].explanation,
    week: weekPlan(answers, blocker, safety),
    showAudit: safety !== "stop",
  };
}
