import { comebackLoad, type Comeback } from "@/lib/comeback";
// Échauffement d'une séance, en 3 temps (lib/coaching-knowledge.ts,
// « Échauffement ») : les articulations, les muscles à charge très légère,
// puis la montée jusqu'à la charge du jour. Fichier pur, testé dans
// lib/__tests__/warmup-data.test.ts.

export type WarmupType = "haut" | "bas";

const PARTS: Record<WarmupType, { joints: string[]; light: string[] }> = {
  haut: { joints: ["épaules", "coudes", "poignets"], light: ["Tirage vertical", "Développé horizontal"] },
  bas: { joints: ["hanches", "genoux", "chevilles"], light: ["Leg extension", "Leg curl"] },
};

const HAUT = /push|pull|pouss|tirage|\bhaut\b|\bpec|\bdos\b|epaule|triceps|biceps|\bbras\b|trapeze|rhomboide|dorsal/;
const BAS = /\blegs?\b|jambe|bas du corps|squat|quad|fess|mollet|ischio|cuisse|adducteur/;

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Haut, bas, ou les deux quand la séance mélange (ou ne le dit pas). */
export function warmupTypes(dayLabel: string, muscleGroups: string[]): WarmupType[] {
  const all = [dayLabel, ...muscleGroups].map(plain).join(" ");
  const types: WarmupType[] = [];
  if (HAUT.test(all)) types.push("haut");
  if (BAS.test(all)) types.push("bas");
  return types.length > 0 ? types : ["haut", "bas"];
}

/** Ce qu'on bouge et ce qu'on fait léger : court, même pour un corps entier. */
export function warmupPlan(dayLabel: string, muscleGroups: string[]): { joints: string[]; light: string[] } {
  const types = warmupTypes(dayLabel, muscleGroups);
  if (types.length === 1) return PARTS[types[0]];
  return {
    joints: types.flatMap((t) => PARTS[t].joints.slice(0, 2)),
    light: types.map((t) => PARTS[t].light[0]),
  };
}

export interface RampSet {
  weightKg: number;
  reps: number;
}

export interface MovementPrep {
  exerciseName: string;
  ramps: RampSet[];
}

// Multiple de 2,5 le plus proche (charges courantes en salle).
const roundToPlate = (weight: number) => Math.round(weight / 2.5) * 2.5;

/**
 * Séries de montée sur les 3 premiers mouvements de la séance, à partir de la
 * série la plus lourde de la dernière fois (jamais la dernière série, souvent
 * plus légère). Sans charge connue : aucune série, on monte au ressenti.
 */
export function buildMovementPreps(
  exercises: { name: string; position: number }[],
  prevWeights: Record<string, { weight: number | null }>,
  prevSets?: Record<string, { weight: number | null }[]>,
  comebacks?: Record<string, Comeback<{ weight: number | null }>>
): MovementPrep[] {
  const mains = [...exercises].sort((a, b) => a.position - b.position).slice(0, 3);
  return mains.map((ex) => {
    const key = ex.name.toLowerCase();
    const heaviest = Math.max(0, ...(prevSets?.[key] ?? []).map((s) => s.weight ?? 0));
    const before = heaviest || prevWeights[key]?.weight || 0;
    // Retour après une pause : on monte vers la charge allégée, pas vers l'ancienne.
    const back = comebacks?.[key];
    const last = back?.daysAway != null && before > 0 ? comebackLoad(before, back.pct) : before;
    const ramps: RampSet[] = [];
    for (const [part, reps] of [[0.5, 8], [0.7, 5], [0.85, 3]] as const) {
      const weightKg = roundToPlate(last * part);
      // Petite charge : 2 marches qui tombent au même poids n'en font qu'une.
      if (weightKg > 0 && weightKg < last && weightKg > (ramps.at(-1)?.weightKg ?? 0)) ramps.push({ weightKg, reps });
    }
    return { exerciseName: ex.name, ramps };
  });
}
