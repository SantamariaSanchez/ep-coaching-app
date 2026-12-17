// Fin d'un guide gratuit : le pont vers le diagnostic dépend de ce que le
// guide vient de régler. Mécanisme tiré d'une transcription sur les lead
// magnets (Dépôt rapide, 16/12/2026) : un guide résout UN problème en
// entier, et en le résolvant il en fait apparaître un autre, celui que la
// suite règle. On nomme ce problème suivant au lieu d'une phrase générique.
//
// Les quatre blocages viennent du diagnostic (lib/diagnostic.ts : démarrage,
// programme, suivi, alimentation) : on ne promet rien qu'il ne fait pas.
// Aucun chiffre, aucune promesse de résultat. Module pur, testé dans
// lib/__tests__/lead-magnet-bridge.test.ts.
import type { ResourceCategory } from "@/lib/resource-categories";

export interface GuideBridge {
  title: string;
  text: string;
}

export const DEFAULT_BRIDGE: GuideBridge = {
  title: "Tu sais pas encore ce qui te bloque, toi ?",
  text: "Six questions, et tu sais si ça vient de ton programme, de ton suivi ou de ton assiette. Et quoi changer en premier.",
};

const BRIDGES: Partial<Record<ResourceCategory, GuideBridge>> = {
  "Entraînement": {
    title: "Tu sais quoi faire en salle. Tu sais si ça avance ?",
    text: "Un bon programme marche quand tu montes en charge au fil des semaines, et ça se voit seulement si tu notes tes séances. Six questions pour savoir si ce qui te bloque vient de ton programme, de ton suivi ou de ton assiette.",
  },
  "Nutrition": {
    title: "Savoir quoi manger, c'est la moitié. L'autre, c'est tenir.",
    text: "La plupart des filles lâchent au bout de quelques semaines, pas par manque d'infos. Six questions pour savoir si ça coince dans ton assiette, ton programme ou ton suivi, et quoi changer en premier.",
  },
  "Récupération": {
    title: "Mieux récupérer, d'accord. Pour progresser sur quoi ?",
    text: "La récup aide quand l'entraînement et l'assiette suivent derrière. Six questions pour savoir lequel des deux te freine le plus en ce moment.",
  },
  "Steps & activité quotidienne": {
    title: "Tu bouges plus. Et en salle, ça donne quoi ?",
    text: "Les pas aident à perdre du gras, les muscles se construisent en salle. Six questions pour savoir si ton programme, ton suivi ou ton assiette te freine.",
  },
  "Psychologie": {
    title: "Le mental suit quand tu vois que ça avance.",
    text: "Et pour voir que ça avance, il faut savoir où ça coince. Six questions sur ton programme, ton suivi et ton assiette, sans jugement, et tu sais quoi changer en premier.",
  },
};

/** Le texte de fin d'un guide selon sa catégorie (générique si la catégorie n'a pas de pont). */
export function guideBridge(category: string | null | undefined): GuideBridge {
  if (!category) return DEFAULT_BRIDGE;
  return BRIDGES[category as ResourceCategory] ?? DEFAULT_BRIDGE;
}

/** Tous les textes, pour la traduction et les tests. */
export function allGuideBridges(): GuideBridge[] {
  return [DEFAULT_BRIDGE, ...Object.values(BRIDGES).filter((b): b is GuideBridge => !!b)];
}
