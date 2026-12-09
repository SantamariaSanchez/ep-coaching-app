// Quiz public /diagnostic : 6 questions pour une débutante qui veut perdre du
// gras, un blocage principal, le guide gratuit qui y répond, puis l'audit.
// Décision produit d'Emmanuel (Chantiers business, 09/12/2026) : un quiz qui
// mène à l'audit, avec la question de sécurité alimentaire avant tout conseil
// nutrition (lib/eating-safety.ts : aucun déficit chiffré en niveau « stop »,
// orientation vers un professionnel de santé). Aucun chiffre ici.
//
// Module pur : testé dans lib/__tests__/diagnostic.test.ts.
import { eatingSafetyLevel, parseEatingRelation, EATING_RELATION_QUESTION, EATING_RELATION_OPTIONS, type EatingSafetyLevel } from "@/lib/eating-safety";

export type Blocker = "demarrage" | "programme" | "suivi" | "alimentation";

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
  /** Faux en niveau « stop » : on n'envoie pas vers un audit de perte de gras. */
  showAudit: boolean;
}

export const BLOCKER_GUIDES: Record<Blocker, string> = {
  demarrage: "guide-musculation-au-feminin-debuts",
  programme: "guide-structurer-semaine",
  suivi: "guide-lire-progression",
  alimentation: "checklist-signaux-abandon-diete",
};

const BLOCKER_COPY: Record<Blocker, { title: string; explanation: string }> = {
  demarrage: {
    title: "Ton blocage : le premier pas",
    explanation:
      "T'as pas besoin d'être prête pour commencer. Tu commences, et c'est en commençant que tu deviens prête. La salle, c'est 3 ou 4 exercices de base bien faits, pas 15 machines au hasard.",
  },
  programme: {
    title: "Ton blocage : pas de programme",
    explanation:
      "Tu bosses, mais chaque séance repart de zéro. Sans programme, ton corps n'a aucune raison de changer. Le même programme, plusieurs semaines, avec un peu plus à chaque fois : c'est ça qui fait bouger les choses.",
  },
  suivi: {
    title: "Ton blocage : tu ne suis pas ta progression",
    explanation:
      "Si tu notes rien, tu sais pas si tu progresses. Et si tu progresses pas en salle, ton corps a aucune raison de changer. Un logbook, c'est 30 secondes par exercice, et c'est ce qui sépare celles qui avancent de celles qui tournent en rond.",
  },
  alimentation: {
    title: "Ton blocage : l'alimentation tout ou rien",
    explanation:
      "Ta volonté, elle va très bien. Ta méthode est juste trop stricte pour être tenue. Perdre du gras, ça se fait avec des repères simples que tu tiens dans ta vraie vie. Les interdits, tu les lâches au premier resto.",
  },
};

/** Toutes les questions ont une réponse connue. */
export function isComplete(answers: DiagnosticAnswers): boolean {
  return DIAGNOSTIC_QUESTIONS.every((q) => {
    const v = answers[q.id];
    return typeof v === "string" && q.options.some((o) => o.value === v);
  });
}

/**
 * Blocage principal. Ordre de priorité : démarrage, puis programme, puis
 * suivi, puis alimentation. En niveau « stop » ou « watch », on ne désigne
 * jamais l'alimentation comme blocage (aucune pression sur la bouffe).
 */
export function computeDiagnostic(answers: DiagnosticAnswers): DiagnosticResult {
  const safety = eatingSafetyLevel(parseEatingRelation(answers.relation));
  let blocker: Blocker;
  if (answers.anciennete === "pas_commence") blocker = "demarrage";
  else if (answers.programme === "feeling" || answers.programme === "videos") blocker = "programme";
  else if (answers.logbook !== "toujours") blocker = "suivi";
  else if (answers.alimentation !== "repere") blocker = "alimentation";
  else blocker = "suivi";

  if (safety !== "clear" && blocker === "alimentation") blocker = "suivi";

  return {
    blocker,
    safety,
    guideSlug: BLOCKER_GUIDES[blocker],
    title: BLOCKER_COPY[blocker].title,
    explanation: BLOCKER_COPY[blocker].explanation,
    showAudit: safety !== "stop",
  };
}
