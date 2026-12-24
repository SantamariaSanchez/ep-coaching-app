// Les gestes de la journée d'un coach (fichier pur, testé). Un objectif par
// défaut par geste, jamais un seuil : la flamme compte les jours où il a fait
// au moins un geste. Ce que l'appli sait déjà (posts publiés, appels, ventes)
// n'est jamais redemandé ici.

export interface NonNegotiablesDay {
  logDate: string;
  readingPages: number | null;
  mindfulnessMinutes: number | null;
  objectivesMorning: boolean;
  objectivesMidday: boolean;
  objectivesEvening: boolean;
  contentMinutes: number | null;
  contentPosts: number | null;
  outreachConversations: number | null;
}

export type HabitKey = "readingPages" | "mindfulnessMinutes" | "contentMinutes" | "outreachConversations" | "goals";

/** `step` : ce qu'ajoute un appui sur +. */
export const HABITS: { key: HabitKey; label: string; one: string; many: string; step: number; max: number }[] = [
  { key: "goals", label: "Relire mes objectifs", one: "fois", many: "fois", step: 1, max: 3 },
  { key: "contentMinutes", label: "Créer du contenu", one: "minute", many: "minutes", step: 30, max: 960 },
  { key: "outreachConversations", label: "Parler à quelqu'un de nouveau", one: "personne", many: "personnes", step: 1, max: 200 },
  { key: "readingPages", label: "Lire", one: "page", many: "pages", step: 5, max: 500 },
  { key: "mindfulnessMinutes", label: "Souffler", one: "minute", many: "minutes", step: 5, max: 240 },
];

export const emptyDay = (logDate: string): NonNegotiablesDay => ({
  logDate,
  readingPages: null,
  mindfulnessMinutes: null,
  objectivesMorning: false,
  objectivesMidday: false,
  objectivesEvening: false,
  contentMinutes: null,
  contentPosts: null,
  outreachConversations: null,
});

export function habitValue(day: NonNegotiablesDay, key: HabitKey): number {
  if (key === "goals") return [day.objectivesMorning, day.objectivesMidday, day.objectivesEvening].filter(Boolean).length;
  return day[key] ?? 0;
}

/** Un appui sur + ou sur - : on reste sur des pas ronds (12 pages puis + donne 15). */
export function bumpHabit(day: NonNegotiablesDay, key: HabitKey, dir: 1 | -1): NonNegotiablesDay {
  const h = HABITS.find((x) => x.key === key)!;
  const now = habitValue(day, key);
  const next = Math.min(h.max, Math.max(0, dir > 0 ? (Math.floor(now / h.step) + 1) * h.step : (Math.ceil(now / h.step) - 1) * h.step));
  if (key === "goals") return { ...day, objectivesMorning: next >= 1, objectivesMidday: next >= 2, objectivesEvening: next >= 3 };
  return { ...day, [key]: next || null };
}

/** Au moins un geste noté. */
export function isDayRespected(day: NonNegotiablesDay): boolean {
  return HABITS.some((h) => habitValue(day, h.key) > 0) || (day.contentPosts ?? 0) > 0;
}
