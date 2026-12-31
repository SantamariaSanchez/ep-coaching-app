import { frNumber } from "./fr-number";

// Fin des 60 jours : ce qu'elle a fait, avec ses chiffres à elle, avant de lui
// parler de la suite. Rien de noté : null, on ne dit rien plutôt qu'un 0.

export interface TrialRecap {
  sessions: number;
  /** La charge qui a le plus monté depuis la première fois. */
  lift: { name: string; from: number; to: number } | null;
}

/**
 * Au-delà, ce n'est plus elle qui a progressé : une autre machine, une autre
 * salle ou une faute de frappe (26/12/2026 : « de 12,5 à 55 kg » aux
 * élévations, sur 2 machines différentes).
 */
export const MAX_TRUE_RISE = 3;

export function trialRecap(
  sessions: number,
  loads: { exercise_name: string; weight_kg: number | null; achieved_at: string }[],
): TrialRecap | null {
  const byName = new Map<string, { name: string; from: number; to: number }>();
  const dated = loads.filter((l) => Number(l.weight_kg) > 0).sort((a, b) => a.achieved_at.localeCompare(b.achieved_at) || Number(a.weight_kg) - Number(b.weight_kg));
  for (const l of dated) {
    const key = l.exercise_name.trim().toLowerCase();
    const w = Number(l.weight_kg);
    const seen = byName.get(key);
    if (!seen) byName.set(key, { name: l.exercise_name.trim(), from: w, to: w });
    else seen.to = Math.max(seen.to, w);
  }
  let lift: TrialRecap["lift"] = null;
  for (const l of byName.values()) {
    if (l.to > l.from && l.to <= l.from * MAX_TRUE_RISE && (!lift || l.to / l.from > lift.to / lift.from)) lift = l;
  }
  return sessions > 0 || lift ? { sessions, lift } : null;
}

/** La même phrase dans le mail et sur l'écran. `t` traduit, `{…}` est rempli après. */
export function trialRecapLines(recap: TrialRecap | null, t: (s: string) => string = (s) => s): string[] {
  if (!recap) return [];
  const lines: string[] = [];
  if (recap.sessions > 0) lines.push(t(recap.sessions > 1 ? "T'as fait {n} séances." : "T'as fait ta première séance.").replace("{n}", frNumber(recap.sessions)));
  if (recap.lift) {
    lines.push(
      t("{ex} : de {a} à {b} kg.")
        .replace("{ex}", t(recap.lift.name))
        .replace("{a}", frNumber(recap.lift.from))
        .replace("{b}", frNumber(recap.lift.to)),
    );
  }
  return lines;
}
