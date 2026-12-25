"use client";

// L'historique des repas : un mois, les calories vraiment mangées sous chaque
// jour. On touche un jour, il s'ouvre et se modifie comme aujourd'hui. Aucune
// couleur ne juge une journée.

import { useEffect, useMemo, useState } from "react";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useT, useLocale } from "@/components/i18n/I18nProvider";
import { intlLocale, weekLetters } from "@/lib/i18n";
import { monthCells } from "@/components/agenda/CalendarViews";
import Figures from "@/components/ui/Figures";
import { addDaysToDate } from "@/lib/weekly-review-helpers";
import { eatenRows } from "@/lib/food-adherence";
import { frNumber } from "@/lib/fr-number";
import { readData } from "@/lib/read-client";
import type { MealChecks } from "@/app/dashboard/client/nutrition/meal-check-actions";
import type { FoodLogWithFood } from "@/utils/nutrition";

const WINDOW = 29;

export default function FoodMonth({ today, logs, checks: given, onDay }: {
  today: string;
  logs: FoodLogWithFood[];
  /** Aperçu coach : les cases de la cliente, déjà lues. */
  checks?: MealChecks;
  onDay: (date: string) => void;
}) {
  const t = useT();
  const quiet = useQuietFood();
  const locale = useLocale();
  const min = addDaysToDate(today, -WINDOW);
  const [ym, setYm] = useState(today.slice(0, 7));
  const [read, setRead] = useState<MealChecks>({});
  const checks = given ?? read;
  useEffect(() => {
    if (given) return;
    let alive = true;
    readData<{ checks: MealChecks }>("checks", { from: min, to: today }).then((r) => { if (alive) setRead(r.checks ?? {}); }).catch(() => {});
    return () => { alive = false; };
  }, [given, min, today]);

  const kcal = useMemo(() => {
    const rows = Object.entries(checks).flatMap(([log_date, slots]) => Object.entries(slots).map(([meal_slot, status]) => ({ log_date, meal_slot, status })));
    const map: Record<string, number> = {};
    for (const l of eatenRows(logs, rows)) if (l.logged_at >= min && l.logged_at <= today) map[l.logged_at] = (map[l.logged_at] ?? 0) + (l.calories ?? 0);
    return map;
  }, [logs, checks, min, today]);
  const noted = Object.values(kcal);

  const [year, month] = ym.split("-").map(Number);
  const cells = monthCells(year, month);
  const shift = (d: number) => setYm(new Date(Date.UTC(year, month - 1 + d, 1)).toISOString().slice(0, 7));
  const day = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return (
    <div>
      {noted.length > 0 && <Figures items={[{ value: String(noted.length), label: t(noted.length > 1 ? "jours notés sur 30" : "jour noté sur 30") }, ...(quiet ? [] : [{ value: frNumber(Math.round(noted.reduce((a, b) => a + b, 0) / noted.length)), label: t("kcal par jour noté") }])]} />}
      <div className="ep-week-nav" style={{ marginTop: noted.length > 0 ? 24 : 0 }}>
        <button type="button" onClick={() => shift(-1)} disabled={ym <= min.slice(0, 7)} aria-label={t("Mois précédent")}><ChevronLeft size={20} aria-hidden /></button>
        <strong className="first-letter:uppercase">{new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 15)))}</strong>
        <button type="button" onClick={() => shift(1)} disabled={ym >= today.slice(0, 7)} aria-label={t("Mois suivant")}><ChevronRight size={20} aria-hidden /></button>
      </div>
      <div className="ep-cal" data-food>
        <div className="ep-cal-head" aria-hidden>{weekLetters(locale).map((d, i) => <span key={i}>{d}</span>)}</div>
        <div className="ep-cal-grid">
          {cells.map((date, i) => date ? (
            <button key={date} type="button" className="ep-cal-day" disabled={date > today || date < min} data-today={date === today || undefined} data-noted={!!kcal[date] || undefined} onClick={() => onDay(date)} aria-label={`${day.format(new Date(`${date}T12:00:00Z`))}${kcal[date] ? `, ${quiet ? t("noté") : `${Math.round(kcal[date])} kcal`}` : ""}`}>
              <b>{Number(date.slice(8))}</b>
              {kcal[date] && !quiet ? <small>{frNumber(Math.round(kcal[date]))}</small> : null}
            </button>
          ) : <span key={`v${i}`} className="ep-cal-void" />)}
        </div>
      </div>
    </div>
  );
}
