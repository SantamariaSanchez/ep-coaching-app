// Le nom et la couleur d'un bloc d'agenda, les mêmes dans la liste du
// téléphone, la grille de l'ordinateur et la fiche.

import { blockKind } from "@/lib/agenda-engine";

type Look = { icon: string | null; label: string; color: string };

/** « Séance : Push » : l'icône et la couleur disent déjà que c'est une séance. */
export const nameOf = (b: { label: string }) => b.label.replace(/^Séance : /, "");
export const isReveilLabel = (label: string) => /r[ée]veil/i.test(label);

/** Une couleur par sujet, la même que partout dans l'appli. Un bloc libre garde
 *  la sienne, sauf l'ancien rouge posé d'office. */
export function shownColor(b: Look): string {
  const kind = blockKind(b);
  if (kind === "seance") return "var(--hue-seance)";
  if (kind === "repas") return "var(--hue-kcal)";
  if (kind === "trajet") return "var(--hue-pas)";
  if (b.icon === "sommeil" || b.icon === "bilan" || /bilan/i.test(b.label)) return "var(--hue-sommeil)";
  if (kind === "travail") return "var(--ep-info)";
  return /^(#e01e1e|#ef4444|#dc2626|#f87171|var\(--ep-(accent|bad))/i.test(b.color) ? "var(--hue-lip)" : b.color;
}
