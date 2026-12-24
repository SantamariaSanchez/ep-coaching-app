import type { Measurement } from "@/utils/measurements";

export type MeasureKey = Exclude<keyof Measurement, "id" | "client_id" | "measured_at" | "notes" | "body_fat_method">;

/** Dans l'ordre où une débutante les regarde. `main` : montrées d'office à la saisie. */
export const MEASURES: { key: MeasureKey; label: string; unit: string; main?: boolean }[] = [
  { key: "weight", label: "Poids", unit: "kg", main: true },
  { key: "waist", label: "Taille", unit: "cm", main: true },
  { key: "hips", label: "Hanches", unit: "cm", main: true },
  { key: "thigh", label: "Cuisse", unit: "cm", main: true },
  { key: "arm_relaxed", label: "Bras", unit: "cm", main: true },
  { key: "body_fat", label: "Masse grasse", unit: "%", main: true },
  { key: "abdomen", label: "Ventre", unit: "cm" },
  { key: "chest", label: "Poitrine", unit: "cm" },
  { key: "shoulders", label: "Épaules", unit: "cm" },
  { key: "arm_flexed", label: "Bras contracté", unit: "cm" },
  { key: "forearm", label: "Avant-bras", unit: "cm" },
  { key: "calf", label: "Mollet", unit: "cm" },
  { key: "neck", label: "Cou", unit: "cm" },
];

export interface MeasureRow { key: MeasureKey; label: string; unit: string; value: number; delta: number | null; since: string | null }

/**
 * La dernière valeur de chaque mesure et l'écart avec la toute première. Une
 * prise n'a pas forcément tout : on cherche pour chaque mesure la dernière fois
 * où elle a été notée, au lieu de comparer deux prises incomplètes.
 */
export function latestMeasures(rows: Measurement[], fields = MEASURES): MeasureRow[] {
  const sorted = [...rows].sort((a, b) => b.measured_at.localeCompare(a.measured_at));
  return fields.flatMap((f) => {
    const known = sorted.filter((m) => m[f.key] != null);
    if (known.length === 0) return [];
    const last = known[0], first = known[known.length - 1];
    const same = known.length < 2;
    // Une masse grasse ne se compare qu'avec la même méthode.
    const comparable = !same && (f.key !== "body_fat" || last.body_fat_method === first.body_fat_method);
    const value = Number(last[f.key]);
    return [{ key: f.key, label: f.label, unit: f.unit, value, delta: comparable ? Math.round((value - Number(first[f.key])) * 10) / 10 : null, since: comparable ? first.measured_at : null }];
  });
}
