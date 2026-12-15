// Types/constantes pures (aucun import serveur) — catégories partagées par
// tout ce qui touche aux lead magnets (LeadMagnetsExplorer, la routine
// cloud, CoachLeadMagnetManager), pour rester importables depuis un
// composant client sans entraîner createServerSupabase (next/headers) dans
// le bundle navigateur, ce qui casse le build Next.js.

export const RESOURCE_CATEGORIES = [
  "Entraînement",
  "Nutrition",
  "Récupération",
  "Steps & activité quotidienne",
  "Psychologie",
  "Entrepreneuriat",
  "Général",
] as const;

export type ResourceCategory = (typeof RESOURCE_CATEGORIES)[number];

// Sous-catégories pour le filtre de recherche des lead magnets — utile
// seulement à partir du moment où une catégorie a assez d'entrées pour que
// naviguer dedans sans sous-filtre devienne pénible. Liste vivante, appelée
// à grossir avec la production de contenu ; "Général" reste sans
// sous-catégorie (catch-all volontairement large, pas un vrai thème).
export const RESOURCE_SUBCATEGORIES: Record<ResourceCategory, readonly string[]> = {
  "Entraînement": [
    "Intensité & RIR",
    "Volume & fréquence",
    "Technique & exécution",
    "Programmation",
    "Débutants",
    "Hypertrophie",
    "Force",
  ],
  "Nutrition": [
    "Macronutriments",
    "Timing & fréquence des repas",
    "Perte de gras",
    "Prise de masse",
    "Compléments",
    "Comportement alimentaire",
    "Jeûne & fenêtres",
  ],
  "Récupération": [
    "Sommeil",
    "Gestion de la fatigue",
    "Étirements & mobilité",
    "Deload & diet break",
  ],
  "Steps & activité quotidienne": [
    "Marche & NEAT",
    "Objectifs de pas",
    "Activité hors salle",
  ],
  "Psychologie": [
    "Motivation",
    "Confiance & image corporelle",
    "Stress & charge mentale",
    "Habitudes & discipline",
    "Débuter en salle",
  ],
  "Entrepreneuriat": [
    "Lancement & offre",
    "Mindset entrepreneurial",
    "Gestion du temps",
    "Finances & tarifs",
    "Clients & fidélisation",
  ],
  "Général": [],
};

// Guides écrits pour les coachs (catégorie Entrepreneuriat, ou titre qui parle
// de « ton client », de prospects...). Jamais envoyés aux membres : la cible
// publique est B2C (débutantes en musculation).
const COACH_TITLE = /\b(ton|tes|ta|un|une|ses|son|des|tous tes) clients?\b|\bclientèle\b|\bprospects?\b|\bcoachs?\b|\bcoaching en ligne\b/i;

export function isMemberFacingGuide(guide: { category?: string | null; title?: string | null }): boolean {
  if (guide.category === "Entrepreneuriat") return false;
  return !COACH_TITLE.test(guide.title ?? "");
}
