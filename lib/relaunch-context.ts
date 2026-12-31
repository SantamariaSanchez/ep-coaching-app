// Contexte personnel injecté dans la relance d'un agent IA (lib/coach-agent-
// checkin.ts) : objectif et niveau de LA personne, pour un message adapté à
// chacun et pas pensé pour une seule cible. Sécurité : relation difficile à
// l'alimentation signalée → aucun chiffre, aucun poids, aucune calorie
// (lib/eating-safety.ts). Fichier pur, testé dans lib/__tests__.
import { eatingSafetyLevel, parseEatingRelation } from "@/lib/eating-safety";

const GOALS: Record<string, string> = {
  perte_poids: "perdre du gras",
  prise_muscle: "prendre du muscle",
  performance: "progresser en performance",
  sante_bien_etre: "être en forme et en bonne santé",
  remise_en_forme: "se remettre en forme",
};
const LEVELS: Record<string, string> = {
  debutant: "débute en musculation",
  intermediaire: "a déjà une base en musculation",
  confirme: "a un niveau confirmé en musculation",
};

export function relaunchContext(input: { goal?: string | null; level?: string | null; eatingRelationship?: unknown }): string {
  const parts: string[] = [];
  const goal = input.goal ? GOALS[input.goal] : undefined;
  const level = input.level ? LEVELS[input.level] : undefined;
  if (goal) parts.push(`Son objectif : ${goal}.`);
  if (level) parts.push(`La personne ${level}, adapte le vocabulaire à ce niveau.`);
  const safety = eatingSafetyLevel(parseEatingRelation(input.eatingRelationship));
  if (safety !== "clear") {
    parts.push("Relation à l'alimentation signalée comme sensible : ne parle ni de poids, ni de calories, ni de déficit, ni de chiffres de nutrition. Reste sur l'entraînement, le sommeil et la régularité.");
  }
  return parts.join(" ");
}
