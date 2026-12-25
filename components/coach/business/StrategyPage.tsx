"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Copy, Crosshair, Handshake, LayoutGrid, Minus, Mountain, Pencil, Plus, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import Figures from "@/components/ui/Figures";
import FoodFlame from "@/components/nutrition/FoodFlame";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { safeAction } from "@/lib/safe-action";
import { HABITS, bumpHabit, habitValue, isDayRespected, type HabitKey, type NonNegotiablesDay } from "@/lib/business-habits";
import { foodFlame } from "@/lib/food-streak";
import { formatIsoFr } from "@/lib/roadmap-weeks";
import { eurRound } from "@/lib/finance-format";
import { BUSINESS_CHECKLIST } from "@/lib/coach-business";
import { CANVAS_BLOCKS, type BusinessCanvas } from "@/lib/coach-business-canvas-shared";
import type { WeeklyBusinessStats } from "@/lib/business-non-negotiables";
import type { BusinessGoal } from "@/lib/coach-business-goals";
import type { NetworkContact } from "@/lib/coach-network";
import { upsertNonNegotiablesDay } from "@/app/dashboard/coach/business/habit-actions";
import { deleteBusinessGoal, saveBusinessGoal, setGoalStatus } from "@/app/dashboard/coach/business/goals-actions";
import BusinessCanvasEditor from "@/components/coach/BusinessCanvasEditor";
import BrandSheet from "./BrandSheet";
import ContactsSheet from "./ContactsSheet";
import GoalSheet from "./GoalSheet";
import VisionSheet, { type RoadmapMilestone, type Visions } from "./VisionSheet";
import { frNumber } from "@/lib/fr-number";

type Open = { kind: "goal"; goal: BusinessGoal | null } | { kind: "vision" | "canvas" | "contacts" | "brand" } | null;

/** Stratégie : la journée du coach, sa semaine et ses objectifs. Le long terme s'ouvre dans une fiche. */
export default function StrategyPage({ day, otherDays, week, goals: firstGoals, clients, profit, visions: firstVisions, milestones: firstMilestones, canvas: firstCanvas, contacts: firstContacts, checklist }: {
  day: NonNegotiablesDay;
  /** Les autres jours où il a fait au moins un geste. */
  otherDays: string[];
  week: WeeklyBusinessStats;
  goals: BusinessGoal[];
  clients: number;
  profit: number;
  visions: Visions;
  milestones: RoadmapMilestone[];
  canvas: BusinessCanvas | null;
  contacts: NetworkContact[];
  checklist: string[];
}) {
  const t = useT();
  const toast = useToast();
  const [log, setLog] = useState(day);
  const [goals, setGoals] = useState(firstGoals);
  const [visions, setVisions] = useState(firstVisions);
  const [milestones, setMilestones] = useState(firstMilestones);
  const [canvas, setCanvas] = useState(firstCanvas);
  const [contacts, setContacts] = useState(firstContacts);
  const [done, setDone] = useState(checklist);
  const [open, setOpen] = useState<Open>(null);
  const flame = foodFlame(isDayRespected(log) ? [...otherDays, log.logDate] : otherDays, log.logDate);

  // Plusieurs appuis de suite sur + ne font qu'un envoi.
  const pending = useRef<NonNegotiablesDay | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const send = useCallback(() => {
    clearTimeout(timer.current);
    const next = pending.current;
    pending.current = null;
    if (!next) return;
    void safeAction(() => upsertNonNegotiablesDay(next)).then((r) => { if (r.error) toast(t(r.error), { error: true }); });
  }, [t, toast]);
  useEffect(() => {
    addEventListener("pagehide", send);
    return () => { removeEventListener("pagehide", send); send(); };
  }, [send]);

  function bump(key: HabitKey, dir: 1 | -1) {
    const next = bumpHabit(log, key, dir);
    setLog(next);
    pending.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(send, 700);
  }

  const valueOf = (g: BusinessGoal) => (g.metric_type === "clients_actifs" ? clients : g.metric_type === "revenu_mois" ? profit : g.manual_current_value);
  const show = (g: BusinessGoal, n: number) => (g.metric_type === "revenu_mois" ? eurRound(n) : frNumber(n));
  const keep = (g: BusinessGoal) => setGoals((prev) => (prev.some((x) => x.id === g.id) ? prev.map((x) => (x.id === g.id ? g : x)) : [g, ...prev]));

  async function setStatus(g: BusinessGoal, status: BusinessGoal["status"]) {
    keep({ ...g, status });
    const r = await safeAction(() => setGoalStatus(g.id, status));
    if (r.error) { keep(g); toast(t(r.error), { error: true }); }
  }

  async function remove(g: BusinessGoal) {
    setGoals((prev) => prev.filter((x) => x.id !== g.id));
    const r = await safeAction(() => deleteBusinessGoal(g.id));
    if (r.error) { keep(g); toast(t(r.error), { error: true }); return; }
    toast(t("Objectif supprimé"), {
      actionLabel: t("Annuler"),
      onAction: () => void safeAction(() => saveBusinessGoal({ title: g.title, metric_type: g.metric_type, unit: g.unit, target_value: g.target_value, target_date: g.target_date, current: g.manual_current_value })).then((back) => {
        if (back.id) keep({ ...g, id: back.id, status: "active" });
        else toast(t(back.error ?? "Ça n'a pas marché, réessaie."), { error: true });
      }),
    });
  }

  const [hold, menu] = useHoldMenu((g: BusinessGoal) => ({
    title: g.title,
    actions: [
      { label: t("Modifier"), icon: Pencil, run: () => setOpen({ kind: "goal", goal: g }) },
      g.status === "active"
        ? { label: t("Atteint"), icon: Check, run: () => void setStatus(g, "done") }
        : { label: t("Reprendre"), icon: RotateCcw, run: () => void setStatus(g, "active") },
      { label: t("Copier"), icon: Copy, run: () => { void navigator.clipboard.writeText(`${t(g.title)} : ${show(g, valueOf(g))} / ${show(g, g.target_value)}`).then(() => toast(t("Copié"))); } },
      { label: t("Supprimer"), icon: Trash2, danger: true, run: () => void remove(g) },
    ],
  }));

  const sorted = [...goals].sort((a, b) => Number(a.status !== "active") - Number(b.status !== "active"));
  const filled = CANVAS_BLOCKS.filter((b) => canvas?.[b.key]?.trim()).length;
  const long = [
    { kind: "vision" as const, icon: Mountain, label: "Vision", side: milestones.length ? `${milestones.filter((m) => m.done).length} ${t("sur")} ${milestones.length}` : "" },
    { kind: "canvas" as const, icon: LayoutGrid, label: "Modèle économique", side: `${filled} ${t("sur")} ${CANVAS_BLOCKS.length}` },
    { kind: "brand" as const, icon: ShieldCheck, label: "Une activité solide", side: `${done.length} ${t("sur")} ${BUSINESS_CHECKLIST.length}` },
    { kind: "contacts" as const, icon: Handshake, label: "Contacts", side: contacts.length ? String(contacts.length) : "" },
  ];

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Stratégie")}</h1>

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Aujourd'hui")}</h2><FoodFlame flame={flame} label="jours d'affilée" store="ep-flame-business" /></div>
        <div className="ep-group">
          {HABITS.map((h) => {
            const n = habitValue(log, h.key);
            return (
              <div key={h.key} className="ep-group-row ep-habit" data-on={n > 0 || undefined}>
                <span className="ep-group-text"><strong>{t(h.label)}</strong>{n > 0 && <small>{n} {t(n > 1 ? h.many : h.one)}</small>}</span>
                {n > 0 && <button type="button" aria-label={`${t(h.label)}, ${t("moins")}`} onClick={() => bump(h.key, -1)}><Minus size={18} aria-hidden /></button>}
                <button type="button" data-add aria-label={`${t(h.label)}, ${t("plus")}`} disabled={n >= h.max} onClick={() => bump(h.key, 1)}><Plus size={18} aria-hidden /></button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Ces 7 derniers jours")}</h2></div>
        <Figures items={[
          { value: String(week.published), label: t(week.published > 1 ? "publiés" : "publié") },
          ...(week.leads !== null ? [{ value: String(week.leads), label: t(week.leads > 1 ? "leads" : "lead") }] : []),
          { value: String(week.calls), label: t(week.calls > 1 ? "appels" : "appel") },
          { value: String(week.sales), label: t(week.sales > 1 ? "ventes" : "vente") },
        ]} />
      </section>

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Objectifs")}</h2>{goals.length > 0 && <button type="button" onClick={() => setOpen({ kind: "goal", goal: null })}>{t("Ajouter")}</button>}</div>
        <div className="ep-group">
          {goals.length === 0 && (
            <button type="button" className="ep-group-row" onClick={() => setOpen({ kind: "goal", goal: null })}>
              <Plus size={20} className="ep-group-icon" aria-hidden /><span className="ep-group-text"><strong>{t("Fixer un objectif")}</strong></span>
            </button>
          )}
          {sorted.map((g) => {
            const n = valueOf(g);
            return (
              <button key={g.id} type="button" className="ep-group-row ep-biz-goal" data-done={g.status !== "active" || undefined} {...hold(g)} onClick={() => setOpen({ kind: "goal", goal: g })}>
                <span className="ep-group-text">
                  <strong>{t(g.title)}</strong>
                  {g.status === "active" && <span className="ep-meter"><i style={{ width: `${Math.min(100, Math.max(0, (n / g.target_value) * 100))}%` }} /></span>}
                  {g.target_date && g.status === "active" && <small>{t("Pour le")} {formatIsoFr(g.target_date, { day: "numeric", month: "long", year: "numeric" })}</small>}
                </span>
                <span className="ep-group-side"><b>{show(g, n)}</b> / {show(g, g.target_value)}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Le long terme")}</h2></div>
        <div className="ep-group">
          <Link href="/dashboard/coach/positionnement" className="ep-group-row">
            <Crosshair size={20} strokeWidth={1.7} className="ep-group-icon" aria-hidden />
            <span className="ep-group-text"><strong>{t("Ma niche")}</strong></span>
            <ChevronRight size={18} className="ep-group-side" aria-hidden />
          </Link>
          {long.map((r) => (
            <button key={r.kind} type="button" className="ep-group-row" onClick={() => setOpen({ kind: r.kind })}>
              <r.icon size={20} strokeWidth={1.7} className="ep-group-icon" aria-hidden />
              <span className="ep-group-text"><strong>{t(r.label)}</strong></span>
              <span className="ep-group-side">{r.side}</span>
              <ChevronRight size={18} className="ep-group-side" aria-hidden />
            </button>
          ))}
        </div>
      </section>

      {menu}
      {open?.kind === "goal" && <GoalSheet goal={open.goal} onClose={() => setOpen(null)} onSaved={keep} onDelete={(g) => void remove(g)} />}
      {open?.kind === "vision" && <VisionSheet visions={visions} onVisions={setVisions} milestones={milestones} onMilestones={setMilestones} onClose={() => setOpen(null)} />}
      {open?.kind === "contacts" && <ContactsSheet contacts={contacts} onContacts={setContacts} onClose={() => setOpen(null)} />}
      {open?.kind === "brand" && <BrandSheet done={done} onDone={setDone} onClose={() => setOpen(null)} />}
      {open?.kind === "canvas" && (
        <Sheet label={t("Modèle économique")} onClose={() => setOpen(null)}>
          <h2 className="ep-sheet-title" style={{ marginBottom: 18 }}>{t("Modèle économique")}</h2>
          <BusinessCanvasEditor canvas={canvas} onChange={(key, text) => setCanvas((prev) => ({ ...(prev ?? ({ coach_id: "", updated_at: "" } as BusinessCanvas)), [key]: text }))} />
        </Sheet>
      )}
    </div>
  );
}
