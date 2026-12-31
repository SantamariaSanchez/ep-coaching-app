// Les catégories du Studio (29/12/2026, « on doit pouvoir choisir ses catégories,
// pour nous-mêmes ranger les choses »). Une seule liste : celles que l'appli
// remplit toute seule (nouveaux, à faire vite, formats du compte) et celles que
// le coach crée. Il peut tout renommer, masquer, réordonner, et mettre ou enlever
// un script à la main : sa main gagne toujours sur le rangement automatique.
// Rangé dans user_app_setup.answers.studio, à côté des autres réglages du Studio.

import { STUDIO_GROUPS } from "@/lib/content-themes";
import { cleanRules, type StudioRule, type StudioRules } from "@/lib/studio-rules";

export interface StudioCat { id: string; label: string; off?: boolean }
export interface StudioPrefs {
  /** Dans l'ordre choisi. Une catégorie automatique absente arrive à la fin. */
  cats: StudioCat[];
  /** Rangé à la main : 1 dedans, 0 enlevé. */
  marks: Record<string, Record<string, 0 | 1>>;
  /** Ce qu'il ajoute à l'écran. Rien par défaut : Reels et YouTube suffisent. */
  show: StudioExtra[];
  /** À corriger après, corbeille après, maximum (lib/studio-rules.ts). */
  rules: StudioRules;
}
/** Les posts écrits, les notes, la rangée de catégories. */
export const STUDIO_EXTRAS = ["posts", "notes", "cats"] as const;
export type StudioExtra = (typeof STUDIO_EXTRAS)[number];
export type StudioChange =
  | { type: "show"; id: StudioExtra; on: boolean }
  | { type: "rule"; id: StudioRule; n: number }
  | { type: "mark"; scripts: string[]; cat: string; on: boolean | null }
  | { type: "cats"; cats: StudioCat[] };

export const AUTO_CATS: StudioCat[] = [
  { id: "new", label: "Nouveaux" },
  { id: "soon", label: "À faire vite" },
  { id: "gym", label: "À la salle" },
  ...STUDIO_GROUPS.map(({ id, label }) => ({ id, label })),
];
const AUTO = new Map(AUTO_CATS.map((c) => [c.id, c]));
export const isAutoCat = (id: string): boolean => AUTO.has(id);

const MAX_CATS = 60;
const MAX_MARKS = 1500;
export const CAT_LABEL_MAX = 28;
export const cleanCatLabel = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, CAT_LABEL_MAX).trim() : "");
const ID = /^[\w-]{1,60}$/;

function cleanCats(raw: unknown): StudioCat[] {
  const out: StudioCat[] = [];
  const seen = new Set<string>();
  for (const c of Array.isArray(raw) ? raw : []) {
    const id = (c as StudioCat)?.id;
    if (typeof id !== "string" || !ID.test(id) || seen.has(id)) continue;
    // Une automatique porte son nom ; celles du coach commencent par « c_ ».
    if (!AUTO.has(id) && !id.startsWith("c_")) continue;
    const label = cleanCatLabel((c as StudioCat).label) || AUTO.get(id)?.label;
    if (!label) continue;
    seen.add(id);
    out.push({ id, label, ...((c as StudioCat).off ? { off: true } : {}) });
    if (out.length >= MAX_CATS) break;
  }
  for (const c of AUTO_CATS) if (!seen.has(c.id)) out.push({ ...c });
  return out;
}

export function cleanStudio(raw: unknown): StudioPrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<StudioPrefs>;
  const cats = cleanCats(r.cats);
  const known = new Set(cats.map((c) => c.id));
  const marks: StudioPrefs["marks"] = {};
  for (const [script, m] of Object.entries(r.marks && typeof r.marks === "object" ? r.marks : {}).slice(-MAX_MARKS)) {
    if (!ID.test(script) || !m || typeof m !== "object") continue;
    const kept = Object.entries(m).filter(([cat, v]) => known.has(cat) && (v === 0 || v === 1));
    if (kept.length) marks[script] = Object.fromEntries(kept) as Record<string, 0 | 1>;
  }
  const show = STUDIO_EXTRAS.filter((x) => Array.isArray(r.show) && r.show.includes(x));
  return { cats, marks, show, rules: cleanRules(r.rules) };
}

/** Un geste, appliqué pareil à l'écran et sur le serveur. */
export function applyStudio(prefs: StudioPrefs, change: StudioChange): StudioPrefs {
  if (change.type === "cats") return cleanStudio({ ...prefs, cats: change.cats });
  if (change.type === "show") return cleanStudio({ ...prefs, show: change.on ? [...prefs.show, change.id] : prefs.show.filter((x) => x !== change.id) });
  if (change.type === "rule") return cleanStudio({ ...prefs, rules: { ...prefs.rules, [change.id]: change.n } });
  const marks = { ...prefs.marks };
  for (const script of change.scripts.slice(0, 300)) {
    const mine = { ...marks[script] };
    delete marks[script];
    delete mine[change.cat];
    if (change.on !== null) mine[change.cat] = change.on ? 1 : 0;
    if (Object.keys(mine).length) marks[script] = mine;
  }
  return cleanStudio({ ...prefs, marks });
}

/** Dans la catégorie ou pas : la main d'abord, sinon ce que l'appli a calculé. */
export function inCat(prefs: StudioPrefs, script: string, cat: string, auto: boolean): boolean {
  const mark = prefs.marks[script]?.[cat];
  return mark === undefined ? auto : mark === 1;
}
