"use client";

// Agenda hebdomadaire, outil de productivité (refonte 2026-10-20, retour
// direct du fondateur : « je dois te demander de modifier mon agenda, ça ne
// devrait pas être le cas »). Principes :
//  - la grille suit les heures de la personne (réglages, 6h-22h par défaut,
//    journée de nuit possible) et montre ses créneaux libres : zéro trou
//    caché ;
//  - un bloc se pose en 2 taps (créneau libre -> type -> durée), se glisse
//    et s'étire à la souris ou au doigt (appui long), se copie sur d'autres
//    jours en un geste ;
//  - les journées types et « Construire ma semaine » remplissent plusieurs
//    jours d'un coup, avec aperçu, sans rien détruire sans confirmation ;
//  - on regarde : un tap sur un bloc dit quoi faire (aliments, exercices,
//    tâches) et un glisser vaut pour ce jour ;
//  - on modifie (crayon) : un tap ouvre le réglage du bloc, un glisser vaut
//    chaque semaine. Dans les 2 cas, une barre en bas permet de changer
//    jusqu'où ça vaut : ce jour, chaque semaine, tous les jours ;
//  - tout s'enregistre sans attendre (components/agenda/useAgendaOps.ts) ;
//  - jour, semaine, mois, année : la semaine d'abord, l'année pour sauter
//    à une date ;
//  - trajets / pas : une fine ligne avec une pastille, pas un gros bloc ;
//  - un bloc séance ouvre la séance du programme, un bloc repas ouvre le
//    repas de la diète (lien résolu à l'affichage, jamais figé).
// Le calcul pur vit dans lib/agenda-engine.ts, les panneaux dans
// components/agenda/.

import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlarmClock, Columns3, ChevronDown, ChevronLeft, ChevronRight, Clock, Footprints, Layers, ListChecks, Pencil, Plus, Wand2,
  Car, Bike, TramFront, CircleCheck,
} from "lucide-react";
import type { ScheduleBlock } from "@/utils/agenda";
import { AGENDA_ICON_MAP } from "@/lib/agenda-presets";
import { withAlpha } from "@/lib/theme-color";
import {
  ALL_DAYS,
  DAY_LABELS,
  DEFAULT_PREFS,
  DEFAULT_WINDOW,
  KIND_STYLE,
  MEAL_SLOT_NAMES,
  absOfClock,
  blockKind,
  clockLabel,
  defaultMealAbs,
  durationLabel,
  findFreeStart,
  findGaps,
  formatSteps,
  isOvernight,
  mealSlotOf,
  firstFreeSlot,
  hhmm,
  placeAll,
  placeBlock,
  prevDay,
  toCalendar,
  toMin,
  travelModeOf,
  travelSteps,
  windowSpan,
  type AgendaPrefs,
  type DayTemplate,
  type DayWindow,
  type Placed,
  type TemplateBlock,
} from "@/lib/agenda-engine";
import {
  ZOOM_DEFAULT,
  clampRow,
  labelStep,
  layoutLabels,
  lineStep,
  readStoredRow,
  scrollParentOf,
  storeRow,
  tickLabel,
  type LabelRequest,
  type ZoomView,
} from "@/lib/agenda-zoom";
import { EMPTY_CONTEXT, dietSlotsForDay, sessionForDay, type AgendaContext } from "@/lib/agenda-links";
import QuickAddSheet, { type RecentBlock } from "@/components/agenda/QuickAddSheet";
import BlockSheet from "@/components/agenda/BlockSheet";
import AgendaPushBanner from "@/components/agenda/AgendaPushBanner";
import BlockFormSheet from "@/components/agenda/BlockFormSheet";
import WeekBuilderSheet from "@/components/agenda/WeekBuilderSheet";
import AgendaSettingsSheet from "@/components/agenda/AgendaSettingsSheet";
import DayTemplatesSheet from "@/components/agenda/DayTemplatesSheet";
import BlockMenu from "@/components/agenda/BlockMenu";
import ScopeBar, { type Reach } from "@/components/agenda/ScopeBar";
import { MonthView, YearView } from "@/components/agenda/CalendarViews";
import { useAgendaOps } from "@/components/agenda/useAgendaOps";
import SelectionBar, { type SelectionMode } from "@/components/agenda/SelectionBar";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { AUTO, clampSpan, dataOf, daysOf, emptyOps, hideKey, planCopy, planDelete, planDeleteAll, planEdit, planTimes, type AgendaOps, type PlannedKey, type Repeat, type Scope } from "@/lib/agenda-bulk";
import type { AgendaActions, AgendaSettingsProp, BlockFormData, ColumnBlockInput, PlaceResult } from "@/components/agenda/types";

export type { BlockFormData } from "@/components/agenda/types";

const TRAVEL_ICON = { marche: Footprints, transports: TramFront, velo: Bike, voiture: Car } as const;

// ── Semaine courante ─────────────────────────────────────────────────────

function isoWeekday(d: Date): number {
  const w = d.getDay();
  return w === 0 ? 7 : w;
}

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function currentWeekBounds(now: Date): { start: string; end: string } {
  const monday = new Date(now);
  monday.setDate(monday.getDate() - (isoWeekday(now) - 1));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { start: toDateStr(monday), end: toDateStr(sunday) };
}

function dateOfDow(weekStart: string, dow: number): string {
  const d = new Date(`${weekStart}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dow - 1);
  return d.toISOString().slice(0, 10);
}

/** Au-delà de ce déplacement du doigt (px), c'est un défilement, pas un tap. */
const TAP_SLOP = 8;
/** « Séance : Push » : l'icône et la couleur disent déjà que c'est une séance. */
const nameOf = (b: ScheduleBlock) => b.label.replace(/^Séance : /, "");
type ViewMode = "day" | "week" | "month" | "year";
type Target = Placed<ScheduleBlock>;
const VIEWS: [ViewMode, string][] = [["day", "Jour"], ["week", "Semaine"], ["month", "Mois"], ["year", "Année"]];

// Un bloc ponctuel (specific_date) ne s'affiche que la semaine où il tombe ;
// un bloc récurrent remplacé ce jour-là par une copie décalée est masqué.
function isRelevantThisWeek(block: ScheduleBlock, weekBounds: { start: string; end: string } | null): boolean {
  if (!block.specific_date) return !weekBounds || !(block.skipped_dates ?? []).includes(dateOfDow(weekBounds.start, block.day_of_week));
  if (!weekBounds) return true;
  return block.specific_date >= weekBounds.start && block.specific_date <= weekBounds.end;
}

const isReveilLabel = (label: string) => /r[ée]veil/i.test(label);

// Un bloc ouvre la bonne page (2026-09-30) quand il n'a pas de contenu lié.
function destinationFor(block: ScheduleBlock, space: "coach" | "client"): { label: string; href: string } | null {
  const me = space === "coach" ? "/dashboard/coach/moi" : "/dashboard/client";
  const text = `${block.label} ${block.notes ?? ""}`;
  if (space === "coach" && /(contenu|tourn|script|montage|reel|vid[ée]o|post|story|youtube|tiktok|insta)/i.test(text)) return { label: "Voir mes scripts à tourner", href: "/dashboard/coach/studio" };
  if (/live/i.test(text)) return { label: "Ouvrir les lives", href: space === "coach" ? "/dashboard/coach/live" : "/dashboard/client/live" };
  if (space === "coach" && /(appel|call|closing|vente|découverte|decouverte)/i.test(text)) return { label: "Ouvrir mes appels de vente", href: "/dashboard/coach/admin/ventes" };
  if (block.icon === "sommeil") return { label: "Ouvrir mon sommeil", href: `${me}/tracking` };
  if (block.icon === "etude") return { label: "Ouvrir mes formations", href: `${me}/formations` };
  if (block.icon === "bilan" || /bilan/i.test(block.label)) return { label: "Faire mon bilan", href: `${me}/bilan` };
  return null;
}

/** Une couleur par sujet, la même que partout dans l'appli. Un bloc libre garde
 *  la sienne, sauf l'ancien rouge posé d'office. */
function shownColor(b: ScheduleBlock): string {
  const kind = blockKind(b);
  if (kind === "seance") return "var(--hue-seance)";
  if (kind === "repas") return "var(--hue-kcal)";
  if (kind === "trajet") return "var(--hue-pas)";
  if (b.icon === "sommeil" || b.icon === "bilan" || /bilan/i.test(b.label)) return "var(--hue-sommeil)";
  if (kind === "travail") return "var(--ep-info)";
  return /^(#e01e1e|#ef4444|#dc2626|#f87171|var\(--ep-(accent|bad))/i.test(b.color) ? "var(--hue-lip)" : b.color;
}

function assignLanes<T extends { s: number; e: number }>(items: T[]): Map<T, { lane: number; lanes: number }> {
  const res = new Map<T, { lane: number; lanes: number }>();
  const sorted = [...items].sort((a, b) => a.s - b.s || b.e - a.e);
  let cluster: T[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -Infinity;
  const flush = () => {
    for (const it of cluster) res.set(it, { lane: res.get(it)!.lane, lanes: laneEnds.length });
    cluster = [];
    laneEnds = [];
  };
  for (const it of sorted) {
    if (it.s >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= it.s);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(it.e);
    } else laneEnds[lane] = it.e;
    res.set(it, { lane, lanes: 0 });
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.e);
  }
  flush();
  return res;
}

interface DragState {
  id: string;
  p: Placed<ScheduleBlock>;
  mode: "move" | "resize";
  startX: number;
  startY: number;
  origS: number;
  origE: number;
  row: number;
  pointerType: string;
  active: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  /** Dernière position proposée pendant le glisser. */
  last: { s: number; e: number; col: number } | null;
}

const NO_HIDDEN: string[] = [];
const sessionKey = (label: string) => `seance|${label.replace(/@/g, " ").slice(0, 60)}`;

export default function WeeklyAgenda({
  blocks: initialBlocks,
  editable,
  today,
  initialCompletedTaskKeys,
  space = "client",
  settings,
  context,
  ...actions
}: AgendaActions & {
  blocks: ScheduleBlock[];
  editable: boolean;
  /** Espace de la personne (liens des blocs vers la bonne page). */
  space?: "coach" | "client";
  /** Date du jour (YYYY-MM-DD, heure de Paris) — clé des tâches cochées. */
  today?: string;
  /** Clés "{block_id}:{task_index}" déjà cochées aujourd'hui. */
  initialCompletedTaskKeys?: string[];
  /** Réglages d'agenda (heures, préférences, journées types). */
  settings?: AgendaSettingsProp;
  /** Programme et diète actifs, pour les blocs liés et « Construire ma semaine ». */
  context?: AgendaContext;
}) {
  const t = useT();
  const locale = useLocale() === "en" ? "en-GB" : "fr-FR";
  const router = useRouter();
  const ctx = context ?? EMPTY_CONTEXT;
  const [win, setWin] = useState<DayWindow>(settings?.window ?? DEFAULT_WINDOW);
  const [prefs, setPrefs] = useState<AgendaPrefs>(settings?.prefs ?? DEFAULT_PREFS);
  const [templates, setTemplates] = useState<DayTemplate[]>(settings?.templates ?? []);
  const ready = settings?.ready ?? false;

  const [completedKeys, setCompletedKeys] = useState<Set<string>>(new Set(initialCompletedTaskKeys ?? []));
  useEffect(() => {
    // Même raison que pour les blocs : nouvelles clés après rafraîchissement.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCompletedKeys(new Set(initialCompletedTaskKeys ?? []));
  }, [initialCompletedTaskKeys]);

  const [viewMode, setViewMode] = useState<ViewMode>("day");
  // Mode « Modifier » : un tap règle le bloc, un changement vaut chaque semaine.
  const [editing, setEditing] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [selectedCol, setSelectedCol] = useState(1);

  const [quickAdd, setQuickAdd] = useState<{ col: number; start: number; gapEnd: number | null; once: boolean} | null>(null);
  const [sheetId, setSheetId] = useState<string | null>(null);
  /** `p` : le bloc qu'on règle ; null pour un nouveau. */
  const [form, setForm] = useState<{ initial: BlockFormData; p: Target | null; date: string | null } | null>(null);
  const [menuFor, setMenuFor] = useState<Target | null>(null);
  /** Dernier déplacement ou réglage d'un bloc qui revient : jusqu'où il vaut. */
  const [reach, setReach] = useState<{ p: Target; data: BlockFormData; reach: Reach; undo: AgendaOps } | null>(null);
  /** Mois affiché dans les vues mois et année. */
  const [cal, setCal] = useState<{ y: number; m: number }>({ y: 2026, m: 1 });
  const [builder, setBuilder] = useState<{ scopeCol: number | null } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [templatesFor, setTemplatesFor] = useState<number | null>(null);
  const showToast = useToast();
  // Sélection de plusieurs blocs (24/12) : appui long, clic droit, ou « Copier » dans une fiche.
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [selMode, setSelMode] = useState<SelectionMode>(null);
  const [scopeChoice, setScopeChoice] = useState<Scope | null>(null);
  // Semaine affichée : 0 = celle d'aujourd'hui.
  const [week, setWeek] = useState(0);
  const [wide, setWide] = useState(false);

  const dragRef = useRef<DragState | null>(null);
  const [dragPreview, setDragPreview] = useState<{ p: Target; mode: "move" | "resize"; s: number; e: number; col: number } | null>(null);
  const failed = useCallback((message: string) => showToast(t(message), { error: true }), [showToast, t]);
  const saved = useCallback((ids: Map<string, string>) => {
    // Le bloc a reçu son vrai identifiant : ce qui le désignait suit, même en plein glisser.
    const real = (p: Target): Target => (ids.has(p.block.id) ? { ...p, block: { ...p.block, id: ids.get(p.block.id)! } } : p);
    setSelected((prev) => ([...prev].some((id) => ids.has(id)) ? new Set([...prev].map((id) => ids.get(id) ?? id)) : prev));
    setSheetId((id) => (id ? ids.get(id) ?? id : id));
    if (dragRef.current) dragRef.current = { ...dragRef.current, p: real(dragRef.current.p), id: ids.get(dragRef.current.id) ?? dragRef.current.id };
    setDragPreview((d) => (d ? { ...d, p: real(d.p) } : d));
  }, []);
  const { blocks, hidden, commit, replace, current } = useAgendaOps({
    initial: initialBlocks, initialHidden: settings?.prefs.hidden ?? NO_HIDDEN, readAt: settings?.readAt ?? 0, apply: actions.applyAgendaOps, onError: failed, onSaved: saved,
  });

  // Vue par défaut (semaine sur grand écran) et heure courante : uniquement
  // côté navigateur, après montage.
  // Une seule fois au montage : après une sauvegarde, router.refresh() renvoie
  // de nouveaux réglages, et relancer cet effet ramenait la vue au jour
  // d'aujourd'hui (retour d'Emmanuel du 19/11).
  const initialWindow = useRef(settings?.window ?? DEFAULT_WINDOW);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setViewMode(mq.matches ? "week" : "day");
    setWide(window.matchMedia("(min-width: 1024px)").matches);
    const n = new Date();
    setNow(n);
    const w = initialWindow.current;
    const nowMin = n.getHours() * 60 + n.getMinutes();
    setSelectedCol(isOvernight(w) && nowMin < w.end ? prevDay(isoWeekday(n)) : isoWeekday(n));
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);

  // ── Données dérivées ──────────────────────────────────────────────────
  const shownNow = useMemo(() => {
    if (!now || week === 0) return now;
    const d = new Date(now);
    d.setDate(d.getDate() + week * 7);
    return d;
  }, [now, week]);
  const weekBounds = shownNow ? currentWeekBounds(shownNow) : null;
  const relevant = useMemo(() => blocks.filter((b) => isRelevantThisWeek(b, weekBounds)), [blocks, weekBounds?.start]); // eslint-disable-line react-hooks/exhaustive-deps
  const gridBlocks = useMemo(() => relevant.filter((b) => !isReveilLabel(b.label)), [relevant]);
  const placed = useMemo(() => placeAll(gridBlocks, win), [gridBlocks, win]);
  const colPlaced = (col: number) => placed.filter((p) => p.col === col).sort((a, b) => a.s - b.s);
  const recurringPlaced = useMemo(() => placeAll(blocks.filter((b) => !b.specific_date && !isReveilLabel(b.label)), win), [blocks, win]);
  const alarmCols = useMemo(() => [...new Set(placeAll(blocks.filter((b) => isReveilLabel(b.label) && !b.specific_date), win).map((p) => p.col))], [blocks, win]);

  const todayDow = now && week === 0 ? isoWeekday(now) : null;
  const nowMin = now ? now.getHours() * 60 + now.getMinutes() : null;
  const nowCol = todayDow !== null && nowMin !== null ? (isOvernight(win) && nowMin < win.end ? prevDay(todayDow) : todayDow) : null;
  const nowAbs = nowCol !== null && nowMin !== null ? (nowCol !== todayDow ? nowMin + 1440 : nowMin) : null;
  const { s: ws, e: we } = windowSpan(win);

  const currentPlaced = nowCol !== null && nowAbs !== null ? placed.find((p) => p.col === nowCol && p.s <= nowAbs && p.e > nowAbs && blockKind(p.block) !== "trajet") ?? null : null;

  const reveilFor = (col: number) => {
    const r = relevant.filter((b) => isReveilLabel(b.label)).map((b) => placeBlock(b, win)).find((p) => p.col === col);
    return r ?? null;
  };

  // ── Ce que le programme et la diète prévoient ─────────────────────────
  const hiddenSet = useMemo(() => new Set(hidden), [hidden]);
  const plannedKey: PlannedKey = (b, col) => {
    const kind = blockKind(b);
    if (kind === "repas") {
      const slot = mealSlotOf(b);
      return dietSlotsForDay(ctx, col).includes(slot) ? slot : null;
    }
    const session = kind === "seance" ? sessionForDay(ctx, col) : null;
    return session ? sessionKey(session.label) : null;
  };
  /** Retiré ou déplacé par la personne ce jour-là : on ne le remet pas. */
  const isHidden = (key: string, col: number) => {
    const date = onceDateFor(col, col);
    if (hiddenSet.has(hideKey(key, col)) || (date && hiddenSet.has(hideKey(key, date)))) return true;
    return !!date && blocks.some((b) => !b.specific_date && b.day_of_week === col && (b.skipped_dates ?? []).includes(date) && plannedKey(b, col) === key);
  };
  const pickDay = (col: number) => { setSelected(new Set(shownIn(col).map((p) => p.block.id))); setSelMode(null); };

  const recents: RecentBlock[] = useMemo(() => {
    const map = new Map<string, { b: ScheduleBlock; count: number; durations: Map<number, number> }>();
    for (const b of blocks) {
      if (isReveilLabel(b.label)) continue;
      const key = `${b.label}|${b.icon}`;
      const d = Math.max(5, toMin(b.end_time) - toMin(b.start_time));
      const cur = map.get(key) ?? { b, count: 0, durations: new Map() };
      cur.count++;
      cur.durations.set(d, (cur.durations.get(d) ?? 0) + 1);
      map.set(key, cur);
    }
    return [...map.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
      .map(({ b, durations }) => ({
        label: b.label,
        icon: b.icon,
        color: b.color,
        minutes: [...durations.entries()].sort((a, c) => c[1] - a[1])[0][0],
        link_ref: b.link_ref ?? null,
        tasks: b.tasks ?? [],
        notify: b.notify,
      }));
  }, [blocks]);

  // ── Actions ───────────────────────────────────────────────────────────
  function notify(text: string, undo?: () => void, tone: "ok" | "bad" = "ok") {
    showToast(t(text), { onAction: undo, error: tone === "bad" });
  }

  const scope: Scope = scopeChoice ?? (editing ? "toujours" : "jour");
  const endSelection = () => { setSelected(new Set()); setSelMode(null); setScopeChoice(null); };

  /** Tout ce qui copie ou supprime passe ici : fait tout de suite, avec « Annuler ». */
  function runOps(ops: AgendaOps, message: string, keep = false) {
    setReach(null);
    const done = commit(ops);
    if (!done) return;
    if (keep) setSelected(new Set([...ops.times.map((x) => x.id), ...done.added]));
    notify(message, () => { endSelection(); commit(done.undo); });
  }

  async function toggleTaskKey(key: string) {
    if (!actions.saveTaskCompletion || !today) return;
    const prev = completedKeys;
    const next = new Set(prev);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setCompletedKeys(next);
    const res = await actions.saveTaskCompletion(today, [...next]).catch(() => ({ error: "Connexion perdue." }));
    if (res.error) setCompletedKeys(prev);
  }

  /** Date réelle (cette semaine) d'un morceau de bloc posé dans la colonne `col`. */
  function onceDateFor(col: number, day: number): string | null {
    if (!weekBounds) return null;
    const base = dateOfDow(weekBounds.start, col);
    if (day === col) return base;
    // Morceau d'après minuit d'une journée de nuit : le lendemain.
    const d = new Date(`${base}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }

  /** Pose un bloc exprimé dans une colonne (coupé en deux s'il passe minuit). */
  function createInColumn(col: number, tb: TemplateBlock, opts: { once?: boolean } = {}) {
    const add: BlockFormData[] = toCalendar(col, tb.s, tb.e).map((piece) => {
      const date = opts.once ? onceDateFor(col, piece.day_of_week) : null;
      return { ...piece, start_time: piece.start_time.slice(0, 5), end_time: piece.end_time.slice(0, 5), label: tb.label, color: tb.color, icon: tb.icon, notes: tb.notes, tasks: tb.tasks, notify: tb.notify, link_ref: tb.link_ref, ...(date ? { specific_date: date } : {}) };
    });
    runOps({ ...emptyOps(), add }, `${tb.label.replace(/^Séance : /, "")}, ${clockLabel(tb.s)}`);
  }

  /** Fin d'un glisser : le bloc tenu, et toute la sélection s'il en fait partie. */
  function commitMoves(moves: { p: Target; s: number; e: number; col: number }[], keep = false) {
    const [m] = moves;
    const ops = planTimes(moves, scope, onceDateFor, plannedKey);
    if (moves.length === 1 && !keep && !m.p.block.specific_date) {
      const span = clampSpan(m.s, m.e);
      const piece = toCalendar(m.col, span.s, span.e)[0];
      const done = piece && commit(ops);
      if (!done) return;
      const date = onceDateFor(m.col, piece.day_of_week);
      const data = { ...dataOf(m.p.block), day_of_week: piece.day_of_week, start_time: piece.start_time.slice(0, 5), end_time: piece.end_time.slice(0, 5), ...(date ? { specific_date: date } : {}) };
      setReach({ p: m.p, data, reach: scope === "jour" ? "jour" : "semaine", undo: done.undo });
      return;
    }
    runOps(ops, moves.length > 1 ? t("{n} blocs déplacés", { n: moves.length }) : `${nameOf(m.p.block)}, ${clockLabel(m.s)} à ${clockLabel(m.e)}`, keep);
  }

  /** Règle un bloc jusqu'où on le demande, et laisse changer d'avis dans la barre du bas. */
  function applyReach(p: Target, data: BlockFormData, to: Reach) {
    const repeat: Repeat = to === "jour" ? { kind: "jour" } : { kind: "jours", days: to === "tous" ? ALL_DAYS : [data.day_of_week] };
    const done = commit(planEdit(current(), p, data, repeat, onceDateFor, plannedKey));
    if (done) setReach({ p, data, reach: to, undo: done.undo });
  }
  useEffect(() => {
    if (!reach) return;
    const id = setTimeout(() => setReach(null), 9000);
    return () => clearTimeout(id);
  }, [reach]);

  /** « Enregistrer » dans la fiche de réglage. */
  function saveForm(data: BlockFormData, repeat: Repeat | null): string | null {
    const target = form?.p ?? null;
    setForm(null);
    if (!target) {
      const { specific_date, ...rest } = data;
      const add: BlockFormData[] = repeat?.kind === "jours" ? repeat.days.map((d) => ({ ...rest, day_of_week: d })) : [{ ...rest, ...(specific_date ? { specific_date } : {}) }];
      runOps({ ...emptyOps(), add }, `${data.label}, ${data.start_time}`);
      return null;
    }
    const b = target.block;
    if (b.specific_date) {
      runOps(planEdit(current(), target, data, { kind: "jour" }, onceDateFor, plannedKey), t("Enregistré"));
      return null;
    }
    const col = target.col + (data.day_of_week - b.day_of_week);
    const date = onceDateFor(Math.min(7, Math.max(1, col)), data.day_of_week);
    // L'heure d'un repas de la diète vaut d'abord pour tous les jours.
    applyReach(target, { ...data, ...(date ? { specific_date: date } : {}) }, b.id.startsWith(AUTO) && blockKind(b) === "repas" ? "tous" : "semaine");
    return null;
  }

  async function placeItems(items: ColumnBlockInput[], mode: "completer" | "remplacer"): Promise<string | null> {
    if (!actions.placeColumnBlocks) return "Indisponible.";
    const res: PlaceResult = await actions.placeColumnBlocks(items, mode).catch(() => ({ error: "Connexion perdue, réessaie." }));
    if (res.error) return res.error;
    const removed = new Set(res.removedIds ?? []);
    replace((prev) => [...prev.filter((b) => !removed.has(b.id)), ...(res.blocks ?? [])]);
    router.refresh();
    return null;
  }

  /** « À caler » : séance / repas prévus par le programme ou la diète mais absents de la journée. */
  function missingFor(col: number, taken?: { s: number; e: number }[]): { key: string; label: string; make: () => TemplateBlock | null }[] {
    const list = colPlaced(col);
    const out: { key: string; label: string; make: () => TemplateBlock | null }[] = [];
    const busy = taken ?? list.map((p) => ({ s: p.s, e: p.e }));
    const session = sessionForDay(ctx, col);
    if (session && !list.some((p) => blockKind(p.block) === "seance")) {
      out.push({
        key: "seance",
        label: `${t("Séance")} ${session.label}`,
        make: () => {
          const a = findFreeStart(absOfClock(prefs.sessionTime, win), prefs.sessionMinutes, busy, ws, we);
          return a === null ? null : { s: a, e: a + prefs.sessionMinutes, label: `Séance : ${session.label}`, icon: "salle", color: KIND_STYLE.seance.color, tasks: [], notes: null, notify: prefs.notify, link_ref: session.label };
        },
      });
    }
    const present = new Set(list.filter((p) => blockKind(p.block) === "repas").map((p) => mealSlotOf(p.block)));
    for (const slot of dietSlotsForDay(ctx, col)) {
      if (present.has(slot)) continue;
      out.push({
        key: slot,
        label: t(MEAL_SLOT_NAMES[slot] ?? "Repas"),
        make: () => {
          const a = findFreeStart(defaultMealAbs(slot, win), prefs.mealMinutes, busy, ws, we);
          return a === null ? null : { s: a, e: a + prefs.mealMinutes, label: MEAL_SLOT_NAMES[slot] ?? "Repas", icon: "repas", color: KIND_STYLE.repas.color, tasks: [], notes: null, notify: prefs.notify, link_ref: slot };
        },
      });
    }
    return out;
  }

  /** Ce que le programme et la diète prévoient ce jour-là et qui n'est pas encore posé. */
  function autoFor(col: number): Target[] {
    const taken = colPlaced(col).map((p) => ({ s: p.s, e: p.e }));
    const out: Target[] = [];
    for (const m of missingFor(col, taken)) {
      if (isHidden(m.key === "seance" ? sessionKey(sessionForDay(ctx, col)?.label ?? "") : m.key, col)) continue;
      const tb = m.make();
      if (!tb) continue;
      taken.push({ s: tb.s, e: tb.e });
      const piece = toCalendar(col, tb.s, tb.e)[0];
      const block = { id: `${AUTO}${m.key}:${col}`, owner_id: "", created_at: "", last_notified_at: null, ...piece, label: tb.label, color: tb.color, icon: tb.icon, notes: null, tasks: [], notify: tb.notify, link_ref: tb.link_ref, specific_date: null } as unknown as ScheduleBlock;
      out.push({ ...placeBlock(block, win), col, s: tb.s, e: tb.e });
    }
    return out;
  }
  const autos = ALL_DAYS.flatMap(autoFor);
  const shown = [...placed, ...autos];
  const shownById = new Map(shown.map((p) => [p.block.id, p]));
  const shownIn = (col: number) => shown.filter((p) => p.col === col).sort((a, b) => a.s - b.s);

  function openForm(p: Target) {
    setSheetId(null);
    setForm({ p, initial: dataOf(p.block), date: onceDateFor(p.col, p.block.day_of_week) });
  }

  /** En regardant : quoi faire. En modifiant : régler le bloc. */
  function openBlock(p: Target) {
    const { id } = p.block;
    if (selected.size) {
      const next = new Set(selected);
      if (!next.delete(id)) next.add(id);
      if (next.size) setSelected(next);
      else endSelection();
      return;
    }
    setReach(null);
    if (editing && canDrag) openForm(p);
    else setSheetId(id);
  }

  /** La page derrière un bloc : la séance, le repas, ou là où ça se passe. */
  function pageOf(p: Target): { label: string; href: string } | null {
    const me = space === "coach" ? "/dashboard/coach/moi" : "/dashboard/client";
    const kind = blockKind(p.block);
    if (kind === "seance") return { label: "Voir mon programme", href: `${me}/${space === "coach" ? "programme" : "program"}` };
    if (kind === "repas") return { label: "Ouvrir ce repas", href: `${me}/nutrition?repas=${mealSlotOf(p.block)}` };
    return destinationFor(p.block, space);
  }

  // ── Glisser / étirer ──────────────────────────────────────────────────
  const suppressClickRef = useRef(false);
  const cancelDragRef = useRef<(() => void) | null>(null);

  // ── Zoom vertical (pincement, Ctrl/⌘ + molette, boutons) ───────────────
  // Hauteur d'une heure en px, retenue par appareil pour chaque vue.
  const [rows, setRows] = useState<Record<ZoomView, number>>(ZOOM_DEFAULT);
  useEffect(() => {
    // localStorage n'existe qu'au navigateur : lu après montage pour ne pas casser l'hydratation.
    const d = readStoredRow("day");
    const w = readStoredRow("week");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (d !== null || w !== null) setRows({ day: d ?? ZOOM_DEFAULT.day, week: w ?? ZOOM_DEFAULT.week });
  }, []);
  const [zoomSeq, setZoomSeq] = useState(0);
  /** Zone qui reçoit le pincement et la molette. */
  const zoneRef = useRef<HTMLDivElement | null>(null);
  /** Colonne des heures : son haut correspond au début de la grille. */
  const originRef = useRef<HTMLDivElement | null>(null);
  /** Instant (minutes) à garder sous les doigts ou la souris pendant le zoom. */
  const anchorRef = useRef<{ abs: number; clientY: number } | null>(null);
  const liveRef = useRef<{ view: ZoomView; row: number; from: number }>({ view: "day", row: ZOOM_DEFAULT.day, from: 0 });
  const pinchRef = useRef<{ d0: number; r0: number; abs: number } | null>(null);
  const pinchUntilRef = useRef(0);

  const absAt = useCallback((clientY: number): number => {
    const live = liveRef.current;
    const o = originRef.current;
    if (!o) return live.from;
    return live.from + ((clientY - o.getBoundingClientRect().top) / live.row) * 60;
  }, []);

  const zoomTo = useCallback((next: number, clientY: number, abs?: number) => {
    const live = liveRef.current;
    const r = Math.round(clampRow(live.view, next) * 10) / 10;
    anchorRef.current = { abs: abs ?? anchorRef.current?.abs ?? absAt(clientY), clientY };
    liveRef.current = { ...live, row: r };
    setRows((prev) => (prev[live.view] === r ? prev : { ...prev, [live.view]: r }));
    setZoomSeq((n) => n + 1);
    storeRow(live.view, r);
  }, [absAt]);

  const canDrag = editable && !!actions.applyAgendaOps;
  const isPicked = (id: string) => selected.has(id);

  /** Où un bloc s'affiche pendant un glisser : la sélection entière suit celui qu'on tient. */
  function previewOf(p: Placed<ScheduleBlock>): { s: number; e: number; col: number } | null {
    const d = dragPreview;
    if (!d) return null;
    if (d.p.block.id === p.block.id) return d;
    if (d.mode !== "move" || !isPicked(d.p.block.id) || !isPicked(p.block.id)) return null;
    return { s: p.s + d.s - d.p.s, e: p.e + d.s - d.p.s, col: Math.min(7, Math.max(1, p.col + d.col - d.p.col)) };
  }

  /**
   * Souris : on attrape et on glisse, d'un jour à l'autre aussi. Doigt : appui
   * long, puis on glisse ; relâcher sans bouger sélectionne le bloc.
   */
  function startDrag(e: React.PointerEvent, p: Placed<ScheduleBlock>, mode: "move" | "resize", row: number) {
    if (!canDrag) return;
    if (e.button !== undefined && e.button !== 0) return;
    // Deuxième doigt posé : c'est un pincement (zoom), pas un glisser.
    if (pinchRef.current || dragRef.current) return;
    const grabbed = mode === "resize";
    if (grabbed) e.stopPropagation();
    const at = (s: number, en: number, col = p.col) => ({ p, mode, s, e: en, col });
    const st: DragState = { id: p.block.id, p, mode, startX: e.clientX, startY: e.clientY, origS: p.s, origE: p.e, row, pointerType: e.pointerType, active: grabbed, timer: null, last: null };
    if (!grabbed && e.pointerType !== "mouse") {
      st.timer = setTimeout(() => {
        st.active = true;
        navigator.vibrate?.(12);
        setDragPreview(at(st.origS, st.origE));
      }, 380);
    }
    dragRef.current = st;
    if (st.active) setDragPreview(at(st.origS, st.origE));

    const onMove = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dy = ev.clientY - d.startY;
      const far = Math.max(Math.abs(dy), Math.abs(ev.clientX - d.startX));
      if (!d.active) {
        if (d.pointerType === "mouse" && far > 4) {
          d.active = true;
        } else {
          if (far > 8) cleanup(); // c'est un défilement
          return;
        }
      }
      // Un quart d'heure à la fois ; 5 min quand la grille est zoomée.
      const step = d.row > 90 ? 5 : 15;
      const delta = Math.round(((dy / d.row) * 60) / step) * step;
      let s = d.origS;
      let en = d.origE;
      let col = p.col;
      if (d.mode === "move") {
        s = Math.max(0, d.origS + delta);
        en = s + (d.origE - d.origS);
        if (d.pointerType === "mouse") {
          const over = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x instanceof HTMLElement && x.dataset.col) as HTMLElement | undefined;
          col = over ? Number(over.dataset.col) : d.last?.col ?? col;
        }
      } else en = Math.max(d.origS + 5, d.origE + delta);
      d.last = { s, e: en, col };
      setDragPreview(at(s, en, col));
    };
    const onTouchMove = (ev: TouchEvent) => {
      if (dragRef.current?.active) ev.preventDefault();
    };
    const onUp = () => {
      const d = dragRef.current;
      if (d?.active) {
        setDragPreview(null);
        const last = d.last;
        const moved = !!last && (last.s !== d.origS || last.e !== d.origE || last.col !== p.col);
        // Un simple tap sur la poignée du bas ouvre le bloc, comme partout ailleurs dessus.
        suppressClickRef.current = moved || d.mode === "move";
        if (moved) {
          const group = d.mode === "move" && isPicked(d.id) ? shown.filter((x) => isPicked(x.block.id)) : [d.p];
          commitMoves(group.map((x) => (d.mode === "resize" ? { p: x, s: last.s, e: last.e, col: x.col } : { p: x, s: x.s + last.s - d.origS, e: x.e + last.s - d.origS, col: Math.min(7, Math.max(1, x.col + last.col - p.col)) })));
          if (d.mode === "move") endSelection();
        } else if (d.mode === "move" && d.pointerType !== "mouse") {
          setSelected((prev) => new Set(prev).add(d.id));
        }
      }
      cleanup();
    };
    function cleanup() {
      const d = dragRef.current;
      if (d?.timer) clearTimeout(d.timer);
      dragRef.current = null;
      cancelDragRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      document.removeEventListener("touchmove", onTouchMove);
      if (!d?.active) setDragPreview(null);
    }
    const onCancel = () => {
      setDragPreview(null);
      cleanup();
    };
    cancelDragRef.current = onCancel;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    document.addEventListener("touchmove", onTouchMove, { passive: false });
  }

  // ── Rendu d'une colonne ───────────────────────────────────────────────
  function rangeOf(list: { s: number; e: number }[]): { from: number; to: number } {
    let from = ws;
    let to = we;
    for (const p of list) {
      from = Math.min(from, p.s);
      to = Math.max(to, p.e);
    }
    return { from: Math.floor(from / 60) * 60, to: Math.ceil(to / 60) * 60 };
  }

  /**
   * Créneau libre tapé : en lecture, c'est le plus souvent un rdv ou un
   * imprévu (ce jour seulement par défaut) ; en mode « Modifier », on
   * construit la semaine type. Le choix reste visible dans le panneau.
   */
  /** Bouton Ajouter : jour affiché, prochaine heure ronde si c'est aujourd'hui. */
  function openQuickNow() {
    if (!editable || !actions.addScheduleBlock) return;
    const col = viewMode === "day" ? sel : nowCol ?? sel;
    const base = col === nowCol && nowAbs !== null ? Math.ceil((nowAbs + 1) / 15) * 15 : Math.max(ws, 9 * 60);
    const gaps = findGaps(shownIn(col), win, 5);
    const gap = gaps.find((g) => base >= g.s && base < g.e) ?? null;
    setQuickAdd({ col, start: base, gapEnd: gap?.e ?? null, once: !!weekBounds && !editing });
  }

  function openAddAt(col: number, abs: number) {
    if (!editable || !actions.addScheduleBlock) return;
    const once = !editing && !!weekBounds;
    const gaps = findGaps(shownIn(col), win, 5);
    const gap = gaps.find((g) => abs >= g.s && abs < g.e) ?? null;
    if (gap && gap.e - gap.s <= 180) return setQuickAdd({ col, start: gap.s, gapEnd: gap.e, once });
    const start = Math.max(gap?.s ?? 0, Math.floor(abs / 15) * 15);
    setQuickAdd({ col, start, gapEnd: gap?.e ?? null, once });
  }

  // Tap ou défilement : position du doigt à l'appui, comparée au relâché.
  const downRef = useRef<{ x: number; y: number } | null>(null);
  const onZonePointerDown = (e: React.PointerEvent) => {
    downRef.current = { x: e.clientX, y: e.clientY };
    suppressClickRef.current = false; // un glisser au doigt ne finit pas toujours par un clic
  };
  /** Vrai pour un vrai tap (doigt quasi immobile), faux après un défilement. */
  function isTap(e: React.MouseEvent): boolean {
    if (e.detail === 0) return true; // clavier
    const d = downRef.current;
    if (!d) return true;
    return Math.hypot(e.clientX - d.x, e.clientY - d.y) <= TAP_SLOP;
  }

  function renderColumn(col: number, row: number, range: { from: number; to: number }, compact: boolean, reveil: Placed | null) {
    const own = shownIn(col);
    const visitors = dragPreview ? [...shown, dragPreview.p].filter((p, i, a) => p.col !== col && a.findIndex((x) => x.block.id === p.block.id) === i && previewOf(p)?.col === col) : [];
    const list = [...own.filter((p) => (previewOf(p)?.col ?? col) === col), ...visitors].sort((a, c) => a.s - c.s);
    const height = ((range.to - range.from) / 60) * row;
    const y = (abs: number) => ((abs - range.from) / 60) * row;
    const lanes = assignLanes(list);
    const isNowCol = nowCol === col;
    const step = lineStep(row);
    const lines: number[] = [];
    for (let m = range.from; m < range.to; m += step) lines.push(m);
    // Sous cette hauteur, le nom ne tient pas dans le bloc : étiquette à côté.
    const inlineMin = 11;
    const small = compact && !wide;
    const labelH = small ? 14 : 18;
    const pillH = small ? 16 : 20;

    const geo = list.map((p) => {
      const preview = previewOf(p);
      const s = preview?.s ?? p.s;
      const e = preview?.e ?? p.e;
      const top = y(s);
      return { p, s, e, top, h: Math.max(0, y(e) - top), kind: blockKind(p.block), dragging: !!preview };
    });
    const obstacles = geo.filter((g) => g.kind !== "trajet" && g.h >= inlineMin).map((g) => ({ top: g.top, bottom: g.top + g.h }));
    const requests: LabelRequest[] = [];
    for (const g of geo) {
      if (g.kind === "trajet" ? g.h < pillH : g.h < inlineMin) requests.push({ id: g.p.block.id, top: g.top, bottom: g.top + g.h, need: g.kind === "trajet" ? pillH : labelH });
    }
    if (reveil) requests.push({ id: "__reveil", top: y(reveil.s), bottom: y(reveil.e), need: labelH });
    const spots = layoutLabels(requests, obstacles, height);
    // Une étiquette posée à droite au-dessus d'un voisin lui réserve la place sur sa ligne de titre.
    const rightLabels: { top: number; bottom: number; width: number }[] = [];
    for (const g of geo) {
      const spot = spots.get(g.p.block.id);
      if (!spot || (!spot.lateral && g.kind !== "trajet")) continue;
      const width = g.kind === "trajet" ? (compact ? 44 : 64) : (compact ? 22 : 54) + g.p.block.label.length * (compact ? 5 : 6.2);
      rightLabels.push({ top: spot.top, bottom: spot.top + (g.kind === "trajet" ? pillH : labelH), width });
    }
    const padFor = (top: number, h: number): string | undefined => {
      const rowBottom = top + Math.min(h, 24);
      const w = rightLabels.filter((r) => r.top < rowBottom && r.bottom > top).reduce((m, r) => Math.max(m, r.width), 0);
      return w > 0 ? `min(${Math.round(w)}px, 60%)` : undefined;
    };
    const hitExpand = (hgt: number) => ({ top: -Math.max(0, (28 - hgt) / 2), bottom: -Math.max(0, (28 - hgt) / 2) });

    return (
      <div
        className="relative"
        data-col={col}
        style={{ height, background: isNowCol ? "rgba(var(--ep-ink-rgb),0.03)" : "transparent", borderLeft: "1px solid rgba(var(--ep-line-rgb),0.12)", cursor: editable ? "pointer" : "default" }}
        onClick={(e) => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
          if (selected.size) return endSelection();
          if (performance.now() < pinchUntilRef.current || !isTap(e)) return;
          const rect = e.currentTarget.getBoundingClientRect();
          openAddAt(col, range.from + ((e.clientY - rect.top) / row) * 60);
        }}
      >
        {lines.map((m) => {
          const major = m % 60 === 0;
          const alpha = major ? 0.09 : m % 30 === 0 ? 0.06 : m % 15 === 0 ? 0.045 : 0.03;
          return <div key={m} className="absolute left-0 right-0 pointer-events-none" style={{ top: y(m), borderTop: `1px ${major || m % 30 === 0 ? "solid" : "dashed"} rgba(var(--ep-line-rgb),${alpha})` }} />;
        })}
        {/* Hors de la journée réglée (affiché seulement si un bloc y est) */}
        {range.from < ws && <div className="absolute left-0 right-0 pointer-events-none" style={{ top: 0, height: y(ws), background: "rgba(var(--ep-ink-rgb),0.035)" }} />}
        {range.to > we && <div className="absolute left-0 right-0 pointer-events-none" style={{ top: y(we), bottom: 0, background: "rgba(var(--ep-ink-rgb),0.035)" }} />}

        {geo.map(({ p, s, e, top, h, kind, dragging }) => {
          const b = p.block;
          const color = shownColor(b);
          const auto = b.id.startsWith(AUTO);
          const lane = lanes.get(p) ?? { lane: 0, lanes: 1 };
          const widthPct = 100 / Math.max(1, lane.lanes);
          const leftPct = lane.lane * widthPct;
          const spot = spots.get(b.id) ?? null;
          const common = {
            onPointerDown: canDrag ? (ev: React.PointerEvent) => startDrag(ev, p, "move", row) : undefined,
            onClick: (ev: React.MouseEvent) => {
              ev.stopPropagation();
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
              }
              if (performance.now() < pinchUntilRef.current || !isTap(ev)) return;
              openBlock(p);
            },
            onContextMenu: (ev: React.MouseEvent) => {
              ev.preventDefault();
              if (canDrag && (ev.nativeEvent as PointerEvent).pointerType === "mouse") setSelected((prev) => new Set(prev).add(b.id));
            },
          };
          const touchAction = compact ? "pan-x pan-y" : "pan-y";

          if (kind === "trajet") {
            const mode = travelModeOf(b);
            const steps = travelSteps(mode, e - s);
            const TIcon = TRAVEL_ICON[mode];
            return (
              <div
                key={b.id}
                role="button"
                tabIndex={0}
                aria-label={`${b.label}, ${clockLabel(s)}, ${durationLabel(e - s)}`}
                {...common}
                onKeyDown={(ev) => ev.key === "Enter" && openBlock(p)}
                className="absolute select-none"
                style={{ top, height: Math.max(2, h), left: `calc(${leftPct}% + 2px)`, width: `calc(${widthPct}% - 4px)`, zIndex: dragging ? 30 : spot ? 21 : 6, touchAction, WebkitUserSelect: "none" }}
              >
                <div className="absolute top-0 bottom-0" style={{ left: 10, borderLeft: "2px dashed rgba(var(--ep-ok-rgb),0.7)" }} />
                <span
                  className="absolute flex items-center gap-1 rounded-full whitespace-nowrap font-semibold"
                  style={{
                    ...(spot ? { top: spot.top - top } : { top: "50%", transform: "translateY(-50%)" }),
                    right: 2,
                    height: pillH,
                    padding: compact ? "0 5px" : "0 8px",
                    fontSize: small ? 9 : 11,
                    background: "var(--ep-s2)",
                    border: "1px solid rgba(var(--ep-ok-rgb),0.5)",
                    color: "var(--ep-ink)",
                    boxShadow: dragging ? "0 4px 16px rgba(var(--ep-shade-rgb),0.5)" : spot ? "0 1px 4px rgba(var(--ep-shade-rgb),0.3)" : "none",
                  }}
                >
                  <span aria-hidden className="absolute left-0 right-0" style={hitExpand(pillH)} />
                  <TIcon size={compact ? 9 : 11} style={{ color: "var(--ep-ok)" }} />
                  {dragging ? <span className="tabular-nums">{clockLabel(s)} à {clockLabel(e)}</span> : durationLabel(e - s)}
                  {!compact && !dragging && steps > 0 && <span style={{ color: "var(--ep-muted)" }}>· ~{formatSteps(steps)} {t("pas")}</span>}
                </span>
              </div>
            );
          }

          const Icon = b.icon ? AGENDA_ICON_MAP[b.icon] : null;
          const cursor = dragging ? "grabbing" : "pointer";
          const picked = isPicked(b.id);
          // Ce qui se passe maintenant ressort ; ce qui est fini aujourd'hui s'efface.
          const isCurrent = currentPlaced?.block.id === b.id && !dragging;
          const isPast = isNowCol && nowAbs !== null && e <= nowAbs && !dragging;

          // Bloc trop court pour son nom : un trait de sa couleur (repère visible
          // même à 1 min), une zone de tap d'au moins 28 px prise sur la place
          // libre, et une étiquette compacte posée à côté.
          if (spot) {
            return (
              <div key={b.id} className="contents">
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={`${b.label}, ${clockLabel(s)} à ${clockLabel(e)}`}
                  {...common}
                  onKeyDown={(ev) => ev.key === "Enter" && openBlock(p)}
                  className="absolute select-none"
                  style={{ top, height: Math.max(2, h), left: `calc(${leftPct}% + 2px)`, width: `calc(${widthPct}% - 4px)`, zIndex: dragging ? 30 : 7, touchAction, WebkitUserSelect: "none", cursor, opacity: isPast ? 0.5 : 1 }}
                >
                  <span
                    aria-hidden
                    className="absolute left-0 right-0"
                    style={{
                      top: 0,
                      bottom: 0,
                      minHeight: 2,
                      borderRadius: 3,
                      // Très court (1 à 3 min) : un trait plein, repère net ; sinon un mini bloc teinté.
                      background: h < 4 ? color : withAlpha(color, dragging ? "66" : "40"),
                      borderLeft: h < 4 ? undefined : `3px solid ${color}`,
                      boxShadow: dragging ? "0 4px 16px rgba(var(--ep-shade-rgb),0.5)" : "none",
                    }}
                  />
                  <span aria-hidden className="absolute left-0 right-0" style={{ top: spot.hitTop - top, height: spot.hitBottom - spot.hitTop }} />
                </div>
                <div
                  aria-hidden
                  {...common}
                  className="absolute flex items-center gap-1 rounded-full whitespace-nowrap font-semibold select-none"
                  style={{
                    top: spot.top,
                    height: labelH,
                    ...(spot.lateral
                      ? { right: `calc(${100 - leftPct - widthPct}% + 4px)`, maxWidth: `calc(${widthPct * (compact ? 0.85 : 0.62)}% - 4px)` }
                      : { left: `calc(${leftPct}% + 6px)`, maxWidth: `calc(${widthPct}% - 10px)` }),
                    zIndex: dragging ? 31 : 22,
                    opacity: isPast ? 0.6 : 1,
                    padding: small ? "0 4px" : "0 7px",
                    fontSize: small ? 9 : 11,
                    background: "var(--ep-s2)",
                    border: `1px solid ${withAlpha(color, "99")}`,
                    color: "var(--ep-strong)",
                    boxShadow: dragging ? "0 4px 16px rgba(var(--ep-shade-rgb),0.5)" : "0 1px 4px rgba(var(--ep-shade-rgb),0.3)",
                    touchAction,
                    WebkitUserSelect: "none",
                    cursor,
                  }}
                >
                  <span className="absolute left-0 right-0" style={hitExpand(labelH)} />
                  {Icon && <Icon size={compact ? 9 : 11} style={{ color: color, flexShrink: 0 }} strokeWidth={2.4} />}
                  <span className="truncate min-w-0">{nameOf(b)}</span>
                  {(!compact || dragging) && <span className="flex-shrink-0 tabular-nums font-semibold" style={{ color: "var(--ep-muted)" }}>{clockLabel(s)}{dragging && ` à ${clockLabel(e)}`}</span>}
                </div>
              </div>
            );
          }

          const tasks = b.tasks ?? [];
          const isTodayBlock = todayDow === b.day_of_week;
          const done = isTodayBlock ? tasks.filter((_, i) => completedKeys.has(`${b.id}:${i}`)).length : 0;
          const oneLine = h < 26;
          return (
            <div
              key={b.id}
              role="button"
              tabIndex={0}
              aria-label={`${b.label}, ${clockLabel(s)} à ${clockLabel(e)}`}
              {...common}
              onKeyDown={(ev) => ev.key === "Enter" && openBlock(p)}
              className="ep-ag-block absolute overflow-hidden rounded-md text-left select-none"
              data-picked={picked || undefined}
              style={{
                top: top + 0.5,
                height: Math.max(3, h - 1),
                left: `calc(${leftPct}% + 2px)`,
                width: `calc(${widthPct}% - 4px)`,
                background: `color-mix(in srgb, ${color} ${dragging ? 34 : isCurrent ? 30 : auto ? 9 : 19}%, var(--ep-bg))`,
                borderLeft: `3px solid ${color}`,
                borderRadius: 8,
                boxShadow: dragging ? "0 8px 24px rgba(var(--ep-shade-rgb),0.55)" : picked ? "inset 0 0 0 2px var(--ep-strong)" : isCurrent ? `inset 0 0 0 1.5px ${color}` : "none",
                opacity: isPast && !picked ? 0.5 : 1,
                zIndex: dragging ? 30 : isCurrent ? 8 : 5,
                padding: oneLine ? (compact ? "0 4px" : "0 6px") : compact ? "2px 4px" : "4px 8px",
                touchAction,
                WebkitUserSelect: "none",
                cursor,
              }}
            >
              <p
                className="flex items-center gap-1 font-semibold text-(--ep-strong) leading-tight"
                style={{ fontSize: small ? 9.5 : oneLine && h < 14 ? 10 : oneLine && h < 17 ? 11 : wide ? 13 : 12.5, lineHeight: oneLine ? `${Math.max(3, h - 1)}px` : undefined, paddingRight: padFor(top, h) }}
              >
                {Icon && !compact && h >= 11 && <Icon size={oneLine && h < 14 ? 10 : oneLine && h < 17 ? 11 : 12} style={{ color: color, flexShrink: 0 }} strokeWidth={2.2} />}
                <span className="truncate">{nameOf(b)}</span>
                {!compact && h < 40 && <span className="text-(--ep-muted) font-semibold flex-shrink-0 tabular-nums">{clockLabel(s)}</span>}
                {isCurrent && !compact && h >= 14 && (
                  <span className="flex-shrink-0 rounded-full px-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ background: color, color: "var(--ep-bg)", lineHeight: "15px" }}>{t("En cours")}</span>
                )}
                
              </p>
              {h >= 40 && (
                <p className="flex items-center gap-1.5 tabular-nums text-(--ep-muted)" style={{ fontSize: small ? 8.5 : 11.5 }}>
                  {dragging ? <b className="text-(--ep-strong)">{clockLabel(s)} à {clockLabel(e)}</b> : <>{clockLabel(s)} à {clockLabel(e)}</>}
                  {tasks.length > 0 && !compact && (
                    <span className="flex items-center gap-0.5 font-semibold" style={{ color: done === tasks.length && done > 0 ? "var(--ep-ok)" : "var(--ep-muted)" }}>
                      <CircleCheck size={10} /> {isTodayBlock ? `${done}/${tasks.length}` : tasks.length}
                    </span>
                  )}
                </p>
              )}
              {dragging && h < 40 && (
                <span className="absolute right-1 top-0 text-[11px] font-semibold tabular-nums text-(--ep-strong)" style={{ lineHeight: oneLine ? `${Math.max(3, h - 1)}px` : undefined, background: withAlpha(color, "40") }}>{clockLabel(s)} à {clockLabel(e)}</span>
              )}
              {/* Le bas du bloc s'étire : au survol à la souris, ou quand le bloc est sélectionné. */}
              {canDrag && h >= 22 && (
                <div aria-hidden className="ep-ag-grip" data-on={editing || picked || undefined} onPointerDown={(ev) => startDrag(ev, p, "resize", row)} style={{ height: Math.min(14, Math.round(h / 3)) }}><i style={{ background: color }} /></div>
              )}
            </div>
          );
        })}

        {/* Réveil : un repère d'une minute, toujours visible (l'alarme réelle). */}
        {reveil && (() => {
          const spot = spots.get("__reveil");
          if (!spot) return null;
          const label = `${reveil.block.label} ${clockLabel(reveil.s)}`;
          const style: React.CSSProperties = {
            top: spot.top,
            left: spot.lateral ? undefined : 6,
            right: spot.lateral ? 4 : undefined,
            height: labelH,
            zIndex: 22,
            padding: small ? "0 4px" : "0 7px",
            fontSize: small ? 9 : 11,
            background: "var(--ep-s2)",
            border: "1px solid rgba(var(--ep-violet-rgb),0.55)",
            color: "var(--ep-violet)",
          };
          const inner = (
            <>
              <span aria-hidden className="absolute left-0 right-0" style={hitExpand(labelH)} />
              <AlarmClock size={compact ? 9 : 11} style={{ flexShrink: 0 }} />
              <span className="truncate min-w-0">{compact ? clockLabel(reveil.s) : label}</span>
            </>
          );
          return (
            <>
              <div aria-hidden className="absolute left-0 right-0 pointer-events-none" style={{ top: y(reveil.s), height: 2, background: "rgba(var(--ep-violet-rgb),0.75)", zIndex: 6 }} />
              {editable ? (
                <button
                  type="button"
                  aria-label={`${label}, ${t("modifier")}`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    if (performance.now() < pinchUntilRef.current) return;
                    openForm(reveil as Target);
                  }}
                  className="absolute flex items-center gap-1 rounded-full whitespace-nowrap font-semibold"
                  style={style}
                >
                  {inner}
                </button>
              ) : (
                <span className="absolute flex items-center gap-1 rounded-full whitespace-nowrap font-semibold pointer-events-none" style={style}>{inner}</span>
              )}
            </>
          );
        })()}

        {isNowCol && nowAbs !== null && nowAbs >= range.from && nowAbs <= range.to && (
          <div data-now-line className="absolute left-0 right-0 pointer-events-none" style={{ top: y(nowAbs), zIndex: 20 }}>
            <div style={{ height: 2, background: "var(--ep-accent)" }} />
            <div style={{ position: "absolute", left: -3, top: -3, width: 8, height: 8, borderRadius: "50%", background: "var(--ep-accent)" }} />
          </div>
        )}
      </div>
    );
  }

  function renderHourLabels(row: number, range: { from: number; to: number }) {
    const step = labelStep(row);
    const ticks: number[] = [];
    for (let m = range.from; m <= range.to; m += step) ticks.push(m);
    return (
      <div ref={originRef} className="relative" style={{ height: ((range.to - range.from) / 60) * row }}>
        {ticks.map((m) => {
          const major = m % 60 === 0;
          const inside = m >= ws && m <= we;
          return (
            <p
              key={m}
              className="absolute right-1.5 tabular-nums whitespace-nowrap"
              style={{
                top: ((m - range.from) / 60) * row - (major ? 7 : 6),
                fontSize: major ? 10 : 8.5,
                fontWeight: major ? 600 : 500,
                color: `rgba(var(--ep-ink-rgb),${(inside ? 0.66 : 0.45) * (major ? 1 : 0.9)})`,
              }}
            >
              {tickLabel(m)}
            </p>
          );
        })}
      </div>
    );
  }

  function placeMissing(key: string) {
    const tb = missingFor(selectedCol).find((m) => m.key === key)?.make();
    if (!tb) return notify("Pas de place libre pour ça ce jour-là.", undefined, "bad");
    createInColumn(selectedCol, tb);
  }

  const sel = selectedCol;
  const picks = shown.filter((p) => isPicked(p.block.id));
  const first = picks[0] && picks.reduce((a, p) => (p.s < a.s ? p : a));
  const following = first && picks.every((p) => p.col === first.col) ? shownIn(first.col).filter((p) => p.s >= first.s) : [];
  /** Décaler garde la sélection : on peut toucher plusieurs fois. */
  function shiftPicks(d: number) {
    commitMoves(picks.map((p) => ({ p, s: p.s + d, e: p.e + d, col: p.col })), true);
  }
  // Déjà montré dans la grille : pas proposé une 2e fois.
  const missing = editable ? missingFor(sel).filter((m) => !shownById.has(`${AUTO}${m.key}:${sel}`)) : [];
  const reveilSel = reveilFor(sel);
  const sheetPlaced = sheetId ? shownById.get(sheetId) ?? null : null;
  const weekReveils = ALL_DAYS.map((c) => reveilFor(c));
  const weekRange = rangeOf([...shown, ...weekReveils.filter((r): r is Placed<ScheduleBlock> => !!r)]);
  const selAll = shownIn(sel);
  const dayRange = rangeOf(reveilSel ? [...selAll, reveilSel] : selAll);

  const zoomView: ZoomView = viewMode === "week" ? "week" : "day";
  const row = wide && viewMode === "week" && rows.week === ZOOM_DEFAULT.week ? 52 : rows[zoomView];
  const activeFrom = viewMode === "week" ? weekRange.from : dayRange.from;
  useLayoutEffect(() => {
    liveRef.current = { view: zoomView, row, from: activeFrom };
  });
  // Après un zoom : on fait défiler pour que l'instant visé reste sous les doigts / la souris.
  useLayoutEffect(() => {
    const a = anchorRef.current;
    const o = originRef.current;
    anchorRef.current = null;
    if (!a || !o) return;
    const yNow = o.getBoundingClientRect().top + ((a.abs - activeFrom) / 60) * row;
    const diff = yNow - a.clientY;
    if (Math.abs(diff) >= 0.5) scrollParentOf(o).scrollBy({ top: diff, behavior: "instant" });
  }, [zoomSeq]); // eslint-disable-line react-hooks/exhaustive-deps -- ne se recale qu'après un zoom demandé

  // Pincement à deux doigts et Ctrl/⌘ + molette (ou pincement du trackpad).
  // Écouteurs natifs non passifs : il faut empêcher le zoom de la page.
  useEffect(() => {
    const el = zoneRef.current;
    if (!el) return;
    let raf = 0;
    let pending: { row: number; y: number } | null = null;
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const mid = (t: TouchList) => (t[0].clientY + t[1].clientY) / 2;
    const onStart = (ev: TouchEvent) => {
      if (ev.touches.length !== 2) return;
      // Un deuxième doigt annule le glisser / l'étirement en cours : c'est un pincement.
      cancelDragRef.current?.();
      pinchRef.current = { d0: Math.max(10, dist(ev.touches)), r0: liveRef.current.row, abs: absAt(mid(ev.touches)) };
      ev.preventDefault();
    };
    const onMove = (ev: TouchEvent) => {
      const pinch = pinchRef.current;
      if (!pinch || ev.touches.length < 2) return;
      ev.preventDefault();
      pending = { row: (pinch.r0 * dist(ev.touches)) / pinch.d0, y: mid(ev.touches) };
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          const pz = pinchRef.current;
          if (pending && pz) zoomTo(pending.row, pending.y, pz.abs);
          pending = null;
        });
      }
    };
    const onEnd = (ev: TouchEvent) => {
      if (pinchRef.current && ev.touches.length < 2) {
        pinchRef.current = null;
        pinchUntilRef.current = performance.now() + 400;
      }
    };
    const onWheel = (ev: WheelEvent) => {
      if (!ev.ctrlKey && !ev.metaKey) return;
      ev.preventDefault();
      const dy = Math.max(-40, Math.min(40, ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY));
      zoomTo(liveRef.current.row * Math.exp(-dy * 0.01), ev.clientY);
    };
    // Safari iOS : son propre geste de zoom de page.
    const onGesture = (ev: Event) => ev.preventDefault();
    el.addEventListener("touchstart", onStart, { passive: false });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGesture);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGesture);
    };
  }, [viewMode, absAt, zoomTo]);

  const changeWeek = (d: number) => { endSelection(); setReach(null); setWeek((w) => Math.max(-60, Math.min(120, w + d))); };
  const shownDate = onceDateFor(selectedCol, selectedCol);
  /** Une flèche : la semaine, le mois ou l'année d'après. */
  function step(d: number) {
    if (viewMode === "year") return setCal((c) => ({ ...c, y: c.y + d }));
    if (viewMode === "month") return setCal((c) => { const i = c.y * 12 + c.m - 1 + d; return { y: Math.floor(i / 12), m: (i % 12) + 1 }; });
    changeWeek(d);
  }
  function goTo(date: string, mode: ViewMode) {
    if (!now) return;
    const monday = (x: string) => { const d = new Date(`${x}T12:00:00Z`); return d.getTime() - ((d.getUTCDay() || 7) - 1) * 86400000; };
    endSelection();
    setWeek(Math.round((monday(date) - monday(toDateStr(now))) / (7 * 86400000)));
    setSelectedCol(new Date(`${date}T12:00:00Z`).getUTCDay() || 7);
    setViewMode(mode);
  }
  function show(mode: ViewMode) {
    setReach(null);
    endSelection();
    if (mode === "month" || mode === "year") {
      setEditing(false);
      if (shownDate && viewMode !== "month" && viewMode !== "year") setCal({ y: Number(shownDate.slice(0, 4)), m: Number(shownDate.slice(5, 7)) });
    }
    setViewMode(mode);
  }
  // Téléphone : on glisse la rangée des jours pour changer de semaine.
  const swipeX = useRef<number | null>(null);

  function toggleEditing() {
    if (editing) cancelDragRef.current?.();
    setReach(null);
    endSelection();
    setEditing((v) => !v);
  }

  // Semaine au téléphone : 3 jours à l'écran, aujourd'hui d'abord.
  useEffect(() => {
    const zone = zoneRef.current;
    if (viewMode !== "week" || !zone || zone.scrollWidth <= zone.clientWidth) return;
    const col = zone.querySelector<HTMLElement>(`[data-col="${nowCol ?? 1}"]`);
    if (col) zone.scrollLeft += col.getBoundingClientRect().left - zone.getBoundingClientRect().left - 36;
  }, [viewMode, week]); // eslint-disable-line react-hooks/exhaustive-deps -- à l'ouverture de la vue seulement

  // ── À l'ouverture : l'heure actuelle à l'écran ──────────────────────────
  const autoScrolledRef = useRef(false);
  useEffect(() => {
    if (autoScrolledRef.current || !now) return;
    autoScrolledRef.current = true;
    const raf = requestAnimationFrame(() => {
      const line = zoneRef.current?.querySelector<HTMLElement>("[data-now-line]");
      if (!line) return;
      const top = line.getBoundingClientRect().top;
      const vh = window.innerHeight;
      // Déjà bien visible : on ne touche à rien.
      if (top > vh * 0.25 && top < vh * 0.75) return;
      scrollParentOf(line).scrollBy({ top: top - vh * 0.4, behavior: "instant" });
    });
    return () => cancelAnimationFrame(raf);
  }, [now]);

  const canEditGrid = editable && !!(actions.applyAgendaOps || actions.placeColumnBlocks || actions.addScheduleBlock);
  const editToggle = canEditGrid ? (
    <button type="button" onClick={toggleEditing} aria-pressed={editing} aria-label={t("Modifier")} title={t("Modifier")} className="ep-round-btn">
      <Pencil size={17} />
    </button>
  ) : null;

  const big = viewMode === "month" || viewMode === "year";
  /** Les autres blocs du même jour, pour prévenir d'un chevauchement. */
  const others = (f: BlockFormData) => relevant.filter((b) => b.day_of_week === f.day_of_week && b.id !== form?.p?.block.id && !isReveilLabel(b.label));
  const away = !!now && (viewMode === "year" ? cal.y !== now.getFullYear() : viewMode === "month" ? cal.y !== now.getFullYear() || cal.m !== now.getMonth() + 1 : week !== 0 || (viewMode === "day" && nowCol !== null && sel !== nowCol));
  const title = (() => {
    if (!now) return "";
    if (viewMode === "year") return String(cal.y);
    const at = viewMode === "month" ? new Date(cal.y, cal.m - 1, 15) : new Date(`${(viewMode === "day" ? shownDate : weekBounds?.start) ?? toDateStr(now)}T12:00:00`);
    return new Intl.DateTimeFormat(locale, { month: "long", ...(at.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) }).format(at);
  })();

  const editBand = editing ? (
    <div className="ep-ag-edit" role="status">
      <Pencil size={16} aria-hidden /><span>{t("Semaine type")}</span>
      <button type="button" onClick={toggleEditing} className="ep-pill-btn">{t("Terminé")}</button>
    </div>
  ) : null;

  return (
    <div className="ep-agenda space-y-3">
      {editable && <AgendaPushBanner />}
      <div className="ep-ag-head">
        <button type="button" className="ep-ag-title" onClick={() => show(viewMode === "year" ? "week" : "year")} aria-label={t("Voir l'année")} title={t("Voir l'année")}>{title}<ChevronDown size={18} aria-hidden /></button>
        {away && <button type="button" className="ep-ag-today" onClick={() => { setWeek(0); if (now) { setSelectedCol(nowCol ?? isoWeekday(now)); setCal({ y: now.getFullYear(), m: now.getMonth() + 1 }); } }}>{t("Aujourd'hui")}</button>}
        <span className="ep-ag-weeks" data-on={big || undefined}>
          <button type="button" className="ep-round-btn" onClick={() => step(-1)} aria-label={t("Avant")} title={t("Avant")}><ChevronLeft size={18} aria-hidden /></button>
          <button type="button" className="ep-round-btn" onClick={() => step(1)} aria-label={t("Après")} title={t("Après")}><ChevronRight size={18} aria-hidden /></button>
        </span>
        <div className="ep-seg ep-ag-views" role="group" aria-label={t("Vue")}>
          {VIEWS.map(([v, label]) => <button key={v} type="button" aria-pressed={viewMode === v} onClick={() => show(v)}>{t(label)}</button>)}
        </div>
        <button type="button" className="ep-round-btn ep-ag-toggle" data-on={viewMode === "week" || undefined} onClick={() => show(viewMode === "week" ? "day" : "week")} aria-label={viewMode === "week" ? t("Jour") : t("Semaine")} title={viewMode === "week" ? t("Jour") : t("Semaine")}><Columns3 size={18} aria-hidden /></button>
        {!editing && !big && editToggle}
        {editable && actions.addScheduleBlock && !editing && !big && (
          <button type="button" onClick={() => openQuickNow()} className="ep-round-btn" style={{ background: "var(--ep-accent)", color: "var(--ep-on-accent)" }} aria-label={t("Ajouter un bloc")} title={t("Ajouter un bloc")}><Plus size={20} aria-hidden /></button>
        )}
      </div>
      {editBand}
      {/* Semaine type : tout ce qui sert à la construire, sur une rangée. */}
      {editable && actions.placeColumnBlocks && !big && (editing || placed.length === 0) && (
        <div className="ep-chips">
          <button type="button" className="ep-chip" data-main="" onClick={() => setBuilder({ scopeCol: null })}><Wand2 size={15} aria-hidden /> {t("Construire ma semaine")}</button>
          {editing && viewMode === "day" && selAll.length > 0 && <button type="button" className="ep-chip" onClick={() => pickDay(sel)}><ListChecks size={16} aria-hidden /> {t("Tout sélectionner")}</button>}
          <button type="button" className="ep-chip" onClick={() => setTemplatesFor(sel)}><Layers size={15} aria-hidden /> {t("Modèles")}</button>
          <button type="button" className="ep-chip" onClick={() => setSettingsOpen(true)} aria-label={t("Mes heures")}><Clock size={15} aria-hidden /> {clockLabel(ws)} à {clockLabel(we)}</button>
          {viewMode === "day" && missing.map((m) => (
            <button
              key={m.key} type="button" className="ep-chip"
              onClick={() => placeMissing(m.key)}
            ><Plus size={15} aria-hidden /> {m.label}</button>
          ))}
        </div>
      )}

      {viewMode === "year" ? (
        <YearView year={cal.y} blocks={blocks} today={now ? toDateStr(now) : ""} locale={locale} onDay={(d) => goTo(d, wide ? "week" : "day")} onMonth={(m) => { setCal((c) => ({ ...c, m })); setViewMode("month"); }} />
      ) : viewMode === "month" ? (
        <MonthView year={cal.y} month={cal.m} blocks={blocks} today={now ? toDateStr(now) : ""} locale={locale} colorOf={shownColor} onDay={(d) => goTo(d, "day")} />
      ) : viewMode === "week" ? (
        <div className="space-y-1.5">
        <div ref={zoneRef} onPointerDownCapture={onZonePointerDown} className="overflow-x-auto" style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-x pan-y" }}>
          <div className="flex" style={{ minWidth: 760 }}>
            <div className="ep-ag-hours">
              <div style={{ height: wide ? 40 : 28 }} />
              {renderHourLabels(row, weekRange)}
            </div>
            {ALL_DAYS.map((col) => {
              return (
                <div key={col} style={{ flex: 1, minWidth: 100 }}>
                  <div className="flex items-center justify-center gap-1" style={{ height: wide ? 40 : 28 }}>
                    <button type="button" className="ep-ag-day" data-today={nowCol === col || undefined} aria-label={t(DAY_LABELS[col])} onClick={() => { setSelectedCol(col); setViewMode("day"); }}>
                      {t(DAY_LABELS[col]).slice(0, 3)} <b>{weekBounds ? Number(dateOfDow(weekBounds.start, col).slice(8)) : ""}</b>
                    </button>
                    {editing && <button type="button" className="ep-ag-all" onClick={() => pickDay(col)} aria-label={t("Tout sélectionner")} title={t("Tout sélectionner")}><ListChecks size={15} aria-hidden /></button>}
                  </div>
                  {renderColumn(col, row, weekRange, true, weekReveils[col - 1])}
                </div>
              );
            })}
          </div>
        </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="ep-day-pick" data-solo data-no-swipe onTouchStart={(e) => { swipeX.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const dx = swipeX.current === null ? 0 : e.changedTouches[0].clientX - swipeX.current; swipeX.current = null; if (Math.abs(dx) > 50) changeWeek(dx < 0 ? 1 : -1); }}>
            <ol className="ep-week" data-pick="true" aria-label={t("Jour")}>
              {ALL_DAYS.map((d) => {
                const date = weekBounds ? new Date(`${dateOfDow(weekBounds.start, d)}T12:00:00`) : null;
                return (
                  <li key={d} data-today={nowCol === d || undefined} data-picked={d === sel || undefined}>
                    <button type="button" onClick={() => setSelectedCol(d)} aria-pressed={d === sel} aria-label={t(DAY_LABELS[d])}>
                      <span>{t(DAY_LABELS[d]).slice(0, 1)}</span>
                      <i>{date?.getDate() ?? ""}</i>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
          {reveilSel && (
            <div className="ep-chips">
              <button type="button" className="ep-chip" onClick={() => editable && openForm(reveilSel as Target)} aria-label={t("Heure de réveil (alarme réelle)")}><AlarmClock size={15} aria-hidden /> {clockLabel(reveilSel.s)}</button>
            </div>
          )}

            <div ref={zoneRef} data-no-swipe onPointerDownCapture={onZonePointerDown} className="flex" style={{ touchAction: "pan-y" }}>
            <div style={{ width: 34, flexShrink: 0 }}>{renderHourLabels(row, dayRange)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>{renderColumn(sel, row, dayRange, false, reveilSel)}</div>
          </div>
          </div>
      )}

      {/* ── Panneaux ── */}
      {quickAdd && (
        <QuickAddSheet
          col={quickAdd.col}
          start={quickAdd.start}
          gapEnd={quickAdd.gapEnd}
          window={win}
          prefs={prefs}
          ctx={ctx}
          recents={recents}
          onceLabel={weekBounds ? (quickAdd.col === nowCol ? t("Aujourd'hui") : t(DAY_LABELS[quickAdd.col])) : undefined}
          defaultOnce={quickAdd.once}
          onClose={() => setQuickAdd(null)}
          onCreate={(tb, once) => {
            const { col } = quickAdd;
            setQuickAdd(null);
            createInColumn(col, tb, { once });
          }}
          onMore={(prefill, once) => {
            const { col } = quickAdd;
            setQuickAdd(null);
            const piece = toCalendar(col, prefill.s, prefill.e)[0];
            const specific = once ? onceDateFor(col, piece?.day_of_week ?? col) : null;
            setForm({
              initial: {
                day_of_week: piece?.day_of_week ?? col,
                start_time: (piece?.start_time ?? "09:00").slice(0, 5),
                end_time: (piece?.end_time ?? "10:00").slice(0, 5),
                label: prefill.label ?? "",
                color: prefill.color ?? "var(--ep-info)",
                icon: prefill.icon ?? null,
                notes: null,
                tasks: prefill.tasks ?? [],
                notify: prefill.notify ?? false,
                link_ref: prefill.link_ref ?? null,
                ...(specific ? { specific_date: specific } : {}),
              },
              p: null,
              date: onceDateFor(col, piece?.day_of_week ?? col),
            });
          }}
        />
      )}

      {sheetPlaced && (
        <BlockSheet
          placed={sheetPlaced}
          ctx={ctx}
          space={space}
          editable={editable}
          completedKeys={completedKeys}
          destination={destinationFor(sheetPlaced.block, space)}
          canCheck={editable && !!actions.saveTaskCompletion && !!today && todayDow === sheetPlaced.block.day_of_week}
          onClose={() => setSheetId(null)}
          handlers={
            editable
              ? {
                  onToggleTask: toggleTaskKey,
                  onSetTasks: canDrag
                    ? (tasks, removedIndex) => {
                        const b = sheetPlaced.block;
                        commit({ ...emptyOps(), edit: [{ id: b.id, data: { ...dataOf(b), tasks } }] });
                        // Les cases cochées suivent leur tâche quand une tâche au-dessus disparaît.
                        if (removedIndex === undefined || !today || !actions.saveTaskCompletion) return;
                        const next = new Set<string>();
                        for (const k of completedKeys) {
                          const [id, idx] = k.split(":");
                          if (id !== b.id) next.add(k);
                          else if (Number(idx) < removedIndex) next.add(k);
                          else if (Number(idx) > removedIndex) next.add(`${id}:${Number(idx) - 1}`);
                        }
                        if (next.size !== completedKeys.size || [...next].some((k) => !completedKeys.has(k))) {
                          setCompletedKeys(next);
                          void actions.saveTaskCompletion(today, [...next]);
                        }
                      }
                    : undefined,
                  onEdit: canDrag ? () => openForm(sheetPlaced) : undefined,
                  onMenu: canDrag ? () => { setSheetId(null); setMenuFor(sheetPlaced); } : undefined,
                }
              : {}
          }
        />
      )}
      {form && (
        <BlockFormSheet
          initial={form.initial}
          editing={!!form.p}
          date={form.date}
          overlapsFor={(f) => {
            const s = toMin(f.start_time);
            const e = f.end_time === "00:00" ? 1440 : toMin(f.end_time);
            return others(f).filter((b) => toMin(b.start_time) < e && toMin(b.end_time) > s).map((b) => `${nameOf(b)} (${b.start_time.slice(0, 5)} à ${b.end_time.slice(0, 5)})`);
          }}
          freeSlotFor={(f) => {
            const s = toMin(f.start_time);
            const e = f.end_time === "00:00" ? 1440 : toMin(f.end_time);
            const busy = others(f).map((b) => ({ s: toMin(b.start_time), e: b.end_time.startsWith("24") || b.end_time.startsWith("00:00") ? 1440 : toMin(b.end_time) }));
            const r = firstFreeSlot({ s, e }, busy);
            return r ? { start: hhmm(r.s), end: hhmm(r.e) } : null;
          }}
          onMenu={form.p && !isReveilLabel(form.p.block.label) ? () => { setMenuFor(form.p); setForm(null); } : undefined}
          onClose={() => setForm(null)}
          onSave={saveForm}
        />
      )}
      {menuFor && (() => {
        const p = menuFor;
        const b = p.block;
        const page = pageOf(p);
        const rhythm = (r: Repeat) => (r.kind === "jour" ? t("Une seule fois") : r.kind === "quinzaine" ? t("Une semaine sur 2") : r.kind === "mois" ? t("Chaque mois") : r.days.length === 7 ? t("Tous les jours") : r.days.map((d) => t(DAY_LABELS[d]).toLowerCase()).join(", "));
        return (
          <BlockMenu
            title={nameOf(b)}
            day={b.day_of_week}
            days={b.id.startsWith(AUTO) ? [] : daysOf(blocks, b)}
            dated={!!b.specific_date}
            onRepeat={(r) => runOps(planEdit(current(), p, { ...dataOf(b), ...(b.specific_date ? {} : { specific_date: onceDateFor(p.col, b.day_of_week) }) }, r, onceDateFor, plannedKey, true), `${nameOf(b)} : ${rhythm(r)}`)}
            onEdit={form ? undefined : () => openForm(p)}
            onDuplicate={() => runOps(planCopy([p], [p.col], scope, onceDateFor), t("Copié"))}
            onCopy={() => { setSelected(new Set([b.id])); setSelMode("copier"); }}
            onDelete={(sc) => runOps(sc === "tout" ? planDeleteAll(current(), p, onceDateFor, plannedKey) : planDelete([p], sc, onceDateFor, plannedKey), t("{nom} supprimé", { nom: nameOf(b) }))}
            onOpen={page && editing ? { label: page.label, run: () => router.push(page.href) } : undefined}
            onClose={() => setMenuFor(null)}
          />
        );
      })()}

      {builder && (
        <WeekBuilderSheet
          window={win}
          prefs={prefs}
          ctx={ctx}
          existing={recurringPlaced}
          alarmCols={alarmCols}
          scopeCol={builder.scopeCol}
          onClose={() => setBuilder(null)}
          onApply={async (items, mode, w2, p2) => {
            // Les réglages choisis sont gardés pour la prochaine fois (sans bloquer si la base n'est pas à jour).
            if (actions.saveAgendaPrefs) void actions.saveAgendaPrefs(p2).catch(() => null);
            if (actions.saveAgendaWindow && (w2.start !== win.start || w2.end !== win.end)) void actions.saveAgendaWindow(w2.start, w2.end).catch(() => null);
            setPrefs(p2);
            setWin(w2);
            const e = await placeItems(items, mode);
            if (e) return e;
            setBuilder(null);
            notify(builder.scopeCol ? t("Journée complétée.") : t("Semaine construite."));
            return null;
          }}
        />
      )}

      {settingsOpen && (
        <AgendaSettingsSheet
          window={win}
          ready={ready}
          onClose={() => setSettingsOpen(false)}
          onSave={async (w2) => {
            const prev = win;
            setWin(w2);
            const res = await actions.saveAgendaWindow?.(w2.start, w2.end).catch(() => ({ error: "Connexion perdue, réessaie." }));
            if (res?.error) {
              setWin(prev);
              return res.error;
            }
            return null;
          }}
        />
      )}

      {templatesFor !== null && (
        <DayTemplatesSheet
          templates={templates}
          col={templatesFor}
          colPlaced={colPlaced(templatesFor).filter((p) => !p.block.specific_date)}
          ready={ready}
          replaceCount={(days) => recurringPlaced.filter((p) => days.includes(p.col)).length}
          onClose={() => setTemplatesFor(null)}
          onSaveTemplates={async (list) => {
            const prev = templates;
            setTemplates(list);
            const res = await actions.saveDayTemplates?.(list).catch(() => ({ error: "Connexion perdue, réessaie." }));
            if (res?.error) {
              setTemplates(prev);
              return res.error;
            }
            return null;
          }}
          onApply={async (tpl, days, mode) => {
            const items: ColumnBlockInput[] = days.flatMap((col) => tpl.blocks.map((b) => ({ ...b, col })));
            const e = await placeItems(items, mode);
            if (!e) notify(`${tpl.name} ${t("appliquée sur")} ${days.length} ${days.length > 1 ? t("jours") : t("jour")}.`);
            return e;
          }}
        />
      )}

      {picks.length > 0 && !dragPreview && (
        <SelectionBar
          key={selMode ?? "sel"}
          count={picks.length}
          scope={scope}
          showScope={picks.some((p) => !p.block.specific_date)}
          initialMode={selMode}
          onScope={setScopeChoice}
          onShift={shiftPicks}
          onFollowing={following.length > picks.length ? () => setSelected(new Set(following.map((p) => p.block.id))) : undefined}
          onMoveTo={(col) => { const from = Math.min(...picks.map((p) => p.col)); endSelection(); commitMoves(picks.map((p) => ({ p, s: p.s, e: p.e, col: Math.min(7, p.col + col - from) }))); if (viewMode === "day") setSelectedCol(col); }}
          onCopyTo={(cols) => { endSelection(); runOps(planCopy(picks, cols, scope, onceDateFor), t(cols.length > 1 ? "Copié sur {n} jours" : "Copié", { n: cols.length })); }}
          onDelete={() => { endSelection(); runOps(planDelete(picks, scope, onceDateFor, plannedKey), picks.length > 1 ? t("{n} blocs supprimés", { n: picks.length }) : t("{nom} supprimé", { nom: nameOf(picks[0].block) })); }}
          onClose={endSelection}
        />
      )}
      {reach && picks.length === 0 && !dragPreview && (
        <ScopeBar
          reach={reach.reach}
          dayLabel={t(DAY_LABELS[reach.data.day_of_week]).toLowerCase()}
          onReach={(r) => { commit(reach.undo); applyReach(reach.p, reach.data, r); }}
          onUndo={() => { commit(reach.undo); setReach(null); }}
        />
      )}
    </div>
  );
}
