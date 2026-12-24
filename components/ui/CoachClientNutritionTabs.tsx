"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useMemo } from "react";
import { X, CheckCircle2, Plus } from "lucide-react";
import NutritionForm from "@/components/ui/NutritionForm";
import MicroBarList from "@/components/ui/MicroBarList";
import ClientReferenceCard from "@/components/ui/ClientReferenceCard";
import SupplementsSection from "@/components/ui/SupplementsSection";
import type { ClientIntake } from "@/utils/client-intake";
import type { EatingRelation } from "@/lib/eating-safety";
import type { ClientSupplement } from "@/utils/supplements";
import type { RoadmapWithData } from "@/utils/roadmap";
import { PlansListView, MODE_LABELS } from "@/components/ui/DietPlanManager";
import DietBuilder from "@/components/diet-builder/DietBuilder";
import type { DietPlanTemplateWithMeals } from "@/utils/diet-templates";
import type {
  NutritionProfile,
  NutritionProfileInput,
  Food,
  FoodLogWithFood,
  DietPlanWithMeals,
  DietMode,
  DietStructure,
} from "@/utils/nutrition";
import type { DietPlanMealInput } from "@/app/dashboard/coach/clients/[id]/nutrition/diet-plan-actions";
import type { DailyLog } from "@/utils/daily-logs";

const MEAL_SLOTS = [
  { key: "breakfast", label: "Petit-déjeuner" },
  { key: "morning", label: "Collation matin" },
  { key: "lunch", label: "Déjeuner" },
  { key: "afternoon", label: "Collation après-midi" },
  { key: "preworkout", label: "Pré-entraînement" },
  { key: "intraworkout", label: "Intra-entraînement" },
  { key: "postworkout", label: "Post-entraînement" },
  { key: "dinner", label: "Dîner" },
];

function getDayColor(cals: number, target: number) {
  if (cals === 0) return "bg-(--ep-ink)/5 border-(--ep-ink)/10";
  const pct = target > 0 ? cals / target : 0;
  if (pct >= 0.85) return "bg-green-600/60 border-green-500/30";
  if (pct >= 0.6) return "bg-amber-500/60 border-amber-400/30";
  return "bg-red-700/60 border-red-600/30";
}

// ── Today logs ────────────────────────────────────────────────────────────────

function TodayLogsView({
  logs,
  nutritionProfile,
  foods,
}: {
  logs: FoodLogWithFood[];
  nutritionProfile: NutritionProfile | null;
  foods?: Food[];
}) {
  const tr = useT();
  const targets = {
    calories: nutritionProfile?.calories_target ?? 0,
    proteins: nutritionProfile?.proteins_target ?? 0,
    carbs: nutritionProfile?.carbs_target ?? 0,
    fats: nutritionProfile?.fats_target ?? 0,
  };

  const totals = logs.reduce(
    (acc, l) => ({
      calories: acc.calories + (l.calories ?? 0),
      proteins: acc.proteins + (l.proteins ?? 0),
      carbs: acc.carbs + (l.carbs ?? 0),
      fats: acc.fats + (l.fats ?? 0),
    }),
    { calories: 0, proteins: 0, carbs: 0, fats: 0 }
  );

  const bySlot: Record<string, FoodLogWithFood[]> = {};
  for (const l of logs) {
    const slot = l.meal_slot ?? "other";
    if (!bySlot[slot]) bySlot[slot] = [];
    bySlot[slot].push(l);
  }

  return (
    <div className="space-y-5">
      {/* Macro summary */}
      <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: tr("Calories"), v: totals.calories, t: targets.calories, unit: "kcal", color: "var(--ep-accent)" },
            { label: tr("Protéines"), v: totals.proteins, t: targets.proteins, unit: "g", color: "var(--ep-info)" },
            { label: tr("Glucides"), v: totals.carbs, t: targets.carbs, unit: "g", color: "var(--ep-warn)" },
            { label: tr("Lipides"), v: totals.fats, t: targets.fats, unit: "g", color: "#fb7185" },
          ].map(({ label, v, t, unit, color }) => (
            <div key={label} className="text-center">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
                {label}
              </p>
              <p className="text-lg font-semibold" style={{ color }}>
                {Math.round(v)}
                <span className="text-xs font-normal text-(--ep-muted) ml-0.5">{unit}</span>
              </p>
              {t > 0 && (
                <p className="text-[11px] text-(--ep-muted)">
                  / {t}{unit}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Slots */}
      {logs.length === 0 ? (
        <p className="text-sm text-(--ep-muted) italic text-center py-6">
          {tr("Aucun aliment logué aujourd'hui.")}
        </p>
      ) : (
        MEAL_SLOTS.map((slot) => {
          const slotLogs = bySlot[slot.key] ?? [];
          if (slotLogs.length === 0) return null;
          return (
            <div key={slot.key} className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl p-4">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-2">
                {slot.label}
              </p>
              <div className="space-y-1">
                {slotLogs.map((l) => (
                  <div key={l.id} className="flex items-center justify-between py-1.5 border-b border-(--ep-line)/10 last:border-0">
                    <div>
                      <p className="text-xs text-(--ep-strong) font-medium">{l.foods?.name ?? tr("Aliment supprimé")}</p>
                      <p className="text-[11px] text-(--ep-muted)">{l.quantity_g}g</p>
                    </div>
                    <div className="text-right text-[11px] text-(--ep-muted)">
                      <p className="text-(--ep-accent)/70 font-semibold">{Math.round(l.calories ?? 0)}{" "}{tr("kcal")}</p>
                      <p>P {Math.round(l.proteins ?? 0)}g · G {Math.round(l.carbs ?? 0)}g · L {Math.round(l.fats ?? 0)}g</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })
      )}

      {/* Micros */}
      {logs.length > 0 && (
        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3">
            {tr("Micronutriments du jour")}
          </p>
          <MicroBarList logs={logs} foods={foods} />
        </div>
      )}
    </div>
  );
}

// ── History view ──────────────────────────────────────────────────────────────

function HistoryView({
  historyLogs,
  today,
  targets,
}: {
  historyLogs: FoodLogWithFood[];
  today: string;
  targets: { calories: number };
}) {
  const tr = useT();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const calsByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of historyLogs) {
      map[l.logged_at] = (map[l.logged_at] ?? 0) + (l.calories ?? 0);
    }
    return map;
  }, [historyLogs]);

  const last30Days = useMemo(() => {
    const days: string[] = [];
    const now = new Date(today);
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      days.push(d.toISOString().split("T")[0]);
    }
    return days;
  }, [today]);

  const dayLogs = useMemo(
    () => (selectedDate ? historyLogs.filter((l) => l.logged_at === selectedDate) : []),
    [historyLogs, selectedDate]
  );

  return (
    <div className="space-y-5">
      <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
        <div className="grid grid-cols-7 gap-1.5">
          {last30Days.map((date) => {
            const cals = calsByDate[date] ?? 0;
            const isSelected = selectedDate === date;
            return (
              <button
                key={date}
                onClick={() => setSelectedDate(isSelected ? null : date)}
                title={`${date} : ${Math.round(cals)} kcal`} aria-label={`${date} : ${Math.round(cals)} kcal`}
                className={`aspect-square rounded-md border text-[11px] font-semibold transition-all ${getDayColor(cals, targets.calories)} ${isSelected ? "ring-2 ring-(--ep-hi)/50 ring-offset-1 ring-offset-(--ep-s1)" : ""}`}
              >
                <span className="text-(--ep-strong)/70">{new Date(date + "T12:00:00").getDate()}</span>
              </button>
            );
          })}
        </div>
      </div>

      {selectedDate && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-(--ep-strong)">
              {new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(selectedDate + "T12:00:00"))}
            </p>
            <button onClick={() => setSelectedDate(null)} aria-label={tr("Fermer le détail du jour")} className="text-(--ep-muted) hover:text-(--ep-strong)">
              <X size={14} />
            </button>
          </div>
          {dayLogs.length === 0 ? (
            <p className="text-xs text-(--ep-muted) italic">{tr("Aucun aliment logué.")}</p>
          ) : (
            <>
              <div className="space-y-1 mb-4">
                {dayLogs.map((l) => (
                  <div key={l.id} className="flex items-center justify-between py-1.5 border-b border-(--ep-line)/10 last:border-0">
                    <div>
                      <p className="text-xs text-(--ep-strong)">{l.foods?.name ?? tr("Aliment supprimé")}</p>
                      <p className="text-[11px] text-(--ep-muted)">{l.quantity_g}g · {l.meal_slot}</p>
                    </div>
                    <p className="text-xs text-(--ep-accent)/70 font-semibold">{Math.round(l.calories ?? 0)}{" "}{tr("kcal")}</p>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-(--ep-line)/15">
                <p className="text-xs font-semibold text-(--ep-muted)">
                  {tr("Total :")}{" "}{Math.round(calsByDate[selectedDate] ?? 0)}{" "}{tr("kcal")}
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props {
  clientId: string;
  clientWeight: number | null;
  recentDailyLogs?: DailyLog[];
  nutritionProfile: NutritionProfile | null;
  todayLogs: FoodLogWithFood[];
  historyLogs: FoodLogWithFood[];
  foods: Food[];
  activePlan: DietPlanWithMeals | null;
  allPlans: DietPlanWithMeals[];
  today: string;
  intake?: ClientIntake | null;
  /** Relation à l'alimentation déclarée par le client (null = jamais posée). */
  eatingRelation?: EatingRelation | null;
  roadmap?: RoadmapWithData | null;
  roadmapHref?: string;
  supplements: ClientSupplement[];
  /** Modèles de diète du coach, proposés en point de départ dans le constructeur. */
  dietTemplates?: DietPlanTemplateWithMeals[];
  /** Chemin inverse : enregistrer le plan sur mesure comme modèle réutilisable. */
  saveDietAsTemplate?: (
    name: string,
    mode: DietMode,
    meals: DietPlanMealInput[],
    structure?: DietStructure,
    objective?: string,
    notes?: string
  ) => Promise<{ error?: string; id?: string }>;
  subjectLabel?: string;
  // Coach sur sa propre page "Moi" : CoachMoiNutritionTabs affiche déjà un
  // onglet "Suivi du jour" séparé qui rend ClientNutritionView en entier
  // (saisie interactive + historique + courses). Sans ce flag, "Suivi du
  // jour" et "Historique alimentaire" apparaissaient une seconde fois ici,
  // en lecture seule, avec les mêmes données : de la vraie duplication, pas
  // juste une impression.
  isOwnPlan?: boolean;
  saveNutritionProfile: (clientId: string, data: NutritionProfileInput) => Promise<{ error?: string }>;
  createDietPlan: (
    clientId: string,
    name: string,
    mode: DietMode,
    meals: DietPlanMealInput[],
    structure?: DietStructure,
    objective?: string,
    dayNotes?: Record<string, string> | null,
    socialNotes?: string | null
  ) => Promise<{ error?: string; id?: string }>;
  deactivateDietPlan: (clientId: string, planId: string) => Promise<{ error?: string }>;
  activateDietPlan: (clientId: string, planId: string) => Promise<{ error?: string }>;
  deleteDietPlan: (clientId: string, planId: string) => Promise<{ error?: string }>;
  updateDietPlanMode?: (clientId: string, planId: string, mode: DietMode) => Promise<{ error?: string }>;
  suggestSupplement: (clientId: string, input: { name: string; dosage?: string; timing?: string; notes?: string }) => Promise<{ error?: string }>;
  setSupplementStatus: (clientId: string, supplementId: string, status: "active" | "stopped") => Promise<{ error?: string }>;
  deleteSupplement: (clientId: string, supplementId: string) => Promise<{ error?: string }>;
}

type Tab = "plan" | "today" | "history" | "supplements";

export default function CoachClientNutritionTabs({
  clientId,
  clientWeight,
  recentDailyLogs = [],
  nutritionProfile,
  todayLogs,
  historyLogs,
  foods,
  activePlan,
  allPlans,
  today,
  intake = null,
  eatingRelation = null,
  roadmap = null,
  roadmapHref,
  supplements,
  dietTemplates = [],
  saveDietAsTemplate,
  subjectLabel = "ce client",
  isOwnPlan = false,
  saveNutritionProfile,
  createDietPlan,
  deactivateDietPlan,
  activateDietPlan,
  deleteDietPlan,
  updateDietPlanMode,
  suggestSupplement,
  setSupplementStatus,
  deleteSupplement,
}: Props) {
  const tr = useT();
  const [tab, setTab] = useState<Tab>("plan");
  const [showBuilder, setShowBuilder] = useState(allPlans.length === 0);
  // Plan repris dans l'éditeur (« Modifier le plan actif ») : enregistrer
  // crée une nouvelle version active, l'ancienne reste dans l'historique.
  const [editPlan, setEditPlan] = useState<typeof activePlan>(null);
  const [changingMode, setChangingMode] = useState(false);
  // Objectifs TDEE repliés par défaut dès qu'un plan existe déjà — simplification
  // demandée le 2026-08-30 ("réorganise les onglets, que ce soit simple") :
  // fusionné dans l'onglet Plan au lieu d'être un onglet séparé, puisque les
  // objectifs ne servent qu'à construire le plan (on les règle une fois, on
  // les rouvre rarement). Ouverts par défaut seulement quand il n'y a encore
  // rien à voir dans le plan.
  const [showObjectifs, setShowObjectifs] = useState(allPlans.length === 0);

  const allTabs: { key: Tab; label: string }[] = [
    { key: "plan", label: tr("Plan & objectifs") },
    { key: "today", label: tr("Suivi du jour") },
    { key: "history", label: tr("Historique alimentaire") },
    { key: "supplements", label: tr("Compléments") },
  ];
  // Sur "Moi", ces deux là existent déjà (en interactif, pas en lecture
  // seule) sous l'onglet "Suivi du jour" du dessus, voir isOwnPlan ci-dessus.
  const tabs = isOwnPlan ? allTabs.filter((t) => t.key !== "today" && t.key !== "history") : allTabs;

  return (
    <div>
      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-(--ep-line)/20 overflow-x-auto">
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-xs font-semibold uppercase tracking-widest transition-colors rounded-t-lg -mb-px whitespace-nowrap ${
              tab === key
                ? "text-(--ep-accent) border-b-2 border-(--ep-accent)"
                : "text-(--ep-muted) hover:text-(--ep-ink)/70"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Active plan badge */}
      {activePlan && tab !== "plan" && (
        <div className="flex items-center justify-between flex-wrap gap-2 bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl px-4 py-2.5 mb-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={13} className="text-green-400" />
            <p className="text-xs font-semibold text-(--ep-strong)">
              {tr("Plan actif :")}{" "}
              <span className="text-(--ep-accent)">{activePlan.name}</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            {updateDietPlanMode ? (
              <div className="flex items-center gap-1">
                {(["flexible", "fixed", "fixed_flexible"] as const).map((m) => (
                  <button
                    key={m}
                    disabled={changingMode || activePlan.mode === m}
                    onClick={async () => {
                      setChangingMode(true);
                      await updateDietPlanMode(clientId, activePlan.id, m);
                      setChangingMode(false);
                    }}
                    className={`text-[11px] font-semibold uppercase tracking-widest px-2 py-1 rounded-md border transition-colors disabled:cursor-default ${
                      activePlan.mode === m
                        ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                        : "border-(--ep-line)/25 text-(--ep-muted) hover:text-(--ep-ink)/70"
                    }`}
                  >
                    {MODE_LABELS[m]}
                  </button>
                ))}
              </div>
            ) : (
              <span className="text-[11px] text-(--ep-muted) uppercase font-normal">
                {MODE_LABELS[activePlan.mode]}
              </span>
            )}
            <button
              onClick={() => deactivateDietPlan(clientId, activePlan.id)}
              className="text-[11px] text-(--ep-muted) hover:text-red-400 transition-colors"
            >
              {tr("Désactiver")}
            </button>
          </div>
        </div>
      )}

      {/* Content */}
      {/*
        Les 4 onglets restent montés en permanence (`hidden`, jamais un
        rendu conditionnel `{tab === "x" && <X/>}`) : ce dernier démonte
        ENTIÈREMENT le sous-arbre non actif, et perdait donc tout plan en
        cours de construction dans PlanBuilder (nom, repas déjà ajoutés,
        notes par jour...) dès qu'on jetait un œil à un autre onglet avant
        d'enregistrer. Même bug de pattern React, même correctif, que les 5
        autres endroits déjà corrigés (MASTERCLASS.md Axe CB) — celui-ci
        avait été manqué lors de cette repasse car il vit dans un fichier
        nutrition, pas dans la liste de fichiers examinés à l'époque.
        Aucun des 4 contenus ne fait de fetch réseau au montage (tout vient
        déjà des props), donc aucun coût à les garder montés.
      */}
      <div hidden={tab !== "plan"} className="space-y-5">
          {/* Objectifs TDEE : repliés une fois qu'un plan existe déjà (voir
              showObjectifs plus haut) — se règlent une fois, se consultent
              rarement, pas besoin d'un onglet à part pour ça. */}
          <div className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl overflow-hidden">
            <button
              onClick={() => setShowObjectifs((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 text-left"
            >
              <span className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
                {tr("Objectifs TDEE")}
                {nutritionProfile?.calories_target ? (
                  <span className="ml-2 text-(--ep-accent) normal-case font-normal">
                    {nutritionProfile.calories_target}{" "}{tr("kcal/jour")}
                  </span>
                ) : null}
              </span>
              <span className="text-(--ep-muted) text-xs">{showObjectifs ? tr("Réduire") : tr("Modifier")}</span>
            </button>
            {showObjectifs && (
              <div className="px-4 pb-4">
                <NutritionForm
                  clientId={clientId}
                  existingProfile={nutritionProfile}
                  clientWeight={clientWeight}
                  recentDailyLogs={recentDailyLogs}
                  saveNutritionProfile={saveNutritionProfile}
                  eatingRelation={eatingRelation}
                  viewerIsCoach={!isOwnPlan}
                />
              </div>
            )}
          </div>

          {isOwnPlan && <ClientReferenceCard intake={intake} />}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
              {allPlans.length}{" "}{tr("plan")}{allPlans.length !== 1 ? "s" : ""}
            </p>
            <div className="flex items-center gap-4">
              {activePlan && !showBuilder && (
                <button
                  onClick={() => { setEditPlan(activePlan); setShowBuilder(true); }}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-ink)/60 hover:text-(--ep-strong) transition-colors"
                >
                  {tr("Modifier le plan actif")}
                </button>
              )}
              <button
                onClick={() => { setEditPlan(null); setShowBuilder((v) => !v); }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-(--ep-accent) px-3 py-2 text-[11px] font-semibold uppercase tracking-widest text-(--ep-on-accent)"
              >
                <Plus size={12} />
                {showBuilder ? tr("Fermer") : tr("Nouveau plan")}
              </button>
            </div>
          </div>

          {showBuilder && (
            <DietBuilder
              key={editPlan?.id ?? "new"}
              clientName={isOwnPlan ? "moi" : subjectLabel}
              self={isOwnPlan}
              foods={foods}
              intake={intake}
              templates={dietTemplates}
              initialPlan={editPlan}
              targets={
                nutritionProfile
                  ? {
                      calories: nutritionProfile.calories_target ?? 0,
                      proteins: nutritionProfile.proteins_target ?? 0,
                      carbs: nutritionProfile.carbs_target ?? 0,
                      fats: nutritionProfile.fats_target ?? 0,
                    }
                  : null
              }
              saveAsTemplate={saveDietAsTemplate}
              onEditTargets={() => { setShowObjectifs(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              onClose={() => { setShowBuilder(false); setEditPlan(null); }}
              onCreate={(name, mode, meals, structure, objective, dayNotes, socialNotes) =>
                createDietPlan(clientId, name, mode, meals, structure, objective, dayNotes, socialNotes)
              }
            />
          )}

          <PlansListView
            plans={allPlans}
            foods={foods}
            onActivate={async (planId) => { await activateDietPlan(clientId, planId); }}
            onDeactivate={async (planId) => { await deactivateDietPlan(clientId, planId); }}
            onDelete={async (planId) => { await deleteDietPlan(clientId, planId); }}
          />
      </div>

      <div hidden={tab !== "today"}>
        <TodayLogsView logs={todayLogs} nutritionProfile={nutritionProfile} foods={foods} />
      </div>

      <div hidden={tab !== "history"}>
        <HistoryView
          historyLogs={historyLogs}
          today={today}
          targets={{ calories: nutritionProfile?.calories_target ?? 0 }}
        />
      </div>

      <div hidden={tab !== "supplements"}>
        <SupplementsSection
          supplements={supplements}
          // isCoachView pilote le texte ("Suggérer"/"ce client" vs
          // "Ajouter"/"pour l'instant") — figé à true auparavant, donc un
          // coach gérant SES PROPRES compléments (isOwnPlan) voyait un texte
          // écrit pour gérer la liste d'un tiers ("Suggérer", "Aucun
          // complément renseigné pour ce client").
          isCoachView={!isOwnPlan}
          onAdd={(input) => suggestSupplement(clientId, input)}
          onSetStatus={(id, status) => setSupplementStatus(clientId, id, status)}
          onDelete={(id) => deleteSupplement(clientId, id)}
        />
      </div>
    </div>
  );
}
