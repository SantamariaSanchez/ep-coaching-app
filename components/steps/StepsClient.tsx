"use client";

import { averageSteps } from "@/lib/step-goal";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { intlLocale, weekLetters, type Locale } from "@/lib/i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, Bell, Check, Flame, Plus, Smartphone, Trash2, Watch } from "lucide-react";
import type { StepSettings, StepRoutineItem, StepLog, StepsSyncStatus } from "@/utils/steps";
import { usePedometer, PEDOMETER_ENABLED_KEY } from "@/lib/pedometer";
import { todayInParis } from "@/lib/dates";
import { safeAction } from "@/lib/safe-action";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Figures from "@/components/ui/Figures";
import Sheet from "@/components/ui/Sheet";
import TimeField from "@/components/ui/TimeField";
import { Group, LinkRow, Note, SwitchRow } from "@/components/settings/SettingsKit";
import { frNumber } from "@/lib/fr-number";

// Les pas (24/12/2026), même dessin que le sommeil : le chiffre du jour, la
// semaine en 7 barres, un tap pour ajouter. Le reste (4 semaines, objectif,
// créneau de marche) s'ouvre dans une fiche. Une synchro évite de rien taper.

const HEATMAP_WEEKS = 4;
const STEPS_PER_MINUTE = 100;
/** Au-delà, compter en minutes de marche décourage : le reste se fait en vivant. */
const WALK_MAX_MINUTES = 30;
const GOALS = [3000, 4000, 5000, 6000, 7000, 8000, 10000];
const isClock = (v: string | null) => !!v && /^\d{1,2}:\d{2}$/.test(v);

function todayStr(): string {
  return todayInParis();
}

function dayName(dateStr: string, locale: Locale): string {
  const d = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric" }).format(new Date(dateStr + "T12:00:00"));
  return d.charAt(0).toUpperCase() + d.slice(1);
}

function isoOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function nf(n: number): string {
  return frNumber(Math.round(n));
}

// Il y a combien de temps, en français court (« il y a 5 min »).
function ago(iso: string | null | undefined, now: number): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  const min = Math.max(0, Math.round((now - t) / 60000));
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 36) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} j`;
}

// Série en cours et record sur la fenêtre chargée. Un jour sans log compte 0.
function computeStreaks(logs: StepLog[], goal: number, today: string, todaySteps: number): { current: number; best: number } {
  if (goal <= 0) return { current: 0, best: 0 };
  const map = new Map(logs.map((l) => [l.log_date, l.steps_actual]));
  map.set(today, todaySteps);
  const dates = Array.from(map.keys()).sort();
  if (dates.length === 0) return { current: 0, best: 0 };
  const cursor = new Date(dates[0] + "T12:00:00");
  const end = new Date(today + "T12:00:00");
  let best = 0;
  let run = 0;
  let currentRun = 0;
  while (cursor.getTime() <= end.getTime()) {
    const iso = isoOf(cursor);
    const met = (map.get(iso) ?? 0) >= goal;
    if (met) {
      run++;
      best = Math.max(best, run);
    } else if (iso !== today) {
      run = 0;
    }
    currentRun = run;
    cursor.setDate(cursor.getDate() + 1);
  }
  // Aujourd'hui pas encore atteint ne casse pas la série d'hier.
  return { current: currentRun, best };
}

interface DayCell {
  date: string;
  steps: number;
  future: boolean;
  isToday: boolean;
}

// Semaines calendaires (lundi à dimanche), de la plus ancienne à la courante.
function buildWeeks(logs: StepLog[], today: string, todaySteps: number, weeks: number): DayCell[][] {
  const map = new Map(logs.map((l) => [l.log_date, l.steps_actual]));
  map.set(today, todaySteps);
  const todayDate = new Date(today + "T12:00:00");
  const dow = todayDate.getDay() === 0 ? 7 : todayDate.getDay();
  const monday = new Date(todayDate);
  monday.setDate(todayDate.getDate() - (dow - 1));
  const start = new Date(monday);
  start.setDate(monday.getDate() - (weeks - 1) * 7);
  const rows: DayCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const row: DayCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      const iso = isoOf(date);
      const future = iso > today;
      row.push({ date: iso, steps: future ? 0 : map.get(iso) ?? 0, future, isToday: iso === today });
    }
    rows.push(row);
  }
  return rows;
}

function cellColor(steps: number, goal: number, future: boolean): string {
  if (future) return "transparent";
  if (steps <= 0) return "rgba(var(--ep-ink-rgb),0.05)";
  if (goal <= 0) return "rgba(var(--ep-ink-rgb),0.15)";
  const ratio = steps / goal;
  if (ratio >= 1) return "var(--hue)";
  return `color-mix(in srgb, var(--hue) ${ratio >= 0.5 ? 55 : 28}%, transparent)`;
}

export default function StepsClient({
  settings,
  routineItems,
  logs,
  readOnly = false,
  hasOura = false,
  ouraTrackingHref = "/dashboard/client/tracking",
  syncHref,
  syncStatus,
  updateStepGoal,
  addRoutineItem,
  deleteRoutineItem,
  logSteps,
  setManualStepsTotal,
  getTodayStepsLive,
  createReminderFromRoutine,
}: {
  settings: StepSettings;
  routineItems: StepRoutineItem[];
  logs: StepLog[];
  readOnly?: boolean;
  hasOura?: boolean;
  ouraTrackingHref?: string;
  /** Bilan quotidien : gardé pour compatibilité des appelants, plus affiché. */
  bilanHref?: string;
  /** Page d'installation de la synchro automatique. */
  syncHref?: string;
  syncStatus?: StepsSyncStatus | null;
  updateStepGoal?: (goal: number) => Promise<{ error?: string }>;
  addRoutineItem?: (label: string, timeLabel: string) => Promise<{ error?: string; id?: string }>;
  deleteRoutineItem?: (id: string) => Promise<{ error?: string }>;
  logSteps?: (logDate: string, stepsActual: number, completedItems: string[]) => Promise<{ error?: string }>;
  setManualStepsTotal?: (logDate: string, total: number) => Promise<{ error?: string }>;
  getTodayStepsLive?: () => Promise<{ steps: number | null; source: string | null; syncedAt: string | null }>;
  createReminderFromRoutine?: (label: string, time: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const locale = useLocale();
  const today = todayStr();
  const todayLog = logs.find((l) => l.log_date === today) ?? null;

  const toast = useToast();
  const [goal, setGoal] = useState(settings.daily_goal);
  const [items, setItems] = useState(routineItems);
  const [completed, setCompleted] = useState<Set<string>>(new Set(todayLog?.completed_items ?? []));
  const [sheet, setSheet] = useState<"goal" | "total" | "month" | "slot" | null>(null);
  const [draft, setDraft] = useState("");
  const [slot, setSlot] = useState({ label: "", time: "12:30", remind: true });
  const [picked, setPicked] = useState<string | null>(null);

  // Resynchronisation prop -> state (même piège que dans ClientNutritionView) :
  // ajustée pendant le rendu quand le serveur renvoie de nouvelles valeurs.
  const [prevProps, setPrevProps] = useState({ goal: settings.daily_goal, routineItems, logs });
  if (prevProps.goal !== settings.daily_goal || prevProps.routineItems !== routineItems || prevProps.logs !== logs) {
    setPrevProps({ goal: settings.daily_goal, routineItems, logs });
    if (prevProps.goal !== settings.daily_goal) setGoal(settings.daily_goal);
    if (prevProps.routineItems !== routineItems) setItems(routineItems);
    if (prevProps.logs !== logs) setCompleted(new Set(todayLog?.completed_items ?? []));
  }

  // ── Total du jour : base, synchro en direct, saisie rapide, podomètre ──
  // `live` reprend une synchro arrivée pendant que la page est ouverte (le
  // raccourci « à l'ouverture de l'appli » répond quelques secondes après
  // l'affichage), `manual` la dernière saisie rapide en attente du serveur.
  const [live, setLive] = useState<{ steps: number; source: string | null; syncedAt: string | null } | null>(null);
  const [manual, setManual] = useState<number | null>(null);
  const baseSteps = manual ?? live?.steps ?? todayLog?.steps_actual ?? 0;
  const completedRef = useRef(completed);
  const todayStepsRef = useRef(0);
  useEffect(() => {
    completedRef.current = completed;
  }, [completed]);

  const handlePedometerSync = useCallback(
    async (pedometerTotal: number) => {
      if (!logSteps) return;
      // Jamais un écrasement vers le bas : une synchro plus haute reste.
      const merged = Math.max(pedometerTotal, todayStepsRef.current);
      await logSteps(today, merged, [...completedRef.current]);
    },
    [logSteps, today]
  );
  const pedometer = usePedometer(todayLog?.steps_actual ?? 0, handlePedometerSync);
  const pedometerOn = pedometer.status === "active";
  const todaySteps = pedometerOn ? Math.max(baseSteps, pedometer.steps) : baseSteps;
  useEffect(() => {
    todayStepsRef.current = todaySteps;
  }, [todaySteps]);

  // Reprise silencieuse du podomètre (Android, pas de geste exigé).
  useEffect(() => {
    if (readOnly) return;
    let enabled = false;
    try {
      enabled = localStorage.getItem(PEDOMETER_ENABLED_KEY) === "1";
    } catch {
      // ignore
    }
    if (enabled && !pedometer.needsGesture) pedometer.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- volontairement au montage uniquement
  }, []);

  // Relecture du total en base : au montage, au retour sur l'appli, puis
  // toutes les 20 s pendant 2 min (le temps qu'une automatisation lancée à
  // l'ouverture de l'appli envoie ses pas).
  useEffect(() => {
    if (readOnly || !getTodayStepsLive) return;
    let alive = true;
    let ticks = 0;
    let timer: ReturnType<typeof setInterval> | null = null;
    async function pull() {
      const res = await getTodayStepsLive!().catch(() => null);
      if (!alive || !res || res.steps == null) return;
      setLive({ steps: res.steps, source: res.source, syncedAt: res.syncedAt });
      setManual(null);
    }
    function burst() {
      ticks = 0;
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        ticks++;
        if (ticks > 6 || document.visibilityState !== "visible") {
          if (timer) clearInterval(timer);
          timer = null;
          return;
        }
        pull();
      }, 20000);
    }
    const first = setTimeout(() => {
      pull();
      burst();
    }, 2500);
    function onVisible() {
      if (document.visibilityState === "visible") {
        pull();
        burst();
      }
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearTimeout(first);
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [readOnly, getTodayStepsLive]);

  // Horloge pour « il y a 5 min » (une fois par minute suffit).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const pct = Math.min(100, Math.round((todaySteps / Math.max(1, goal)) * 100));
  const remaining = Math.max(0, goal - todaySteps);
  const reached = goal > 0 && todaySteps >= goal;

  const weeks = useMemo(() => buildWeeks(logs, today, todaySteps, HEATMAP_WEEKS), [logs, today, todaySteps]);
  const thisWeek = weeks[weeks.length - 1];
  const pastCells = useMemo(() => weeks.flat().filter((c) => !c.future), [weeks]);
  const last7 = useMemo(() => pastCells.slice(-7), [pastCells]);
  // Un jour non noté n'est pas un jour à 0, et la journée d'aujourd'hui n'est pas finie.
  const avg7 = useMemo(() => averageSteps(logs, today, 7, 1) ?? 0, [logs, today]);
  const noted7 = useMemo(() => last7.filter((c) => c.steps > 0).length, [last7]);
  const met7 = useMemo(() => (goal > 0 ? last7.filter((c) => c.steps >= goal).length : 0), [last7, goal]);
  const bestDay = useMemo(() => pastCells.reduce((m, c) => Math.max(m, c.steps), 0), [pastCells]);
  const streaks = useMemo(() => computeStreaks(logs, goal, today, todaySteps), [logs, goal, today, todaySteps]);
  // ── Statut de la synchro ──────────────────────────────────────────────
  const autoSyncAt = live?.syncedAt ?? todayLog?.synced_at ?? null;
  const autoSource = live?.source ?? todayLog?.source ?? null;
  const shortcutActive = !!syncStatus?.hasToken && !!syncStatus.lastUsedAt;
  const lastShortcutAgo = ago(syncStatus?.lastUsedAt, now);
  const shortcutStale = shortcutActive && now - new Date(syncStatus!.lastUsedAt!).getTime() > 36 * 3600 * 1000;

  const sourceHint = shortcutStale
    ? `${t("Dernière synchro")} ${lastShortcutAgo}`
    : shortcutActive
      ? `${t("À jour")} ${(autoSource === "raccourci" || autoSource === "android" ? ago(autoSyncAt, now) : lastShortcutAgo) ?? ""}`
      : syncStatus?.hasToken ? t("Il reste à installer le raccourci") : t("Tes pas arrivent tout seuls");

  // ── Écritures : on affiche tout de suite, on revient en arrière si ça rate ──
  const [busy, setBusy] = useState(false);
  const canQuick = !readOnly && (!!setManualStepsTotal || !!logSteps);
  const failed = (msg?: string) => toast(t(msg ?? "Ça n'a pas marché, réessaie."), { error: true });

  async function writeTotal(total: number, withUndo = true) {
    const previous = todaySteps;
    const next = Math.max(0, Math.min(200000, Math.round(total)));
    if (next === previous) return;
    setManual(next);
    setBusy(true);
    const res = await safeAction(() => (setManualStepsTotal ? setManualStepsTotal(today, next) : logSteps!(today, next, [...completed])));
    setBusy(false);
    if (res.error) { setManual(null); failed(res.error); return; }
    if (withUndo) toast(`${nf(next)} ${t("pas aujourd'hui")}`, { actionLabel: t("Annuler"), onAction: () => { void writeTotal(previous, false); } });
  }

  async function saveGoal(next: number) {
    if (!updateStepGoal || !Number.isFinite(next) || next <= 0) return;
    const previous = goal;
    setGoal(next);
    setSheet(null);
    const res = await safeAction(() => updateStepGoal(next));
    if (res.error) { setGoal(previous); failed(res.error); }
  }

  async function addSlot(label: string, time: string, remind: boolean) {
    if (!addRoutineItem || !label.trim()) return;
    const res = await safeAction(() => addRoutineItem(label, time));
    if (res.error || !res.id) { failed(res.error); return; }
    setItems((prev) => [...prev, { id: res.id!, client_id: "", label: label.trim(), time_label: time || null, position: prev.length }]);
    setSheet(null);
    if (remind && createReminderFromRoutine) {
      const r = await safeAction(() => createReminderFromRoutine(label.trim(), time));
      if (r.error) failed(r.error);
      else toast(`${t("Rappel chaque jour à")} ${time}`);
    }
  }

  async function removeSlot(item: StepRoutineItem) {
    if (!deleteRoutineItem) return;
    const before = items;
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    const res = await safeAction(() => deleteRoutineItem(item.id));
    if (res.error) { setItems(before); failed(res.error); return; }
    toast(t("Supprimé."), { actionLabel: t("Annuler"), onAction: () => { void addSlot(item.label, item.time_label ?? "", false); } });
  }

  async function toggleCompleted(id: string) {
    const before = completed;
    const next = new Set(completed);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    navigator.vibrate?.(6);
    setCompleted(next);
    if (!logSteps) return;
    const res = await safeAction(() => logSteps(today, todaySteps, [...next]));
    if (res.error) { setCompleted(before); failed(res.error); }
  }

  const [hold, menu] = useHoldMenu<StepRoutineItem>((item) => ({
    title: item.label,
    actions: [
      createReminderFromRoutine && isClock(item.time_label) && {
        label: `${t("Me prévenir chaque jour à")} ${item.time_label}`, icon: Bell,
        run: () => { void safeAction(() => createReminderFromRoutine(item.label, item.time_label!)).then((r) => (r.error ? failed(r.error) : toast(`${t("Rappel chaque jour à")} ${item.time_label}`))); },
      },
      deleteRoutineItem && { label: t("Supprimer"), icon: Trash2, danger: true, run: () => { void removeSlot(item); } },
    ],
  }));

  const shown = thisWeek.find((c) => c.date === picked && !c.future);
  const canEditRoutine = !readOnly && !!addRoutineItem;

  return (
    <div data-hue="pas" className="ep-stack">
      <section aria-label={t("Pas d'aujourd'hui")}>
        <div className="ep-big" aria-live="polite">
          <strong>{nf(todaySteps)}</strong>
          {!readOnly && updateStepGoal
            ? <button type="button" className="ep-big-sub" onClick={() => { setDraft(String(goal)); setSheet("goal"); }}>{t("sur")} {nf(goal)}</button>
            : <span>{t("sur")} {nf(goal)}</span>}
        </div>
        <div className="ep-sleep-bar" style={{ margin: "14px auto 10px", maxWidth: 420, height: 8 }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("Progression vers l'objectif")}><i style={{ width: `${pct}%` }} /></div>
        <p className="ep-sleep-note">
          {reached
            ? streaks.current > 1 ? <span className="ep-sleep-streak"><Flame size={15} aria-hidden /> {streaks.current} {t("jours de suite")}</span> : t("C'est fait pour aujourd'hui")
            : todaySteps === 0 ? null
              : remaining <= WALK_MAX_MINUTES * STEPS_PER_MINUTE
                ? `${t("Encore")} ${Math.max(1, Math.round(remaining / STEPS_PER_MINUTE))} ${t("min de marche")}`
                : `${t("Encore")} ${nf(remaining)} ${t("pas")}`}
        </p>
      </section>

      {canQuick && (
        <div className="ep-steps-add" role="group" aria-label={t("Ajouter des pas à la main")}>
          {[500, 1000, 2000].map((n) => <button key={n} type="button" className="ep-chip" disabled={busy} onClick={() => writeTotal(todaySteps + n)}>+{nf(n)}</button>)}
          <button type="button" className="ep-chip" disabled={busy} onClick={() => { setDraft(""); setSheet("total"); }}>{t("Total")}</button>
        </div>
      )}

      <section className="ep-sec" aria-label={t("Cette semaine")}>
        <div className="ep-sec-head">
          <h2>{t("Cette semaine")}</h2>
          <button type="button" onClick={() => setSheet("month")}>{HEATMAP_WEEKS} {t("semaines")}</button>
        </div>
        <div className="ep-bars" style={{ marginTop: 6 }}>
          {thisWeek.map((c, i) => (
            <div key={c.date} data-today={c.isToday || undefined}>
              <button type="button" disabled={c.future} aria-pressed={picked === c.date} aria-label={`${dayName(c.date, locale)}, ${nf(c.steps)} ${t("pas")}`} onClick={() => setPicked(picked === c.date ? null : c.date)}>
                <i><b style={{ height: `${c.future || c.steps <= 0 ? 0 : Math.max(6, Math.min(100, (c.steps / Math.max(1, goal)) * 100))}%` }} data-part={c.steps < goal || undefined} /></i>
              </button>
              <span>{weekLetters(locale)[i]}</span>
            </div>
          ))}
        </div>
        {(shown || avg7 > 0) && (
          <p className="ep-sleep-note" style={{ marginTop: 14 }}>
            {shown ? `${dayName(shown.date, locale)}, ${nf(shown.steps)} ${t("pas")}` : `${nf(avg7)} ${t("pas par jour en moyenne")}`}
          </p>
        )}
      </section>

      {(items.length > 0 || canEditRoutine) && (
        <section className="ep-sec">
          <div className="ep-sec-head">
            <h2>{t("Mes moments pour marcher")}</h2>
            {canEditRoutine && <button type="button" aria-label={t("Ajouter un moment")} onClick={() => { setSlot({ label: "", time: "12:30", remind: true }); setSheet("slot"); }}><Plus size={22} aria-hidden /></button>}
          </div>
          {items.length > 0
            ? <div className="ep-group">
                {items.map((item) => {
                  const done = completed.has(item.id);
                  const text = <span className="ep-group-text"><strong>{item.label}</strong>{item.time_label && <small>{item.time_label}</small>}</span>;
                  return readOnly
                    ? <div key={item.id} className="ep-group-row" data-done={done || undefined}>{text}{done && <Check size={20} aria-hidden />}</div>
                    : <button key={item.id} type="button" className="ep-check-row" aria-pressed={done} {...hold(item)} onClick={() => toggleCompleted(item.id)}>{text}<i aria-hidden>{done && <Check size={16} strokeWidth={2.6} />}</i></button>;
                })}
              </div>
            : <Note>{t("Après le déjeuner, en rentrant du boulot. 10 minutes, ça fait déjà 1 000 pas.")}</Note>}
        </section>
      )}

      {!readOnly && (
        <section className="ep-sec">
          <Group title={t("D'où viennent tes pas")}>
            {syncHref && <LinkRow href={syncHref} icon={Smartphone} title={t("Mon téléphone")} hint={sourceHint} side={shortcutActive ? undefined : t("Relier")} />}
            <LinkRow href={ouraTrackingHref} icon={Watch} title={t("Bague Oura")} hint={hasOura ? t("Tes pas d'hier arrivent chaque matin") : undefined} side={hasOura ? undefined : t("Relier")} />
            {logSteps && pedometer.status !== "unsupported" && (
              <SwitchRow icon={Activity} title={t("Compter ici")} hint={pedometer.error ?? (pedometer.status === "denied" ? t("Mouvement refusé sur cet appareil.") : t("Tant que cette page reste ouverte"))} on={pedometerOn} onChange={(on) => { if (on) void pedometer.start(); else pedometer.stop(); }} />
            )}
          </Group>
        </section>
      )}

      {menu}

      {sheet === "month" && (
        <Sheet label={t("4 semaines")} onClose={() => setSheet(null)}>
          <h2 className="ep-sheet-title" style={{ marginBottom: 18, paddingRight: 52 }}>{HEATMAP_WEEKS} {t("semaines")}</h2>
          <div data-hue="pas">
            <div className="ep-steps-month">
              {weekLetters(locale).map((d, i) => <span key={i}>{d}</span>)}
              {weeks.flat().map((c) => <i key={c.date} title={c.future ? undefined : `${dayName(c.date, locale)}, ${nf(c.steps)} ${t("pas")}`} data-today={c.isToday || undefined} style={{ background: cellColor(c.steps, goal, c.future) }} />)}
            </div>
            <Figures items={[{ value: noted7 > 0 ? `${met7}/${noted7}` : "0", label: t("jours tenus") }, { value: nf(bestDay), label: t("record") }, { value: String(streaks.best), label: t("jours de suite") }]} />
          </div>
        </Sheet>
      )}

      {sheet === "goal" && (
        <Sheet label={t("Objectif de pas")} onClose={() => setSheet(null)} footer={<button type="button" className="ep-btn-primary" onClick={() => saveGoal(parseInt(draft.replace(/\D/g, ""), 10))}>{t("Enregistrer")}</button>}>
          <div className="ep-form" style={{ paddingTop: 16 }}>
            <label className="ep-amount"><input data-big value={draft} onChange={(e) => setDraft(e.target.value)} inputMode="numeric" aria-label={t("Objectif de pas")} /><span>{t("pas")}</span></label>
            <div className="ep-chips" data-wrap>{GOALS.map((g) => <button key={g} type="button" className="ep-chip ep-chip-field" aria-pressed={draft === String(g)} onClick={() => setDraft(String(g))}>{nf(g)}</button>)}</div>
          </div>
        </Sheet>
      )}

      {sheet === "total" && (
        <Sheet label={t("Total de pas aujourd'hui")} onClose={() => setSheet(null)} footer={<button type="button" className="ep-btn-primary" disabled={!/\d/.test(draft)} onClick={() => { setSheet(null); void writeTotal(parseInt(draft.replace(/\D/g, ""), 10)); }}>{t("Enregistrer")}</button>}>
          <label className="ep-amount" style={{ paddingTop: 26 }}><input data-big autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} inputMode="numeric" placeholder={nf(todaySteps)} aria-label={t("Total de pas aujourd'hui")} /><span>{t("pas")}</span></label>
        </Sheet>
      )}

      {sheet === "slot" && (
        <Sheet label={t("Un moment pour marcher")} onClose={() => setSheet(null)} footer={<button type="button" className="ep-btn-primary" disabled={!slot.label.trim()} onClick={() => addSlot(slot.label, slot.time, slot.remind)}>{t("Ajouter")}</button>}>
          <div className="ep-form" style={{ paddingTop: 16 }}>
            <input className="ep-input" autoFocus value={slot.label} maxLength={80} onChange={(e) => setSlot({ ...slot, label: e.target.value })} placeholder={t("Après le déjeuner")} aria-label={t("Un moment pour marcher")} />
            <div className="ep-group ep-settings">
              <div className="ep-group-row"><span className="ep-group-text"><strong>{t("À")}</strong></span><TimeField value={slot.time} onChange={(time) => setSlot({ ...slot, time })} label={t("Heure")} /></div>
              {createReminderFromRoutine && <SwitchRow icon={Bell} title={t("Me prévenir chaque jour")} on={slot.remind} onChange={(remind) => setSlot({ ...slot, remind })} />}
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
