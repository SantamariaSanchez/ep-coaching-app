// Partie sans base de données : la seule que les composants du navigateur importent.
// La lecture en base reste dans le fichier du même nom sans « -shared ».
// Modèle économique du coach (Business Model Canvas, 9 blocs classiques) —
// Axe 6, passe "masterclass" 2026-09-09. Une ligne par coach (clé primaire
// coach_id), chaque bloc est un texte libre indépendant.

export interface BusinessCanvas {
  coach_id: string;
  value_proposition: string | null;
  customer_segments: string | null;
  channels: string | null;
  customer_relationships: string | null;
  revenue_streams: string | null;
  key_resources: string | null;
  key_activities: string | null;
  key_partners: string | null;
  cost_structure: string | null;
  updated_at: string;
}

export type CanvasBlockKey = Exclude<keyof BusinessCanvas, "coach_id" | "updated_at">;

export interface CanvasBlockInfo {
  key: CanvasBlockKey;
  label: string;
  prompt: string;
}

// Ordre de lecture classique du Business Model Canvas (Osterwalder),
// adapté au vocabulaire d'un coach individuel plutôt qu'à une entreprise
// générique — chaque "prompt" est une vraie question, pas un intitulé sec.
export const CANVAS_BLOCKS: CanvasBlockInfo[] = [
  {
    key: "value_proposition",
    label: "Le problème que tu règles",
    prompt: "Un problème précis, et pourquoi toi plutôt qu'un autre coach.",
  },
  {
    key: "customer_segments",
    label: "Pour qui",
    prompt: "Son niveau, son objectif, son budget, sa vie.",
  },
  {
    key: "channels",
    label: "Où on te trouve",
    prompt: "Instagram, YouTube, le bouche-à-oreille…",
  },
  {
    key: "customer_relationships",
    label: "Comment tu suis tes clientes",
    prompt: "Messages, check-ins, appels, et combien de fois.",
  },
  {
    key: "revenue_streams",
    label: "Comment tu es payé",
    prompt: "Abonnement, forfait, formations…",
  },
  {
    key: "key_resources",
    label: "Ce qu'il te faut",
    prompt: "Ton temps, l'appli, ton contenu, ton réseau.",
  },
  {
    key: "key_activities",
    label: "Ce que tu fais chaque semaine",
    prompt: "Créer, coacher, parler à des gens nouveaux.",
  },
  {
    key: "key_partners",
    label: "Qui t'aide",
    prompt: "Des salles, des kinés, des influenceuses, d'autres coachs.",
  },
  {
    key: "cost_structure",
    label: "Ce que ça te coûte",
    prompt: "Outils, pub, déplacements, matériel.",
  },
];
