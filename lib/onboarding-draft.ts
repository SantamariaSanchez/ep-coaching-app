// Brouillon d'un questionnaire : page rechargée, téléphone verrouillé, on
// reprend où on en était. Les photos ne survivent pas (un fichier ne se garde
// pas ici), le reste si.
import type { Answers } from "@/lib/onboarding-questions";

/** Le questionnaire d'arrivée. L'accueil y range déjà le lieu et le nombre de séances choisis avant le compte. */
export const ARRIVAL_DRAFT = "ep-arrivee-v2";

export interface Draft { answers: Answers; phase?: string; at: number }

export function parseDraft(raw: string | null): Draft | null {
  try {
    const d = JSON.parse(raw ?? "null") as Partial<Draft> | null;
    if (!d || typeof d.answers !== "object" || !d.answers || Array.isArray(d.answers)) return null;
    return { answers: d.answers, phase: typeof d.phase === "string" ? d.phase : undefined, at: Number.isInteger(d.at) && d.at! >= 0 ? d.at! : 0 };
  } catch { return null; }
}
export function loadDraft(key: string): Draft | null {
  try { return typeof window === "undefined" ? null : parseDraft(localStorage.getItem(key)); } catch { return null; }
}
export function saveDraft(key: string, d: Draft): void {
  try { localStorage.setItem(key, JSON.stringify(d)); } catch { /* stockage plein ou navigation privée */ }
}
export function clearDraft(key: string): void {
  try { localStorage.removeItem(key); } catch { /* idem */ }
}
