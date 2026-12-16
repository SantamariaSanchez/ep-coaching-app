// Trame du retour coach sur une vidéo d'exécution (Notion, Dépôt rapide,
// bilan vidéo d'une coach bodybuilding féminin, 16/12/2026) : d'abord ce
// qui est bien, dit précisément ; puis UN seul point à travailler ; puis le
// réglage concret pour la prochaine séance (placement, appui, matériel) ;
// et la demande de renvoyer une vidéo, parce qu'une technique validée une
// fois ne l'est pas pour toujours. Fichier pur, client et serveur, testé.

export const CORRECTION_FEEDBACK_PARTS = [
  "Ce qui est bien :",
  "Le point à travailler (un seul) :",
  "Le réglage pour la prochaine séance :",
] as const;

export const CORRECTION_FEEDBACK_CLOSING = "Renvoie-moi une vidéo de cet exercice à ta prochaine séance, qu'on vérifie que ça tient.";

/** Texte inséré dans le champ de retour, à compléter par le coach. */
export function correctionFeedbackTemplate(): string {
  return [...CORRECTION_FEEDBACK_PARTS.map((p) => `${p} `), CORRECTION_FEEDBACK_CLOSING].join("\n\n");
}

/**
 * Vrai si le coach a laissé une partie de la trame vide : son titre seul,
 * suivi directement d'un autre titre, de la phrase de fin ou de rien.
 */
export function hasEmptyTemplatePart(text: string): boolean {
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l !== "");
  const markers = new Set<string>([...CORRECTION_FEEDBACK_PARTS, CORRECTION_FEEDBACK_CLOSING]);
  return lines.some((l, i) => (CORRECTION_FEEDBACK_PARTS as readonly string[]).includes(l) && (i === lines.length - 1 || markers.has(lines[i + 1])));
}
