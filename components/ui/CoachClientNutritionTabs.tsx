"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useMemo } from "react";
import Link from "next/link";
import { Pencil, X } from "lucide-react";
import Pic from "@/components/ui/Pic";
import MicroBarList from "@/components/ui/MicroBarList";
import SupplementsSection from "@/components/ui/SupplementsSection";
import type { ClientSupplement } from "@/utils/supplements";
import type {
  NutritionProfile,
  Food,
  FoodLogWithFood,
  DietPlanWithMeals,
} from "@/utils/nutrition";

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
  nutritionProfile: NutritionProfile | null;
  todayLogs: FoodLogWithFood[];
  historyLogs: FoodLogWithFood[];
  foods: Food[];
  activePlan: DietPlanWithMeals | null;
  today: string;
  supplements: ClientSupplement[];
  suggestSupplement: (clientId: string, input: { name: string; dosage?: string; timing?: string; notes?: string }) => Promise<{ error?: string }>;
  setSupplementStatus: (clientId: string, supplementId: string, status: "active" | "stopped") => Promise<{ error?: string }>;
  deleteSupplement: (clientId: string, supplementId: string) => Promise<{ error?: string }>;
}

const TABS = [["today", "Aujourd'hui"], ["history", "Historique"], ["supplements", "Compléments"]] as const;

// La nutrition d'une cliente : sa diète en une ligne (toucher l'ouvre dans
// l'espace diète), puis ce qu'elle a mangé.
export default function CoachClientNutritionTabs({ clientId, nutritionProfile, todayLogs, historyLogs, foods, activePlan, today, supplements, suggestSupplement, setSupplementStatus, deleteSupplement }: Props) {
  const tr = useT();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("today");
  const p = nutritionProfile;
  return (
    <div className="ep-stack">
      <Link href={`/dashboard/coach/clients/${clientId}/nutrition/creer`} className="ep-group-row ep-diet-link">
        <Pic name="bol" size={52} />
        <span className="ep-group-text">
          <strong>{activePlan?.name ?? tr("Créer sa diète")}</strong>
          {p?.calories_target ? <small>{p.calories_target} kcal · P {p.proteins_target ?? 0} · G {p.carbs_target ?? 0} · L {p.fats_target ?? 0}</small> : null}
        </span>
        <Pencil size={19} aria-hidden className="text-(--ep-muted)" />
      </Link>
      <div className="ep-seg" role="tablist">
        {TABS.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>{tr(label)}</button>)}
      </div>
      {tab === "today" && <TodayLogsView logs={todayLogs} nutritionProfile={p} foods={foods} />}
      {tab === "history" && <HistoryView historyLogs={historyLogs} today={today} targets={{ calories: p?.calories_target ?? 0 }} />}
      {tab === "supplements" && (
        <SupplementsSection
          supplements={supplements}
          isCoachView
          onAdd={(input) => suggestSupplement(clientId, input)}
          onSetStatus={(id, status) => setSupplementStatus(clientId, id, status)}
          onDelete={(id) => deleteSupplement(clientId, id)}
        />
      )}
    </div>
  );
}
