"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Pencil,
  Send,
  Dumbbell,
  UtensilsCrossed,
  ChevronDown,
  ChevronUp,
  CalendarDays,
  Map,
  Target,
  SlidersHorizontal,
} from "lucide-react";
import type { ProgramTemplateWithDays } from "@/utils/program-templates";
import type { DietPlanTemplateWithMeals } from "@/utils/diet-templates";
import type { RoadmapTemplateWithDetails } from "@/utils/roadmap-templates";
import type { Food, DietMode, DietStructure } from "@/utils/nutrition";
import type { DietPlanMealInput } from "@/app/dashboard/coach/clients/[id]/nutrition/diet-plan-actions";
import { MODE_LABELS } from "@/components/ui/DietPlanManager";
import DietBuilder from "@/components/diet-builder/DietBuilder";
import ApplyTemplateModal, { type ApplyTemplateClient } from "@/components/ui/ApplyTemplateModal";
import BulkCalorieAdjustModal from "@/components/ui/BulkCalorieAdjustModal";
import { PHASE_COLORS } from "@/lib/roadmap-colors";
import { useConfirm } from "@/components/ui/ConfirmDialogProvider";

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

interface Props {
  programTemplates: ProgramTemplateWithDays[];
  dietTemplates: DietPlanTemplateWithMeals[];
  roadmapTemplates: RoadmapTemplateWithDetails[];
  foods: Food[];
  clients: ApplyTemplateClient[];
  deleteProgramTemplate: (templateId: string) => Promise<{ error?: string }>;
  applyProgramTemplate: (
    templateId: string,
    clientIds: string[],
    nameOverride?: string
  ) => Promise<{ error?: string; appliedCount?: number }>;
  createDietTemplate: (
    name: string,
    mode: DietMode,
    meals: DietPlanMealInput[],
    structure?: DietStructure,
    objective?: string,
    notes?: string
  ) => Promise<{ error?: string; id?: string }>;
  deleteDietTemplate: (templateId: string) => Promise<{ error?: string }>;
  applyDietTemplate: (
    templateId: string,
    clientIds: string[],
    nameOverride?: string
  ) => Promise<{ error?: string; appliedCount?: number }>;
  deleteRoadmapTemplate: (templateId: string) => Promise<{ error?: string }>;
  applyRoadmapTemplate: (
    templateId: string,
    clientIds: string[],
    startDate: string
  ) => Promise<{ error?: string; appliedCount?: number }>;
  /** Item 11 (actions groupées) : décale l'objectif calorique de plusieurs clients à la fois. */
  bulkAdjustCalories: (
    clientIds: string[],
    deltaKcal: number
  ) => Promise<{ error?: string; appliedCount?: number }>;
}

type Tab = "programmes" | "diet" | "roadmap";

export default function ProgrammationHub({
  programTemplates,
  dietTemplates,
  roadmapTemplates,
  foods,
  clients,
  deleteProgramTemplate,
  applyProgramTemplate,
  createDietTemplate,
  deleteDietTemplate,
  applyDietTemplate,
  deleteRoadmapTemplate,
  applyRoadmapTemplate,
  bulkAdjustCalories,
}: Props) {
  const tr = useT();
  const [tab, setTab] = useState<Tab>("programmes");
  const [showBulkCalorie, setShowBulkCalorie] = useState(false);
  // startDate n'existe que pour une application de road map : les décalages
  // en semaines du modèle se convertissent en dates réelles à partir de
  // cette date (aujourd'hui par défaut, modifiable avant d'appliquer).
  const [applyTarget, setApplyTarget] = useState<
    { kind: "programme" | "diet"; id: string; name: string } | { kind: "roadmap"; id: string; name: string; startDate: string } | null
  >(null);
  const [showDietBuilder, setShowDietBuilder] = useState(false);

  const tabs: { key: Tab; label: string; icon: React.ElementType; count: number }[] = [
    { key: "programmes", label: tr("Programmes"), icon: Dumbbell, count: programTemplates.length },
    { key: "diet", label: tr("Diètes"), icon: UtensilsCrossed, count: dietTemplates.length },
    { key: "roadmap", label: tr("Road Map"), icon: Map, count: roadmapTemplates.length },
  ];

  return (
    <div>
      <div className="flex gap-1 mb-6 border-b border-(--ep-line)/20 overflow-x-auto">
        {tabs.map(({ key, label, icon: Icon, count }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold uppercase tracking-widest transition-colors rounded-t-lg -mb-px whitespace-nowrap ${
              tab === key ? "text-(--ep-accent) border-b-2 border-(--ep-accent)" : "text-(--ep-muted) hover:text-(--ep-ink)/70"
            }`}
          >
            <Icon size={13} />
            {label}
            <span className="text-[11px] opacity-50">{count}</span>
          </button>
        ))}
      </div>

      {tab === "programmes" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
              {programTemplates.length}{" "}{tr("modèle")}{programTemplates.length !== 1 ? "s" : ""}{" "}{tr("de programme")}
            </p>
            <Link
              href="/dashboard/coach/programmation/programmes/new"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) transition-colors"
            >
              <Plus size={12} />
              {tr("Nouveau modèle")}
            </Link>
          </div>

          {programTemplates.length === 0 ? (
            <EmptyState
              text="Aucun modèle de programme pour l'instant. Conçois une structure réutilisable (split, fréquence, objectif) une fois, applique-la à chaque nouveau client en quelques clics."
              ctaHref="/dashboard/coach/programmation/programmes/new"
              ctaLabel={tr("Créer le premier modèle")}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {programTemplates.map((t) => {
                const exerciseCount = t.days.reduce((acc, d) => acc + d.exercises.length, 0);
                return (
                  <div key={t.id} className="ep-card p-4 flex flex-col gap-3">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-(--ep-strong) leading-tight">{t.name}</p>
                        {t.type && (
                          <span className="flex-shrink-0 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-(--ep-s2) border border-(--ep-line)/25 text-(--ep-muted)">
                            {t.type}
                          </span>
                        )}
                      </div>
                      {t.objective && <p className="text-[11px] text-(--ep-muted) mt-1">{t.objective}</p>}
                      <p className="text-[11px] text-(--ep-muted) mt-1.5">
                        {t.days.length}{" "}{tr("séance")}{t.days.length !== 1 ? "s" : ""} · {exerciseCount}{" "}{tr("exercice")}{exerciseCount !== 1 ? "s" : ""}
                        {t.frequency ? ` · ${t.frequency}×/semaine` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 mt-auto pt-2 border-t border-(--ep-line)/15">
                      <button
                        onClick={() => setApplyTarget({ kind: "programme", id: t.id, name: t.name })}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold uppercase tracking-widest bg-(--ep-accent)/15 border border-(--ep-accent)/40 rounded-lg text-(--ep-accent) hover:bg-(--ep-accent)/25 transition-colors"
                      >
                        <Send size={11} />{" "}{tr("Appliquer")}
                      </button>
                      <Link
                        href={`/dashboard/coach/programmation/programmes/${t.id}/edit`}
                        className="p-2 text-(--ep-muted) hover:text-(--ep-strong) transition-colors"
                        title={tr("Modifier")}
                      >
                        <Pencil size={13} />
                      </Link>
                      <DeleteButton onDelete={() => deleteProgramTemplate(t.id)} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/*
        `hidden` plutôt qu'un rendu conditionnel `{tab === "x" && ...}` :
        même bug de démontage React que MASTERCLASS.md Axe CB. Le tableur de
        diète (ouvert ici via "Nouveau modèle") est un vrai formulaire de
        construction de diète, parfois des dizaines de repas saisis à la
        main (voir son propre commentaire dans DietPlanManager.tsx, Axe B).
        Cliquer par réflexe sur l'onglet "Programmes" ou "Road Map" pendant
        la construction démontait tout le sous-arbre "diet", donc perdait
        le modèle en cours même si showDietBuilder restait true. Pas de
        fetch réseau au montage de cet onglet.
      */}
      <div hidden={tab !== "diet"}>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
              {dietTemplates.length}{" "}{tr("modèle")}{dietTemplates.length !== 1 ? "s" : ""}{" "}{tr("de diète")}
            </p>
            <div className="flex items-center gap-4">
              {/* Item 11 : ajuster l'objectif calorique de plusieurs clients
                  d'un coup, sans passer par un modèle — cas différent de
                  "appliquer un modèle", donc bouton séparé plutôt que
                  mélangé à la liste des modèles ci-dessous. */}
              <button
                onClick={() => setShowBulkCalorie(true)}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink) transition-colors"
              >
                <SlidersHorizontal size={12} />
                {tr("Ajuster les calories")}
              </button>
              <button
                onClick={() => setShowDietBuilder((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) transition-colors"
              >
                <Plus size={12} />
                {showDietBuilder ? tr("Fermer") : tr("Nouveau modèle")}
              </button>
            </div>
          </div>

          {/* Même tableur que la diète d'un client (2026-10-13) : un modèle se
              construit exactement comme un plan, au téléphone comme sur
              ordinateur, puis s'applique en un geste à chaque nouveau client. */}
          {showDietBuilder && (
            <DietBuilder
              template
              clientName={tr("modèle")}
              foods={foods}
              onClose={() => setShowDietBuilder(false)}
              onCreate={async (name, mode, meals, structure, objective) => {
                const result = await createDietTemplate(name, mode, meals, structure, objective);
                return { error: result.error };
              }}
            />
          )}

          {dietTemplates.length === 0 ? (
            <EmptyState text="Aucun modèle de diète pour l'instant. Construis une structure de repas type (répartition macro, structure journalière ou hebdomadaire) une fois, applique-la à chaque nouveau client." />
          ) : (
            <div className="space-y-2.5">
              {dietTemplates.map((t) => (
                <DietTemplateRow
                  key={t.id}
                  template={t}
                  foods={foods}
                  onApply={() => setApplyTarget({ kind: "diet", id: t.id, name: t.name })}
                  onDelete={() => deleteDietTemplate(t.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/*
        Pas de `hidden` ici : ni "programmes" (juste des liens + un bouton
        supprimer) ni "roadmap" (accordéon + un simple input date par ligne,
        vite resaisi) n'ont de saisie longue à protéger. Le risque réel de
        ce fichier était le PlanBuilder ci-dessus.
      */}
      {tab === "roadmap" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
              {roadmapTemplates.length}{" "}{tr("modèle")}{roadmapTemplates.length !== 1 ? "s" : ""}{" "}{tr("de road map")}
            </p>
            <Link
              href="/dashboard/coach/programmation/roadmap/new"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) transition-colors"
            >
              <Plus size={12} />
              {tr("Nouveau modèle")}
            </Link>
          </div>

          {roadmapTemplates.length === 0 ? (
            <EmptyState
              text="Aucun modèle de road map pour l'instant. Conçois une série de phases et de jalons type (prépa compétition, perte de gras, prise de muscle) une fois, applique la à chaque nouveau client : les décalages en semaines deviennent de vraies dates."
              ctaHref="/dashboard/coach/programmation/roadmap/new"
              ctaLabel={tr("Créer le premier modèle")}
            />
          ) : (
            <div className="space-y-2.5">
              {roadmapTemplates.map((t) => (
                <RoadmapTemplateRow
                  key={t.id}
                  template={t}
                  onApply={(startDate) => setApplyTarget({ kind: "roadmap", id: t.id, name: t.name, startDate })}
                  onDelete={() => deleteRoadmapTemplate(t.id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {applyTarget && (
        <ApplyTemplateModal
          templateName={applyTarget.name}
          clients={clients}
          onApply={(clientIds, nameOverride) => {
            // switch plutôt qu'une cascade de ternaires : c'est la seule
            // forme où TypeScript restreint bien l'union et voit startDate
            // sur la branche road map.
            switch (applyTarget.kind) {
              case "programme":
                return applyProgramTemplate(applyTarget.id, clientIds, nameOverride);
              case "diet":
                return applyDietTemplate(applyTarget.id, clientIds, nameOverride);
              default:
                return applyRoadmapTemplate(applyTarget.id, clientIds, applyTarget.startDate);
            }
          }}
          onClose={() => setApplyTarget(null)}
        />
      )}

      {showBulkCalorie && (
        <BulkCalorieAdjustModal
          clients={clients}
          onApply={bulkAdjustCalories}
          onClose={() => setShowBulkCalorie(false)}
        />
      )}
    </div>
  );
}

function EmptyState({ text, ctaHref, ctaLabel }: { text: string; ctaHref?: string; ctaLabel?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 bg-(--ep-s1) border border-dashed border-(--ep-line)/30 rounded-xl gap-4 text-center px-6">
      <p className="text-xs text-(--ep-muted) max-w-sm">{text}</p>
      {ctaHref && ctaLabel && (
        <Link
          href={ctaHref}
          className="inline-flex items-center gap-2 bg-(--ep-accent)/10 border border-(--ep-accent)/30 hover:bg-(--ep-accent)/20 text-(--ep-accent) text-xs font-semibold uppercase tracking-widest px-4 py-2.5 rounded-lg transition-colors"
        >
          <Plus size={13} />
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}

function DeleteButton({ onDelete }: { onDelete: () => Promise<{ error?: string }> }) {
  const tr = useT();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  return (
    <button
      disabled={busy}
      onClick={async () => {
        if (!(await confirm("Supprimer ce modèle définitivement ? Les programmes déjà appliqués à des clients ne sont pas affectés."))) return;
        setBusy(true);
        await onDelete();
        setBusy(false);
      }}
      className="p-2 text-(--ep-muted) hover:text-red-400 transition-colors disabled:opacity-50"
      title={tr("Supprimer")} aria-label={tr("Supprimer")}
    >
      <Trash2 size={13} />
    </button>
  );
}

function DietTemplateRow({
  template,
  foods,
  onApply,
  onDelete,
}: {
  template: DietPlanTemplateWithMeals;
  foods: Food[];
  onApply: () => void;
  onDelete: () => Promise<{ error?: string }>;
}) {
  const tr = useT();
  const [expanded, setExpanded] = useState(false);

  const bySlot = useMemo(() => {
    const map: Record<string, DietPlanTemplateWithMeals["diet_plan_template_meals"]> = {};
    for (const m of template.diet_plan_template_meals) {
      if (!map[m.meal_slot]) map[m.meal_slot] = [];
      map[m.meal_slot].push(m);
    }
    return map;
  }, [template]);

  return (
    <div className="rounded-xl border border-(--ep-line)/20 bg-(--ep-s2) overflow-hidden">
      <button onClick={() => setExpanded((e) => !e)} aria-expanded={expanded} className="w-full flex items-center justify-between px-4 py-3 text-left">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-(--ep-strong) truncate">{template.name}</p>
          <p className="text-[11px] text-(--ep-muted) uppercase tracking-widest flex items-center gap-1.5 flex-wrap">
            {MODE_LABELS[template.mode]}
            {template.structure === "weekly" && (
              <span className="inline-flex items-center gap-0.5"><CalendarDays size={9} />{" "}{tr("hebdo")}</span>
            )}
            · {template.diet_plan_template_meals.length}{" "}{tr("aliment")}{template.diet_plan_template_meals.length !== 1 ? "s" : ""}
          </p>
        </div>
        {expanded ? <ChevronUp size={14} className="text-(--ep-muted) flex-shrink-0" /> : <ChevronDown size={14} className="text-(--ep-muted) flex-shrink-0" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-(--ep-line)/15 pt-3 space-y-3">
          {template.diet_plan_template_meals.length === 0 ? (
            <p className="text-[11px] text-(--ep-muted) italic">{tr("Plan flexible, aucun aliment prédéfini.")}</p>
          ) : (
            Object.entries(bySlot).map(([slot, meals]) => (
              <div key={slot}>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">{slot}</p>
                <div className="space-y-1">
                  {meals.map((m) => (
                    <div key={m.id} className="flex items-center justify-between py-1">
                      <p className="text-xs text-(--ep-strong)">{m.foods?.name ?? foods.find((f) => f.id === m.food_id)?.name ?? tr("Aliment")}</p>
                      <p className="text-[11px] text-(--ep-muted)">{m.quantity_g}g</p>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}

          <div className="flex gap-2 pt-2">
            <button
              onClick={onApply}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold uppercase tracking-widest bg-(--ep-accent)/15 border border-(--ep-accent)/40 rounded-lg text-(--ep-accent) hover:bg-(--ep-accent)/25 transition-colors"
            >
              <Send size={11} />{" "}{tr("Appliquer")}
            </button>
            <DeleteButton onDelete={onDelete} />
          </div>
        </div>
      )}
    </div>
  );
}

function RoadmapTemplateRow({
  template,
  onApply,
  onDelete,
}: {
  template: RoadmapTemplateWithDetails;
  onApply: (startDate: string) => void;
  onDelete: () => Promise<{ error?: string }>;
}) {
  const tr = useT();
  const [expanded, setExpanded] = useState(false);
  const [startDate, setStartDate] = useState(todayISO());

  return (
    <div className="rounded-xl border border-(--ep-line)/20 bg-(--ep-s2) overflow-hidden">
      <button onClick={() => setExpanded((e) => !e)} aria-expanded={expanded} className="w-full flex items-center justify-between px-4 py-3 text-left">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-(--ep-strong) truncate">{template.name}</p>
          {template.objective && <p className="text-[11px] text-(--ep-muted) mt-0.5 truncate">{template.objective}</p>}
          <p className="text-[11px] text-(--ep-muted) uppercase tracking-widest flex items-center gap-1.5 flex-wrap mt-0.5">
            {template.duration_weeks ? `${template.duration_weeks} semaine${template.duration_weeks !== 1 ? "s" : ""}` : tr("Durée libre")}
            · {template.phases.length}{" "}{tr("phase")}{template.phases.length !== 1 ? "s" : ""}
            · {template.milestones.length}{" "}{tr("jalon")}{template.milestones.length !== 1 ? "s" : ""}
          </p>
        </div>
        {expanded ? <ChevronUp size={14} className="text-(--ep-muted) flex-shrink-0" /> : <ChevronDown size={14} className="text-(--ep-muted) flex-shrink-0" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-(--ep-line)/15 pt-3 space-y-3">
          {template.phases.length === 0 && template.milestones.length === 0 ? (
            <p className="text-[11px] text-(--ep-muted) italic">{tr("Aucune phase ni jalon dans ce modèle.")}</p>
          ) : (
            <>
              {template.phases.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 flex items-center gap-1.5">
                    <CalendarDays size={10} />{" "}{tr("Phases")}
                  </p>
                  <div className="space-y-1">
                    {template.phases.map((p) => {
                      const colors = PHASE_COLORS[p.type as keyof typeof PHASE_COLORS] ?? PHASE_COLORS.custom;
                      return (
                        <div key={p.id} className="flex items-center justify-between py-1">
                          <p className="text-xs text-(--ep-strong) truncate">{colors.icon} {p.label}</p>
                          <p className="text-[11px] text-(--ep-muted) flex-shrink-0 ml-2">
                            {tr("Semaine")}{" "}{p.start_week_offset} à {p.end_week_offset}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {template.milestones.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 flex items-center gap-1.5">
                    <Target size={10} />{" "}{tr("Jalons")}
                  </p>
                  <div className="space-y-1">
                    {template.milestones.map((m) => (
                      <div key={m.id} className="flex items-center justify-between py-1">
                        <p className="text-xs text-(--ep-strong) truncate">{m.label}</p>
                        <p className="text-[11px] text-(--ep-muted) flex-shrink-0 ml-2">{tr("Semaine")}{" "}{m.week_offset}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <div className="pt-2">
            <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) block mb-1">
              {tr("Date de démarrage à l'application")}
            </label>
            <input aria-label={tr("Date de démarrage à l'application")}
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-(--ep-s1) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-xs text-(--ep-strong) focus:outline-none focus:border-(--ep-accent)/60 transition-colors"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              onClick={() => onApply(startDate)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold uppercase tracking-widest bg-(--ep-accent)/15 border border-(--ep-accent)/40 rounded-lg text-(--ep-accent) hover:bg-(--ep-accent)/25 transition-colors"
            >
              <Send size={11} />{" "}{tr("Appliquer")}
            </button>
            <Link
              href={`/dashboard/coach/programmation/roadmap/${template.id}/edit`}
              className="p-2 text-(--ep-muted) hover:text-(--ep-strong) transition-colors"
              title={tr("Modifier")}
            >
              <Pencil size={13} />
            </Link>
            <DeleteButton onDelete={onDelete} />
          </div>
        </div>
      )}
    </div>
  );
}
