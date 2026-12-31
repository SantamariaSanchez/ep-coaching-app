"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useMemo } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import Pic from "@/components/ui/Pic";
import Figures from "@/components/ui/Figures";
import { mealPic } from "@/lib/pics";
import { slotLabel, slotRank } from "@/lib/nutrition-engine";
import { addDaysToDate } from "@/lib/weekly-review-helpers";
import { formatIsoFr } from "@/lib/roadmap-weeks";
import MicroBarList from "@/components/ui/MicroBarList";
import SupplementsSection from "@/components/ui/SupplementsSection";
import type { ClientSupplement } from "@/utils/supplements";
import type {
  NutritionProfile,
  Food,
  FoodLogWithFood,
  DietPlanWithMeals,
} from "@/utils/nutrition";
import { frNumber } from "@/lib/fr-number";

/** Un jour mangé : le total, les 3 macros, puis chaque repas sur une ligne. */
function DayEaten({ logs, target, empty }: { logs: FoodLogWithFood[]; target?: number | null; empty: string }) {
  const tr = useT();
  const sum = (k: "calories" | "proteins" | "carbs" | "fats") => Math.round(logs.reduce((a, l) => a + (l[k] ?? 0), 0));
  if (logs.length === 0) return <div className="ep-empty"><strong>{empty}</strong></div>;
  const slots = [...new Set(logs.map((l) => l.meal_slot ?? "other"))].sort((a, b) => slotRank(a) - slotRank(b));
  return (
    <>
      <section className="ep-sec">
        <div className="ep-sec-head">
          <h2>{frNumber(sum("calories"))} kcal</h2>
          {target ? <span>{tr("sur")} {frNumber(target)}</span> : null}
        </div>
        <Figures items={[
          { value: `${sum("proteins")} g`, label: tr("Protéines") },
          { value: `${sum("carbs")} g`, label: tr("Glucides") },
          { value: `${sum("fats")} g`, label: tr("Lipides") },
        ]} />
      </section>
      <div className="ep-group" data-pics>
        {slots.map((slot) => {
          const items = logs.filter((l) => (l.meal_slot ?? "other") === slot);
          return (
            <div key={slot} className="ep-group-row">
              <Pic name={mealPic(slot)} size={44} />
              <span className="ep-group-text">
                <strong>{slot === "other" ? tr("Autre") : tr(slotLabel(slot))}</strong>
                <small>{items.map((l) => `${l.foods?.name ?? tr("Aliment supprimé")} ${Math.round(l.quantity_g)} g`).join(", ")}</small>
              </span>
              <span className="ep-group-side">{Math.round(items.reduce((a, l) => a + (l.calories ?? 0), 0))}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function TodayLogsView({ logs, nutritionProfile, foods }: { logs: FoodLogWithFood[]; nutritionProfile: NutritionProfile | null; foods?: Food[] }) {
  const tr = useT();
  return (
    <>
      <DayEaten logs={logs} target={nutritionProfile?.calories_target} empty={tr("Rien de noté aujourd'hui")} />
      {logs.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{tr("Vitamines et minéraux")}</h2></div>
          <MicroBarList logs={logs} foods={foods} />
        </section>
      )}
    </>
  );
}

// 30 jours d'un coup : plus la case est pleine, plus elle a mangé de ce qui
// était prévu. Une seule couleur, aucune case rouge.
function HistoryView({ historyLogs, today, target }: { historyLogs: FoodLogWithFood[]; today: string; target?: number | null }) {
  const tr = useT();
  const [day, setDay] = useState(today);
  const byDay = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of historyLogs) map[l.logged_at] = (map[l.logged_at] ?? 0) + (l.calories ?? 0);
    return map;
  }, [historyLogs]);
  const days = useMemo(() => Array.from({ length: 28 }, (_, i) => addDaysToDate(today, i - 27)), [today]);
  const max = target || Math.max(1, ...Object.values(byDay));

  return (
    <>
      <div className="ep-heat">
        {days.map((d) => {
          const kcal = Math.round(byDay[d] ?? 0);
          return (
            <button key={d} type="button" aria-pressed={d === day} aria-label={`${formatIsoFr(d, { day: "numeric", month: "long" })}, ${kcal} kcal`} onClick={() => setDay(d)} style={{ "--fill": kcal ? `${Math.round(18 + 62 * Math.min(1, kcal / max))}%` : "0%" } as React.CSSProperties}>
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <DayEaten logs={historyLogs.filter((l) => l.logged_at === day)} target={target} empty={day === today ? tr("Rien de noté aujourd'hui") : tr("Rien de noté ce jour-là")} />
    </>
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
      <div className="ep-group" data-pics>
        <Link href={`/dashboard/coach/clients/${clientId}/nutrition/creer`} className="ep-group-row">
          <Pic name="bol" size={52} />
          <span className="ep-group-text">
            <strong>{activePlan?.name ?? tr("Créer sa diète")}</strong>
            {p?.calories_target ? <small>{p.calories_target} kcal · P {p.proteins_target ?? 0} · G {p.carbs_target ?? 0} · L {p.fats_target ?? 0}</small> : null}
          </span>
          <Pencil size={18} aria-hidden className="ep-tile-chev" />
        </Link>
      </div>
      <div className="ep-seg" role="tablist">
        {TABS.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>{tr(label)}</button>)}
      </div>
      {tab === "today" && <TodayLogsView logs={todayLogs} nutritionProfile={p} foods={foods} />}
      {tab === "history" && <HistoryView historyLogs={historyLogs} today={today} target={p?.calories_target} />}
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
