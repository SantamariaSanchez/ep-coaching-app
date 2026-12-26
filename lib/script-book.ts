// Mes messages et mes questions (24/12/2026, « je peux même pas les modifier, en
// ajouter »). L'appli livre des textes de départ ; dès que le coach touche une
// étape, c'est sa version à lui qui compte, et « revenir à l'origine » la rend.
// Rangé dans user_app_setup.answers.script_book. Fichier pur, testé.

import type { CallScript } from "@/lib/call-scripts";
import { SETTING_STEPS } from "@/lib/setting-playbook";

export interface ScriptLine {
  id: string;
  text: string;
  /** À quoi elle sert. */
  why?: string;
  /** Ce qu'elle vient de dire. */
  says?: string;
}
export interface ScriptStep { id: string; label: string; lines: ScriptLine[]; mine?: boolean }
export interface ScriptBook {
  /** « setting:engager », « vente:prix » : l'étape entière, telle que le coach la veut. */
  lines: Record<string, ScriptLine[]>;
  /** Étapes de messages ajoutées par le coach. */
  steps: { id: string; label: string }[];
}
export const EMPTY_BOOK: ScriptBook = { lines: {}, steps: [] };

const MAX_LINES = 40;
const MAX_STEPS = 12;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const rec = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export function cleanBook(raw: unknown): ScriptBook {
  const src = rec(raw);
  const steps = (Array.isArray(src.steps) ? src.steps : [])
    .map((s) => ({ id: text(rec(s).id, 40), label: text(rec(s).label, 30) }))
    .filter((s) => /^mine-[a-z0-9-]+$/.test(s.id) && s.label)
    .slice(0, MAX_STEPS);
  const lines: ScriptBook["lines"] = {};
  for (const [key, list] of Object.entries(rec(src.lines)).slice(0, 80)) {
    if (!/^[a-z]{2,20}:[a-z0-9-]{1,40}$/.test(key) || !Array.isArray(list)) continue;
    lines[key] = list
      .map((l) => {
        const o = rec(l);
        const why = text(o.why, 800), says = text(o.says, 120);
        return { id: text(o.id, 40), text: text(o.text, 1500), ...(why ? { why } : {}), ...(says ? { says } : {}) };
      })
      .filter((l) => l.id && l.text)
      .slice(0, MAX_LINES);
  }
  return { lines, steps };
}

const numbered = (list: Omit<ScriptLine, "id">[]): ScriptLine[] => list.map((l, i) => ({ id: `o${i}`, ...l }));

/** Les étapes de messages : celles de l'appli, puis les siennes. */
export function settingSteps(book: ScriptBook): ScriptStep[] {
  return [
    ...SETTING_STEPS.map((s) => ({ id: s.id, label: s.label, lines: book.lines[`setting:${s.id}`] ?? numbered(s.messages.map((m, i) => ({ text: m, ...(s.says?.[i] ? { says: s.says[i] } : {}) }))) })),
    ...book.steps.map((s) => ({ ...s, mine: true, lines: book.lines[`setting:${s.id}`] ?? [] })),
  ];
}

/** Les étapes d'un appel, avec les questions du coach. */
export function callSteps(book: ScriptBook, script: CallScript): ScriptStep[] {
  return script.steps.map((s) => ({ id: s.id, label: s.label, lines: book.lines[`${script.id}:${s.id}`] ?? numbered(s.questions) }));
}

export const isEdited = (book: ScriptBook, key: string) => key in book.lines && !key.startsWith("setting:mine-");

/** Remplace, ajoute, déplace ou retire une ligne : toujours l'étape entière. */
export function withLine(list: ScriptLine[], line: ScriptLine): ScriptLine[] {
  return list.some((l) => l.id === line.id) ? list.map((l) => (l.id === line.id ? line : l)) : [...list, line];
}
export function moveLine(list: ScriptLine[], id: string, by: 1 | -1): ScriptLine[] {
  const i = list.findIndex((l) => l.id === id), j = i + by;
  if (i < 0 || j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
