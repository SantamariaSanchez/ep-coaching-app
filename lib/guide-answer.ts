// Une seule question, posée juste après l'ouverture d'un guide : où elle en
// est avec la muscu. Elle répond en 1 tap, et la fin du guide lui répond à
// elle. Le coach voit la réponse dans Leads, et son premier message part de là.
// Posée après l'email, jamais avant : elle ne retarde pas le guide.
// Module pur, testé dans lib/__tests__/guide-answer.test.ts.

export type GuideAnswerKey = "zero" | "perdue" | "bloquee";

export interface GuideAnswer {
  key: GuideAnswerKey;
  /** Ce qu'elle touche. */
  label: string;
  /** Ce que le coach lit dans Leads (enregistré dans la note du lead). */
  note: string;
  /** La fin du guide. */
  title: string;
  text: string;
  cta: "compte" | "audit";
  /** Le début du premier message du coach. */
  opener: string;
}

export const GUIDE_QUESTION = "T'en es où avec la muscu ?";
export const GUIDE_QUESTION_WHY = "Dis-moi, et je te réponds à la fin de ton guide.";
export const GUIDE_ANSWERED = "Je te réponds à la fin de ton guide.";

export const GUIDE_ANSWERS: GuideAnswer[] = [
  {
    key: "zero",
    label: "Je commence de zéro",
    note: "Commence de zéro",
    title: "Tu commences de zéro ? Commence par une séance.",
    text: "Ta séance est écrite exercice par exercice, et chaque exercice t'est expliqué.",
    cta: "compte",
    opener: "Tu m'as dit que tu commences de zéro. C'est quoi qui te bloque le plus pour y aller ?",
  },
  {
    key: "perdue",
    label: "J'y vais, mais je sais pas quoi faire",
    note: "Y va, mais sait pas quoi faire",
    title: "Va à la salle en sachant quoi faire.",
    text: "Tu ouvres l'appli, ta séance est là : les exercices, les séries, et le poids que t'as mis la dernière fois.",
    cta: "compte",
    opener: "Tu m'as dit que t'y vas, mais que tu sais pas quoi faire. Ta dernière séance, t'as fait quoi ?",
  },
  {
    key: "bloquee",
    label: "J'y vais depuis des mois et rien change",
    note: "Y va depuis des mois, rien change",
    title: "Tu y vas depuis des mois et rien change. On regarde ensemble ?",
    text: "30 minutes en visio, sans frais. Tu me montres ce que tu fais, et je te dis ce que je changerais en premier.",
    cta: "audit",
    opener: "Tu m'as dit que t'y vas depuis des mois et que rien change. Tu fais quoi comme séances en ce moment ?",
  },
];

export function guideAnswer(key: string | null | undefined): GuideAnswer | null {
  return GUIDE_ANSWERS.find((a) => a.key === key) ?? null;
}

/** La réponse retrouvée dans la note du lead (1re ligne), si le coach l'a gardée. */
export function answerFromNote(note: string | null | undefined): GuideAnswer | null {
  const first = (note ?? "").split("\n")[0].trim();
  return GUIDE_ANSWERS.find((a) => a.note === first) ?? null;
}

/** On n'écrit jamais par-dessus une note du coach : seulement une note vide ou une réponse d'avant. */
export function canWriteAnswer(note: string | null | undefined): boolean {
  const clean = (note ?? "").trim();
  return clean === "" || GUIDE_ANSWERS.some((a) => a.note === clean);
}
