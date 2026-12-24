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
  title: "Tu sais ce qui te bloque, toi ?",
  text: "6 questions, et tu sais si ça vient de ton programme, de ton suivi ou de ton assiette.",
};

const BRIDGES: Partial<Record<ResourceCategory, GuideBridge>> = {
  "Entraînement": {
    title: "Tu sais quoi faire en salle. Tu sais si ça avance ?",
    text: "6 questions pour savoir si ce qui te freine vient de ton programme, de ton suivi ou de ton assiette.",
  },
  "Nutrition": {
    title: "Tu sais quoi manger. Maintenant, faut tenir.",
    text: "6 questions pour savoir où ça coince : ton assiette, ton programme ou ton suivi.",
  },
  "Récupération": {
    title: "Tu récupères mieux. Pour progresser sur quoi ?",
    text: "6 questions pour savoir ce qui te freine le plus : ton programme, ton suivi ou ton assiette.",
  },
  "Steps & activité quotidienne": {
    title: "Tu bouges plus. Et en salle, ça donne quoi ?",
    text: "6 questions pour savoir si c'est ton programme, ton suivi ou ton assiette qui te freine.",
  },
  "Psychologie": {
    title: "Le mental suit quand tu vois que ça avance.",
    text: "6 questions sur ton programme, ton suivi et ton assiette, et tu sais quoi changer en premier.",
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
