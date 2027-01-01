import { REEL_TITLE_MAX_WORDS, REEL_TITLE_MIN_WORDS } from "@/lib/reel-title";

/**
 * Codes visuels d'un reel, relevés sur les captures données par Emmanuel
 * comme références de « ce à quoi ressemble un bon contenu » (22 et 24/12/2026).
 * C'est son choix de direction visuelle, pas une preuve que ces codes font
 * des vues : à juger sur les stats de ses propres reels.
 * Source unique : guide de format du Studio, mode tournage, prompts copiés et
 * connecteur Claude. Ne pas recopier ces règles ailleurs.
 */
export const REEL_CAPTION_MAX_WORDS = 4;

export const REEL_VISUAL_CODES: { label: string; rule: string }[] = [
  { label: "Titre", rule: "Le titre hook est écrit en gros au-dessus de ta tête dès la première image, dans un cartouche blanc à texte noir ou en blanc très épais, puis il s'efface après quelques secondes." },
  { label: "Cadre", rule: "Toi de la tête à la taille, de face, dans un vrai lieu (salle, cuisine, chambre). Laisse de la place au-dessus de ta tête pour le titre." },
  { label: "Sous-titres", rule: `${REEL_CAPTION_MAX_WORDS} mots au plus à la fois, en gras, sous le menton, jamais sur le visage.` },
  { label: "Incrustations", rule: "Ce que tu nommes apparaît à côté de toi au moment où tu le dis : photo de l'aliment ou de la machine, capture de l'appli, vrai commentaire, liste qui se remplit." },
  { label: "Mot clé", rule: "Le chiffre ou le mot qui compte passe en très gros, dans une seule couleur d'accent, la même sur tous tes reels." },
  { label: "Marges", rule: "Rien d'important à droite ni tout en bas : les boutons et la légende d'Instagram les recouvrent." },
];

/**
 * Vrai pour un reel où l'on parle. Pas pour une longue vidéo YouTube, un post
 * écrit, le reel texte court (une phrase sur un plan de fond, sans voix), ni
 * le B-roll, qui décrit déjà ses plans et ses textes ligne par ligne.
 */
export function hasReelVisualCodes(f: { id: string; filmed: boolean; shape: string }, platform?: string | null): boolean {
  return f.filmed && f.id !== "texte_ecran" && f.shape !== "broll" && (!platform || platform === "reel");
}

/** Bloc à coller dans un prompt de script. */
export function reelVisualPromptBlock(): string {
  return [
    "VISUEL DU REEL (à respecter dans les notes de montage, jamais dans le texte parlé) :",
    ...REEL_VISUAL_CODES.map((c) => `- ${c.label} : ${c.rule}`),
    `- Le titre garde sa règle : ${REEL_TITLE_MIN_WORDS} à ${REEL_TITLE_MAX_WORDS} mots, sans ponctuation. Aucun faux commentaire, faux résultat ni fausse capture.`,
  ].join("\n");
}
