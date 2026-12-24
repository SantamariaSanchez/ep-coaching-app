import { MACHINE_BRANDS } from "./exercise-library-content";
import { movementOf } from "./exercise-catalogue";

// La marque et les réglages d'une machine s'écrivent en séance, dans la note de
// l'exercice : « Technogym, siège 4 ». Ils restent d'une séance à l'autre.

export const MACHINE_SETTINGS = ["Siège", "Dossier", "Pieds", "Prise"] as const;

const parts = (note: string) => note.split(/,|\n/).map((p) => p.trim()).filter(Boolean);

/** Marque écrite dans la note. */
export function brandIn(note: string): string | null {
  const low = parts(note).map((p) => p.toLowerCase());
  return MACHINE_BRANDS.find((b) => low.includes(b.toLowerCase())) ?? null;
}

/** Une seule marque à la fois, en tête. La toucher de nouveau l'enlève. */
export function toggleBrand(note: string, brand: string): string {
  const now = brandIn(note);
  const rest = now ? note.replace(new RegExp(`${now}\\s*(,|\\n)?\\s*`, "i"), "").replace(/[,\s]+$/, "") : note.trim();
  return now === brand ? rest : [brand, rest].filter(Boolean).join(", ");
}

/** Ajoute un réglage à compléter : « Siège ». */
export function addSetting(note: string, setting: string): string {
  const base = note.replace(/[,\s]+$/, "");
  return `${base ? `${base}, ${setting.toLowerCase()}` : setting} `;
}

/** Exercice sur machine ou à la poulie : la marque a un sens. */
export function hasMachine(name: string): boolean {
  const m = movementOf(name);
  return !!m && /machine|poulie|smith/i.test(m.equipment);
}
