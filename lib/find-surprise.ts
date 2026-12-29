"use client";

import { findSurpriseAction } from "@/app/actions/surprises";
import { surpriseOf } from "@/lib/surprises";

// Une surprise trouvée : une seule fois par personne. Le téléphone garde la
// liste pour ne pas redemander au serveur, la base tranche.
const KEY = "ep-surprises-v1";
export const SURPRISE_EVENT = "ep:surprise";
export interface SurpriseFound { id: string; found: number; total: number }

export function findSurprise(id: string): void {
  if (!surpriseOf(id)) return;
  let mine: string[] = [];
  try { mine = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch {}
  if (!Array.isArray(mine)) mine = [];
  if (mine.includes(id)) return;
  void findSurpriseAction(id).then((r) => {
    try { localStorage.setItem(KEY, JSON.stringify([...mine, id])); } catch {}
    if (r.fresh) window.dispatchEvent(new CustomEvent<SurpriseFound>(SURPRISE_EVENT, { detail: { id, found: r.found, total: r.total } }));
  }).catch(() => {}); // hors ligne : la prochaine fois
}
