// Thèmes du Studio (23/12/2026). Le champ « pilier » est du texte libre écrit
// par plusieurs routines : trente variantes pour les mêmes sujets
// (« Entraînement », « entrainement », « Salle »...). Le Studio n'en montre
// plus que cinq, déduites du pilier. Le texte d'origine ne change pas en base.

export const CONTENT_THEMES = [
  { id: "alimentation", label: "Alimentation", words: ["aliment", "nutri", "gras", "fete", "repas", "calorie", "deficit", "proteine", "seche", "poids"] },
  { id: "entrainement", label: "Entraînement", words: ["entrain", "salle", "muscu", "seance", "exercice", "programme"] },
  { id: "idees_recues", label: "Idées reçues", words: ["principe", "comprendre", "mythe", "idees recues", "croyance"] },
  { id: "mental", label: "Mental", words: ["mindset", "mental", "regard", "confiance", "ego", "motivation", "discipline", "habitude", "apres", "preuve"] },
  { id: "vie", label: "Vie de tous les jours", words: ["divertissement", "vie", "quotidien", "histoire", "argent", "couple", "travail"] },
] as const;

export type ContentThemeId = (typeof CONTENT_THEMES)[number]["id"];

export function themeOf(pillar: string | null | undefined): ContentThemeId | null {
  const text = (pillar ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[_-]+/g, " ");
  if (!text.trim()) return null;
  return CONTENT_THEMES.find((th) => th.words.some((w) => text.split(/\s+/).some((x) => x.startsWith(w)) || (w.includes(" ") && text.includes(w))))?.id ?? null;
}

export const themeLabel = (id: ContentThemeId | null): string | null => CONTENT_THEMES.find((th) => th.id === id)?.label ?? null;
