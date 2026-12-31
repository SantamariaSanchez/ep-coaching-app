// Moteur de l'agenda (2026-10-20) : calculs purs, sans import serveur,
// utilisables par la grille (WeeklyAgenda), le générateur « Construire ma
// semaine », les journées types et les server actions.
//
// Repères de temps :
//  - un bloc est stocké en jour calendaire (day_of_week 1..7) + heures
//    "HH:MM:SS" (fin "24:00:00" acceptée par Postgres pour finir à minuit) ;
//  - l'affichage raisonne en « colonnes » : la journée de la personne, de son
//    heure de début à son heure de fin. Une journée de nuit (20h -> 8h)
//    déborde sur le lendemain : un bloc du mardi à 2h appartient à la colonne
//    du lundi, à la minute « absolue » 26h (1560). Tout le positionnement se
//    fait en minutes absolues depuis minuit du jour de la colonne.

import { MEAL_SLOT_TIMES } from "@/lib/meal-slots";
import { frNumber } from "./fr-number";

// ── Temps ─────────────────────────────────────────────────────────────────

export function toMin(t: string): number {
  const [h, m] = t.slice(0, 5).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** "HH:MM" (sans secondes), 0..1440 ; 1440 donne "24:00". */
export function hhmm(min: number): string {
  const c = Math.max(0, Math.min(1440, Math.round(min)));
  return `${String(Math.floor(c / 60)).padStart(2, "0")}:${String(c % 60).padStart(2, "0")}`;
}

/** Heure lisible d'une minute absolue (26h -> "02:00"). */
export function clockLabel(absMin: number): string {
  return hhmm(((Math.round(absMin) % 1440) + 1440) % 1440);
}

export function durationLabel(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  if (r === 0) return `${h}h`;
  return `${h}h${String(r).padStart(2, "0")}`;
}

export function snap(min: number, step = 5): number {
  return Math.round(min / step) * step;
}

export const nextDay = (d: number) => (d % 7) + 1;
export const prevDay = (d: number) => (d === 1 ? 7 : d - 1);

export const DAY_LABELS = ["", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export const DAY_SHORT = ["", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
export const DAY_KEYS = ["", "lun", "mar", "mer", "jeu", "ven", "sam", "dim"] as const;
export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

// ── Fenêtre de journée (réglages) ─────────────────────────────────────────

export interface DayWindow {
  /** Minutes depuis minuit (0..1439). */
  start: number;
  /** Minutes depuis minuit (0..1440). <= start : la journée passe minuit. */
  end: number;
}

export const DEFAULT_WINDOW: DayWindow = { start: 360, end: 1320 };

export function isOvernight(w: DayWindow): boolean {
  return w.end <= w.start;
}

/** Début et fin de la journée en minutes absolues (fin > début). */
export function windowSpan(w: DayWindow): { s: number; e: number } {
  return { s: w.start, e: isOvernight(w) ? w.end + 1440 : w.end };
}

export function sanitizeWindow(start: unknown, end: unknown): DayWindow {
  const s = Number(start);
  const e = Number(end);
  const okS = Number.isFinite(s) && s >= 0 && s <= 1439 ? Math.round(s) : DEFAULT_WINDOW.start;
  let okE = Number.isFinite(e) && e >= 0 && e <= 1440 ? Math.round(e) : DEFAULT_WINDOW.end;
  if (okE === okS) okE = (okS + 16 * 60) % 1440;
  return { start: okS, end: okE };
}

// ── Blocs ─────────────────────────────────────────────────────────────────

export interface BlockLike {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  label: string;
  icon: string | null;
  color: string;
  link_ref?: string | null;
  tasks?: string[] | null;
  notes?: string | null;
  notify?: boolean;
  specific_date?: string | null;
}

/** Bloc placé dans une colonne, en minutes absolues. */
export interface Placed<B extends BlockLike = BlockLike> {
  block: B;
  col: number;
  s: number;
  e: number;
}

export function placeBlock<B extends BlockLike>(b: B, w: DayWindow): Placed<B> {
  const t = toMin(b.start_time);
  let te = toMin(b.end_time);
  if (te <= t) te = t + 5;
  if (isOvernight(w) && t < w.end) return { block: b, col: prevDay(b.day_of_week), s: t + 1440, e: te + 1440 };
  return { block: b, col: b.day_of_week, s: t, e: te };
}

export function placeAll<B extends BlockLike>(blocks: B[], w: DayWindow): Placed<B>[] {
  return blocks.map((b) => placeBlock(b, w));
}

/** Créneau calendaire (jour + heures) d'un intervalle absolu d'une colonne. Coupé en deux s'il passe minuit. */
export function toCalendar(col: number, s: number, e: number): { day_of_week: number; start_time: string; end_time: string }[] {
  const out: { day_of_week: number; start_time: string; end_time: string }[] = [];
  let a = Math.round(s);
  let b = Math.round(e);
  let day = col;
  while (a >= 1440) {
    a -= 1440;
    b -= 1440;
    day = nextDay(day);
  }
  while (b > a) {
    const pieceEnd = Math.min(b, 1440);
    if (pieceEnd - a >= 5) out.push({ day_of_week: day, start_time: `${hhmm(a)}:00`, end_time: `${hhmm(pieceEnd)}:00` });
    if (b <= 1440) break;
    a = 0;
    b -= 1440;
    day = nextDay(day);
  }
  return out;
}

// ── Types de bloc ─────────────────────────────────────────────────────────

export type AgendaKind = "seance" | "repas" | "trajet" | "travail" | "autre";

export function blockKind(b: { icon: string | null; label: string }): AgendaKind {
  switch (b.icon) {
    case "salle":
      return "seance";
    case "repas":
      return "repas";
    case "trajet":
    case "pas":
      return "trajet";
    case "travail":
    case "etude":
      return "travail";
  }
  const l = b.label;
  if (/(trajet|steps|marche digestive)/i.test(l)) return "trajet";
  if (/(repas|d[ée]jeuner|d[îi]ner|petit[- ]?d[ée]j|collation|go[ûu]ter)/i.test(l)) return "repas";
  if (/(s[ée]ance|training|muscu|entra[îi]nement)/i.test(l)) return "seance";
  return "autre";
}

// ── Trajets / pas ─────────────────────────────────────────────────────────

export type TravelMode = "marche" | "velo" | "transports" | "voiture";

export const TRAVEL_MODES: { key: TravelMode; label: string; stepsPerMin: number }[] = [
  { key: "marche", label: "À pied", stepsPerMin: 100 },
  { key: "transports", label: "Transports", stepsPerMin: 35 },
  { key: "velo", label: "Vélo", stepsPerMin: 0 },
  { key: "voiture", label: "Voiture", stepsPerMin: 0 },
];

export function isTravelMode(v: unknown): v is TravelMode {
  return v === "marche" || v === "velo" || v === "transports" || v === "voiture";
}

export function travelModeOf(b: { icon: string | null; label: string; link_ref?: string | null }): TravelMode {
  if (isTravelMode(b.link_ref)) return b.link_ref;
  if (b.icon === "pas" || /(pied|marche|steps|\bpas\b|promenade|balade)/i.test(b.label)) return "marche";
  if (/v[ée]lo/i.test(b.label)) return "velo";
  if (/(m[ée]tro|bus|train|tram|rer|transport)/i.test(b.label)) return "transports";
  return "voiture";
}

export function travelSteps(mode: TravelMode, minutes: number): number {
  const per = TRAVEL_MODES.find((m) => m.key === mode)?.stepsPerMin ?? 0;
  return Math.round((per * Math.max(0, minutes)) / 100) * 100;
}

export function formatSteps(n: number): string {
  return frNumber(n);
}

// ── Repas ─────────────────────────────────────────────────────────────────

export const MEAL_SLOT_ORDER = ["breakfast", "morning", "lunch", "afternoon", "preworkout", "intraworkout", "postworkout", "dinner"];

export const MEAL_SLOT_NAMES: Record<string, string> = {
  breakfast: "Petit-déjeuner",
  morning: "Collation matin",
  lunch: "Déjeuner",
  afternoon: "Collation après-midi",
  preworkout: "Pré-entraînement",
  intraworkout: "Intra-entraînement",
  postworkout: "Post-entraînement",
  dinner: "Dîner",
};

export function isMealSlot(v: unknown): v is string {
  return typeof v === "string" && v in MEAL_SLOT_NAMES;
}

/** Créneau de diète d'un bloc repas : son lien s'il en a un, sinon déduit du nom puis de l'heure. */
export function mealSlotOf(b: { label: string; start_time: string; link_ref?: string | null }): string {
  if (isMealSlot(b.link_ref)) return b.link_ref;
  const l = b.label;
  if (/petit[- ]?d[ée]j|breakfast/i.test(l)) return "breakfast";
  if (/\bintra\b|intra[- ]?(work|entra|training|s[ée]ance)/i.test(l)) return "intraworkout";
  if (/pr[ée][- ]?(work|entra|training|s[ée]ance)/i.test(l)) return "preworkout";
  if (/post[- ]?(work|entra|training|s[ée]ance)/i.test(l)) return "postworkout";
  if (/d[ée]jeuner|lunch|midi/i.test(l)) return "lunch";
  if (/d[îi]ner|dinner|souper|soir/i.test(l)) return "dinner";
  const t = toMin(b.start_time);
  if (/collation|go[ûu]ter|snack/i.test(l)) return t < 14 * 60 ? "morning" : "afternoon";
  let best = "lunch";
  let bestD = Infinity;
  for (const [slot, time] of Object.entries(MEAL_SLOT_TIMES)) {
    if (slot === "preworkout" || slot === "intraworkout" || slot === "postworkout") continue;
    const d = Math.abs(toMin(time) - t);
    if (d < bestD) {
      bestD = d;
      best = slot;
    }
  }
  return best;
}

/**
 * Heure par défaut d'un repas dans la journée de la personne : les heures
 * habituelles (journée 6h-22h) ramenées proportionnellement à sa propre
 * journée — quelqu'un de nuit (20h -> 8h) prend son « petit-déjeuner » vers
 * 21h30 et son « dîner » vers 6h30.
 */
export function defaultMealAbs(slot: string, w: DayWindow): number {
  const { s, e } = windowSpan(w);
  const base = toMin(MEAL_SLOT_TIMES[slot] ?? "12:30");
  const ratio = (e - s) / (DEFAULT_WINDOW.end - DEFAULT_WINDOW.start);
  return snap(s + (base - DEFAULT_WINDOW.start) * ratio);
}

// ── Trous ─────────────────────────────────────────────────────────────────

export interface Gap {
  s: number;
  e: number;
}

/** Créneaux libres de la journée (dans la fenêtre), en ignorant les trous de moins de `min` minutes. */
export function findGaps(intervals: { s: number; e: number }[], w: DayWindow, min = 5): Gap[] {
  const { s: ws, e: we } = windowSpan(w);
  const sorted = [...intervals].sort((a, b) => a.s - b.s);
  const gaps: Gap[] = [];
  let cursor = ws;
  for (const iv of sorted) {
    if (iv.e <= cursor) continue;
    if (iv.s > cursor) {
      const gs = cursor;
      const ge = Math.min(iv.s, we);
      if (ge - gs >= min) gaps.push({ s: gs, e: ge });
    }
    cursor = Math.max(cursor, iv.e);
    if (cursor >= we) break;
  }
  if (we - cursor >= min) gaps.push({ s: cursor, e: we });
  return gaps;
}

export function overlaps(a: { s: number; e: number }, b: { s: number; e: number }): boolean {
  return a.s < b.e && b.s < a.e;
}

/**
 * Premier créneau libre de même durée, à partir de l'heure voulue puis plus
 * tard dans la journée, sinon plus tôt (audit 2026-11-13 : « pas de
 * chevauchement possible, ça s'ajuste tout seul »). null si la journée est
 * pleine. Minutes depuis minuit, fin exclusive, 1440 max.
 */
export function firstFreeSlot(want: { s: number; e: number }, busy: { s: number; e: number }[], step = 5): { s: number; e: number } | null {
  const dur = want.e - want.s;
  if (dur <= 0 || dur > 1440) return null;
  const free = (s: number) => s >= 0 && s + dur <= 1440 && !busy.some((b) => overlaps({ s, e: s + dur }, b));
  if (free(want.s)) return want;
  // Candidats naturels : juste après chaque bloc occupé, puis balayage.
  const after = busy.map((b) => b.e).filter((x) => x > want.s).sort((a, b) => a - b);
  for (const s of after) if (free(s)) return { s, e: s + dur };
  for (let s = want.s; s + dur <= 1440; s += step) if (free(s)) return { s, e: s + dur };
  for (let s = want.s - step; s >= 0; s -= step) if (free(s)) return { s, e: s + dur };
  return null;
}

// ── Réglages ──────────────────────────────────

export interface AgendaPrefs {
  sessionTime: string; // "HH:MM"
  sessionMinutes: number;
  mealMinutes: number;
  /** Repas et séances prévus que la personne a retirés d'un jour (« dinner:4 », « seance|Push@2026-12-24 »). */
  hidden: string[];
}

export const DEFAULT_PREFS: AgendaPrefs = {
  sessionTime: "18:00",
  sessionMinutes: 75,
  mealMinutes: 30,
  hidden: [],
};

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
}


/** sessionMinutes : la durée qu'elle a donnée en arrivant, tant qu'elle n'a rien réglé dans l'agenda. */
export function sanitizePrefs(raw: unknown, sessionMinutes: number = DEFAULT_PREFS.sessionMinutes): AgendaPrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const time = typeof r.sessionTime === "string" && /^\d{2}:\d{2}$/.test(r.sessionTime) ? r.sessionTime : DEFAULT_PREFS.sessionTime;
  return {
    sessionTime: time,
    sessionMinutes: clampInt(r.sessionMinutes ?? sessionMinutes, 20, 240, DEFAULT_PREFS.sessionMinutes),
    mealMinutes: clampInt(r.mealMinutes, 10, 90, DEFAULT_PREFS.mealMinutes),
    hidden: Array.isArray(r.hidden) ? [...new Set(r.hidden.filter((k): k is string => typeof k === "string" && /^[^@]{1,90}(:[1-7]|@\d{4}-\d{2}-\d{2})$/.test(k)))].slice(-400) : [],
  };
}

/**
 * Un bloc posé tout seul ne prévient que pour la séance. Un repas a déjà son
 * rappel, à l'heure de l'agenda et seulement s'il n'est pas noté
 * (lib/meal-reminders.ts) ; « Travail commence maintenant » n'apprend rien.
 * La cloche d'un bloc s'allume dans sa fiche.
 */
export const SESSION_NOTIFY = true;

// ── Journées types ────────────────────────────────────────────────────────

/** Bloc d'une journée type, en minutes absolues de la colonne (peut dépasser 1440 pour une journée de nuit). */
export interface TemplateBlock {
  s: number;
  e: number;
  label: string;
  icon: string | null;
  color: string;
  tasks: string[];
  notes: string | null;
  notify: boolean;
  link_ref: string | null;
}

// ── Couleurs / icônes par type (variables de thème uniquement) ────────────

export const KIND_STYLE: Record<string, { icon: string; color: string }> = {
  seance: { icon: "salle", color: "var(--ep-accent)" },
  repas: { icon: "repas", color: "var(--ep-warn)" },
  travail: { icon: "travail", color: "var(--ep-info)" },
  trajet: { icon: "trajet", color: "var(--ep-ok)" },
  pause: { icon: "pause", color: "var(--ep-gold)" },
  libre: { icon: "libre", color: "var(--ep-violet)" },
  bilan: { icon: "bilan", color: "var(--ep-violet)" },
};

interface Iv {
  s: number;
  e: number;
}

function freeAt(start: number, dur: number, busy: Iv[], lo: number, hi: number, maxShift = 6 * 60): number | null {
  // Position libre la plus proche de `start` (avant ou après), par pas de
  // 5 min, dans [lo, hi - dur].
  const fits = (a: number) => a >= lo && a + dur <= hi && !busy.some((b) => overlaps({ s: a, e: a + dur }, b));
  for (let d = 0; d <= maxShift; d += 5) {
    if (fits(start + d)) return start + d;
    if (d > 0 && fits(start - d)) return start - d;
  }
  return null;
}

/** Début libre le plus proche de `start` pour `dur` minutes, ou null. */
export function findFreeStart(start: number, dur: number, busy: { s: number; e: number }[], lo: number, hi: number): number | null {
  return freeAt(start, dur, busy, lo, hi);
}

export function absOfClock(time: string, w: DayWindow): number {
  const t = toMin(time);
  return isOvernight(w) && t < w.end ? t + 1440 : t;
}

/** Nouvelle heure de fin quand le début bouge : la durée est gardée (bornée à minuit). */
export function shiftEnd(oldStart: string, oldEnd: string, newStart: string): string {
  const dur = toMin(oldEnd === "24:00" ? "24:00" : oldEnd) - toMin(oldStart);
  if (!(dur > 0)) return oldEnd;
  return hhmm(Math.min(1440, toMin(newStart) + dur));
}
