// « Mental » (25/12/2026) : une habitude à la fois, et un endroit pour écrire.
// Le quiz de 7 questions, les conseils et les citations sont partis : personne ne
// s'en servait, et les réponses utiles sont dans « Réponses » (lib/member-questions.ts).
// Seuls les jours cochés et le journal sont enregistrés (utils/mindset.ts).

// ── Habitudes ─────────────────────────────────────────────────────────────────

export interface HabitDef {
  key: string;
  label: string;
  /** Nom d'icône lucide-react, résolu dans components/ui/MindsetView.tsx. */
  icon: string;
  description: string;
}

/** Des gestes qu'on peut faire tous les jours. Les clés sont en base : on ne les renomme pas. */
export const HABITS: HabitDef[] = [
  { key: "hydration_wake", label: "Un grand verre d'eau au réveil", icon: "GlassWater", description: "Avant le café." },
  { key: "walk_after_meal", label: "Marcher 10 minutes après manger", icon: "Footprints", description: "Le midi ou le soir, comme tu peux." },
  { key: "protein_breakfast", label: "Des protéines au petit-déjeuner", icon: "Egg", description: "Des œufs, du skyr ou du jambon." },
  { key: "bag_ready", label: "Préparer mes affaires la veille", icon: "Backpack", description: "Ton sac ou ta tenue, avant de dormir." },
  { key: "sleep_schedule", label: "Me coucher à la même heure", icon: "Moon", description: "À une demi-heure près, le week-end aussi." },
  { key: "screen_cutoff", label: "Poser mon téléphone avant de dormir", icon: "Smartphone", description: "30 minutes avant, un livre ou rien à la place." },
  { key: "meal_prep", label: "Préparer un repas d'avance", icon: "Utensils", description: "Un seul, celui où t'as jamais le temps." },
  { key: "mobility", label: "M'étirer 5 minutes", icon: "Activity", description: "Devant une série, ça compte." },
  { key: "breathing", label: "5 minutes au calme", icon: "Wind", description: "Sans téléphone, assise ou allongée." },
  { key: "gratitude", label: "Noter 3 choses qui se sont bien passées", icon: "Sparkles", description: "À la salle ou ailleurs." },
  { key: "social_limit", label: "Moins de temps sur les réseaux", icon: "EyeOff", description: "Surtout les comptes où tu te compares." },
  { key: "single_priority", label: "Une seule chose à faire aujourd'hui", icon: "Flag", description: "Tu la choisis le matin, le reste c'est en plus." },
];

/** Jours cochés d'affilée jusqu'à « today » : un seul jour manquant remet à 0. */
export function habitStreak(dates: Iterable<string>, today: string): number {
  const done = new Set(dates);
  const cursor = new Date(`${today}T12:00:00Z`);
  let streak = 0;
  while (done.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

// ── Journal ───────────────────────────────────────────────────────────────────

export interface JournalPrompt {
  key: string;
  label: string;
  prompt: string;
}

export const JOURNAL_PROMPTS: JournalPrompt[] = [
  { key: "victoire", label: "Petite victoire", prompt: "C'est quoi le truc que t'as réussi cette semaine et que t'as dit à personne ?" },
  { key: "apres_seance", label: "Après la séance", prompt: "Comment tu te sentais en sortant de ta dernière séance ?" },
  { key: "obstacle", label: "Ce qui bloque", prompt: "Qu'est-ce qui te freine en ce moment ? Si quelqu'un que tu aimes vivait la même chose, tu lui dirais quoi ?" },
  { key: "avant_seance", label: "Avant la séance", prompt: "Qu'est-ce qui te rendrait fière en sortant de ta prochaine séance ?" },
  { key: "image_corporelle", label: "Mon corps", prompt: "Qu'est-ce que ton corps t'a permis de faire aujourd'hui ?" },
  { key: "gratitude", label: "Merci", prompt: "Il s'est passé quoi de bien aujourd'hui, même un petit truc ?" },
  { key: "libre", label: "Libre", prompt: "T'as quoi en tête, là ?" },
];

/** Prompts écrits par d'autres écrans (la revue de la semaine), à nommer dans la liste. */
export const JOURNAL_LABELS: Record<string, string> = {
  ...Object.fromEntries(JOURNAL_PROMPTS.map((p) => [p.key, p.label])),
  bilan_semaine: "Ma semaine",
};

/** La question du jour, la même toute la journée. « today » : AAAA-MM-JJ, heure de Paris. */
export function promptIndexOfDay(today: string): number {
  return Math.floor(Date.parse(`${today}T00:00:00Z`) / 86400000) % JOURNAL_PROMPTS.length;
}
