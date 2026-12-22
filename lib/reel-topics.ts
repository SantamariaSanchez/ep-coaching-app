/**
 * Sujet d'un reel. Décision d'Emmanuel (22/12/2026) : « leg curl assis ou
 * allongé, tout le monde s'en fout ». Un reel de découverte parle d'un vrai
 * problème (culpabilité, perte de gras, peur de la salle, regard des autres),
 * pas d'un réglage ou d'un duel de machines. L'exercice reste permis DANS le
 * script, comme exemple ; seul le sujet (le titre) est concerné.
 * Pas concerné : YouTube et le blog, où l'on cherche un exercice par son nom.
 */
const EXERCISE = new RegExp(
  "(^|[^a-z])(leg curl|leg extensions?|leg press|presse a cuisses|presse|hack squat|goblet|squats?|bulgares?|step-?ups?|kickbacks?|hip thrust|" +
  "chest press|shoulder press|developpe|tirages?|tractions?|rowing|pulldown|elevations? laterales?|extensions? triceps|curl|" +
  "souleve de terre|fentes|abduct\\w*|adduct\\w*|poulies?|sangles?|step mill)(?=[^a-z]|$)", "i");

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function isExerciseTopic(title: string | null | undefined): boolean {
  return EXERCISE.test(plain(title ?? ""));
}

export function reelTopicRefusal(platform: string | null | undefined, title: string): string | null {
  if (platform !== "reel" || !isExerciseTopic(title)) return null;
  return `Sujet refusé, rien n'est enregistré : « ${title} » parle d'un exercice ou d'une machine (décision d'Emmanuel du 22/12 : ça n'intéresse personne). Pars d'un vrai problème : culpabiliser après un écart, la balance qui monte, le ventre qui ne part pas, le régime qui craque, la peur de la salle, le regard des autres, abandonner et recommencer. L'exercice peut servir d'exemple dans le script, jamais de sujet.`;
}

/** Le stock : les vrais problèmes d'abord, les sujets d'exercice à la fin, sans rien supprimer. */
export function realProblemsFirst<T extends { title?: string | null; platform?: string | null }>(rows: T[]): T[] {
  const late = (r: T) => (r.platform ?? "reel") === "reel" && isExerciseTopic(r.title);
  return [...rows.filter((r) => !late(r)), ...rows.filter(late)];
}
