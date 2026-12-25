"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { MODE_LABELS } from "@/lib/diet-labels";
import DateField from "@/components/ui/DateField";
import Fab from "@/components/ui/Fab";
import Sheet from "@/components/ui/Sheet";
import DietBuilder from "@/components/diet-builder/DietBuilder";
import { safeAction } from "@/lib/safe-action";
import { todayInParis } from "@/lib/dates";
import type { ProgramTemplateWithDays } from "@/utils/program-templates";
import type { DietPlanTemplateWithMeals } from "@/utils/diet-templates";
import type { RoadmapTemplateWithDetails } from "@/utils/roadmap-templates";
import type { Food, DietMode, DietStructure } from "@/utils/nutrition";
import type { DietPlanMealInput } from "@/app/dashboard/coach/clients/[id]/nutrition/diet-plan-actions";

// Les modèles du coach : une liste par sujet. On touche pour voir ce qu'il y a
// dedans et le donner à des clients, appui long pour modifier ou supprimer.

type Client = { id: string; full_name: string | null };
type Applied = Promise<{ error?: string; appliedCount?: number }>;
type Tab = "programme" | "diet" | "roadmap";
type Item = { kind: Tab; id: string; name: string; hint: string; edit?: string; parts: { title: string; lines: { label: string; side?: string }[] }[] };

const HOME = "/dashboard/coach/programmation";
const many = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export default function ProgrammationHub({
  programTemplates, dietTemplates, roadmapTemplates, foods, clients,
  deleteProgramTemplate, applyProgramTemplate, createDietTemplate, deleteDietTemplate, applyDietTemplate, deleteRoadmapTemplate, applyRoadmapTemplate, bulkAdjustCalories,
}: {
  programTemplates: ProgramTemplateWithDays[];
  dietTemplates: DietPlanTemplateWithMeals[];
  roadmapTemplates: RoadmapTemplateWithDetails[];
  foods: Food[];
  clients: Client[];
  deleteProgramTemplate: (templateId: string) => Promise<{ error?: string }>;
  applyProgramTemplate: (templateId: string, clientIds: string[]) => Applied;
  createDietTemplate: (name: string, mode: DietMode, meals: DietPlanMealInput[], structure?: DietStructure, objective?: string) => Promise<{ error?: string; id?: string }>;
  deleteDietTemplate: (templateId: string) => Promise<{ error?: string }>;
  applyDietTemplate: (templateId: string, clientIds: string[]) => Applied;
  deleteRoadmapTemplate: (templateId: string) => Promise<{ error?: string }>;
  applyRoadmapTemplate: (templateId: string, clientIds: string[], startDate: string) => Applied;
  /** Décale l'objectif calorique de plusieurs clients à la fois. */
  bulkAdjustCalories: (clientIds: string[], deltaKcal: number) => Applied;
}) {
  const t = useT();
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("programme");
  const [seen, setSeen] = useState<Item | null>(null);
  const [giving, setGiving] = useState<Item | "kcal" | null>(null);
  const [building, setBuilding] = useState(false);

  const items: Record<Tab, Item[]> = {
    programme: programTemplates.map((p) => ({
      kind: "programme", id: p.id, name: p.name, edit: `${HOME}/programmes/${p.id}/edit`,
      hint: [many(p.days.length, t("séance")), p.objective].filter(Boolean).join(", "),
      parts: p.days.map((d) => ({ title: d.day_label, lines: d.exercises.map((e) => ({ label: e.name, side: [e.sets, e.reps].filter(Boolean).join(" × ") })) })),
    })),
    diet: dietTemplates.map((d) => {
      const slots = new Map<string, { label: string; side: string }[]>();
      for (const m of d.diet_plan_template_meals) slots.set(m.meal_slot, [...(slots.get(m.meal_slot) ?? []), { label: m.foods?.name ?? foods.find((f) => f.id === m.food_id)?.name ?? t("Aliment"), side: `${m.quantity_g} g` }]);
      return { kind: "diet" as const, id: d.id, name: d.name, hint: [t(MODE_LABELS[d.mode]), slots.size ? `${slots.size} ${t("repas")}` : ""].filter(Boolean).join(", "), parts: [...slots].map(([title, lines]) => ({ title, lines })) };
    }),
    roadmap: roadmapTemplates.map((r) => ({
      kind: "roadmap", id: r.id, name: r.name, edit: `${HOME}/roadmap/${r.id}/edit`,
      hint: [r.duration_weeks ? many(r.duration_weeks, t("semaine")) : "", r.objective].filter(Boolean).join(", "),
      parts: [
        { title: t("Phases"), lines: r.phases.map((p) => ({ label: p.label, side: p.end_week_offset - p.start_week_offset > 1 ? `${t("Semaines")} ${p.start_week_offset + 1} ${t("à")} ${p.end_week_offset}` : `${t("Semaine")} ${p.start_week_offset + 1}` })) },
        { title: t("Objectifs"), lines: r.milestones.map((m) => ({ label: m.label, side: `${t("Semaine")} ${Math.max(1, m.week_offset)}` })) },
      ].filter((p) => p.lines.length > 0),
    })),
  };

  async function remove(item: Item) {
    if (!(await confirm("Supprimer ce modèle ? Ce que tu as déjà donné à tes clients ne change pas."))) return;
    const drop = { programme: deleteProgramTemplate, diet: deleteDietTemplate, roadmap: deleteRoadmapTemplate }[item.kind];
    const r = await safeAction(() => drop(item.id));
    if (r.error) toast(t(r.error), { error: true });
    else { setSeen(null); router.refresh(); }
  }

  const [hold, menu] = useHoldMenu<Item>((item) => ({
    title: item.name,
    actions: [
      { label: t("Donner à des clients"), icon: Send, run: () => setGiving(item) },
      !!item.edit && { label: t("Modifier"), icon: Pencil, run: () => router.push(item.edit!) },
      { label: t("Supprimer"), icon: Trash2, danger: true, run: () => { void remove(item); } },
    ],
  }));

  const list = items[tab];
  const create = () => (tab === "diet" ? setBuilding(true) : router.push(`${HOME}/${tab === "programme" ? "programmes" : "roadmap"}/new`));

  return (
    <div className="ep-stack">
      <div className="ep-seg" role="tablist" aria-label={t("Modèles")}>
        {([["programme", t("Programmes")], ["diet", t("Diètes")], ["roadmap", t("Road maps")]] as [Tab, string][]).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>{label}{items[key].length > 0 && <small>{items[key].length}</small>}</button>
        ))}
      </div>

      {list.length === 0
        ? <p className="ep-group-empty" style={{ textAlign: "center", padding: "56px 24px" }}>{t("Un modèle se crée une fois, puis se donne à qui tu veux.")}</p>
        : (
          <div className="ep-group ep-plain">
            {list.map((item) => (
              <button key={item.id} type="button" className="ep-group-row" {...hold(item)} onClick={() => setSeen(item)}>
                <span className="ep-group-text"><strong>{item.name}</strong>{item.hint && <small>{item.hint}</small>}</span>
                <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
              </button>
            ))}
          </div>
        )}

      {tab === "diet" && clients.length > 0 && <button type="button" className="ep-btn-secondary" style={{ alignSelf: "center" }} onClick={() => setGiving("kcal")}>{t("Changer les calories de plusieurs clients")}</button>}

      {!building && <Fab label={t("Nouveau modèle")} onClick={create}><Plus size={24} aria-hidden /></Fab>}
      {menu}

      {/* Le même espace que la diète d'un client : un modèle se construit pareil. */}
      {building && (
        <DietBuilder
          template
          clientName={t("modèle")}
          foods={foods}
          onClose={() => setBuilding(false)}
          onCreate={async (name, mode, meals, structure, objective) => ({ error: (await createDietTemplate(name, mode, meals, structure, objective)).error })}
        />
      )}

      {seen && (
        <Sheet label={seen.name} onClose={() => setSeen(null)} footer={<button type="button" className="ep-btn-primary" onClick={() => { setGiving(seen); setSeen(null); }}>{t("Donner à des clients")}</button>}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{seen.name}</h2>
          {seen.parts.map((p, i) => (
            <section key={i} style={{ marginTop: 22 }}>
              <div className="ep-sec-head"><h2>{p.title}</h2></div>
              <dl className="ep-kv">{p.lines.map((l, j) => <div key={j}><dt>{l.label}</dt><dd>{l.side}</dd></div>)}</dl>
            </section>
          ))}
          {seen.parts.length === 0 && <p className="ep-group-empty" style={{ paddingInline: 0 }}>{t("Rien de prérempli, tout se règle ensuite.")}</p>}
        </Sheet>
      )}

      {giving && (
        <GiveSheet
          title={giving === "kcal" ? t("Changer les calories") : giving.name}
          clients={clients}
          ask={giving === "kcal" ? "kcal" : giving.kind === "roadmap" ? "date" : null}
          onClose={() => setGiving(null)}
          onGive={(ids, kcal, date) => {
            if (giving === "kcal") return bulkAdjustCalories(ids, kcal);
            if (giving.kind === "roadmap") return applyRoadmapTemplate(giving.id, ids, date);
            return giving.kind === "diet" ? applyDietTemplate(giving.id, ids) : applyProgramTemplate(giving.id, ids);
          }}
        />
      )}
    </div>
  );
}

/** À qui, et la seule chose à préciser : l'écart de calories ou le jour de départ. */
function GiveSheet({ title, clients, ask, onGive, onClose }: { title: string; clients: Client[]; ask: "kcal" | "date" | null; onGive: (ids: string[], kcal: number, date: string) => Applied; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const [ids, setIds] = useState<string[]>([]);
  const [kcal, setKcal] = useState(100);
  const [date, setDate] = useState(todayInParis);
  const [busy, setBusy] = useState(false);
  async function give() {
    setBusy(true);
    const r = await safeAction(() => onGive(ids, kcal, date));
    setBusy(false);
    if (r.error) { toast(t(r.error), { error: true }); return; }
    onClose();
    toast(`${t("C'est fait pour")} ${many(r.appliedCount ?? ids.length, t("client"))}`);
  }
  return (
    <Sheet label={title} onClose={onClose} footer={<button type="button" className="ep-btn-primary" disabled={busy || ids.length === 0 || (ask === "kcal" && kcal === 0)} onClick={give}>{ids.length ? `${ask === "kcal" ? t("Changer pour") : t("Donner à")} ${many(ids.length, t("client"))}` : t("Choisis à qui")}</button>}>
      <h2 className="ep-sheet-title" style={{ paddingRight: 52, marginBottom: 14 }}>{title}</h2>
      {ask === "kcal" && (
        <div className="ep-chips" data-wrap style={{ marginBottom: 10 }}>
          {[-300, -200, -100, 100, 200, 300].map((n) => <button key={n} type="button" className="ep-chip ep-chip-field" aria-pressed={kcal === n} onClick={() => setKcal(n)}>{n > 0 ? `+${n}` : n}</button>)}
        </div>
      )}
      {ask === "date" && <div className="ep-give-date"><span>{t("Ça commence le")}</span><DateField value={date} onChange={setDate} label={t("Jour de départ")} /></div>}
      {clients.length === 0
        ? <p className="ep-group-empty" style={{ paddingInline: 0 }}>{t("Personne à qui le donner pour l'instant.")}</p>
        : clients.map((c) => {
          const on = ids.includes(c.id);
          return <button key={c.id} type="button" className="ep-check-row" style={{ paddingInline: 2 }} aria-pressed={on} onClick={() => setIds(on ? ids.filter((x) => x !== c.id) : [...ids, c.id])}><strong>{c.full_name ?? t("Client")}</strong><i aria-hidden>{on && <Check size={16} strokeWidth={2.6} />}</i></button>;
        })}
    </Sheet>
  );
}
