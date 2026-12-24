// Types et constantes purs (sans import serveur) pour la section Science —
// séparés de utils/science.ts pour rester importables depuis des composants
// client sans entraîner next/headers dans le bundle navigateur.

export type ScienceArticleType =
  | "meta_analyse"
  | "revue_systematique"
  | "essai_clinique"
  | "etude_observationnelle"
  | "autre";

export interface ScienceArticle {
  id: string;
  pmid: string;
  title: string;
  title_fr: string | null;
  authors: string | null;
  journal: string | null;
  pub_date: string | null;
  article_type: ScienceArticleType | null;
  topic: string;
  summary_fr: string | null;
  url: string;
}

export const SCIENCE_TOPICS = [
  "Hypertrophie & Musculation",
  "Force & Performance",
  "Nutrition & Composition corporelle",
  "Supplémentation",
  "Récupération & Sommeil",
  "Hormones & Santé",
  "Perte de graisse",
  "Féminin & Spécificités",
] as const;

export const ARTICLE_TYPE_LABELS: Record<ScienceArticleType, string> = {
  meta_analyse: "Méta-analyse",
  revue_systematique: "Revue systématique",
  essai_clinique: "Essai clinique",
  etude_observationnelle: "Étude observationnelle",
  autre: "Autre",
};

/** Ce qu'on lit en premier dans la liste : un titre en français, sinon la première phrase du résumé. */
export function articleHeadline(a: Pick<ScienceArticle, "title" | "title_fr" | "summary_fr">): string {
  const fr = a.title_fr?.trim();
  if (fr) return fr;
  const first = a.summary_fr?.trim().match(/^[^]+?[.!?](?=\s|$)/)?.[0] ?? a.summary_fr?.trim();
  return first || a.title;
}

// Suggestion de type à partir du titre (mots-clés standards des titres
// PubMed) — jamais écrit en base tel quel, juste la valeur pré-sélectionnée
// dans le formulaire d'import/édition, que le coach garde ou change. Le
// cron quotidien insère "autre" faute de mieux ; ceci lui donne un point de
// départ plus juste sans jamais décider à la place du coach (même logique
// que getEquipmentType côté salles).
export function guessArticleType(title: string): ScienceArticleType {
  const t = title.toLowerCase();
  if (/meta-analys|meta analys/.test(t)) return "meta_analyse";
  if (/systematic review/.test(t)) return "revue_systematique";
  if (/randomi[sz]ed controlled trial|randomi[sz]ed.{0,20}trial|\brct\b/.test(t)) return "essai_clinique";
  if (/cohort study|cross-sectional|observational study|prospective study/.test(t)) return "etude_observationnelle";
  return "autre";
}
