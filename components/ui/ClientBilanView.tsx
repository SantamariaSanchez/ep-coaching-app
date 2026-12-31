"use client";

import { Download } from "lucide-react";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import { useT, useLocale } from "@/components/i18n/I18nProvider";
import { intlLocale } from "@/lib/i18n";
import Figures from "@/components/ui/Figures";
import type { DailyLog } from "@/utils/daily-logs";
import { frNumber } from "@/lib/fr-number";

interface WeekGroup {
  weekStart: string;
  logs: DailyLog[];
  averages: { weight: number | null; steps: number | null; sleep_hours: number | null; calories_kcal: number | null; proteins_g: number | null };
}

const at = (iso: string) => new Date(`${iso}T12:00:00`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const num = (n: number) => frNumber(Math.round(n * 10) / 10);
const STRESS = { low: "stress bas", medium: "stress moyen", high: "stress haut" } as const;

/** Les bilans du jour d'une cliente, semaine par semaine : les moyennes, puis
 *  une ligne par jour avec ce qu'elle a noté, rien d'autre. */
export default function ClientBilanView({ weeks, clientId }: { weeks: WeekGroup[]; clientId: string }) {
  const t = useT();
  const quiet = useQuietFood();
  const locale = useLocale();
  if (weeks.length === 0) return <div className="ep-empty"><strong>{t("Pas encore de bilan")}</strong></div>;

  const line = (l: DailyLog) => [
    !quiet && l.weight_morning != null && `${num(l.weight_morning)} kg`,
    l.steps != null && `${frNumber(l.steps)} ${t("pas")}`,
    l.sleep_hours != null && `${num(l.sleep_hours)} h ${t("de sommeil")}`,
    !quiet && l.calories_kcal != null && `${l.calories_kcal} kcal`,
    !quiet && l.proteins_g != null && `${num(l.proteins_g)} g ${t("de protéines")}`,
    !quiet && l.carbs_g != null && `${num(l.carbs_g)} g ${t("de glucides")}`,
    !quiet && l.fats_g != null && `${num(l.fats_g)} g ${t("de lipides")}`,
    l.water_l != null && `${num(l.water_l)} L ${t("d'eau")}`,
    l.cardio,
    l.energy != null && `${t("énergie")} ${l.energy}/5`,
    l.mood != null && `${t("moral")} ${l.mood}/5`,
    l.soreness != null && `${t("courbatures")} ${l.soreness}/5`,
    l.stress && t(STRESS[l.stress]),
    l.digestion && `${t("digestion")} ${l.digestion.toLowerCase()}`,
    l.resting_hr != null && `${l.resting_hr} bpm ${t("au repos")}`,
    l.hrv != null && `VFC ${l.hrv} ms`,
  ].filter(Boolean).join(", ");

  return (
    <div className="ep-stack">
      {weeks.map(({ weekStart, logs, averages: a }, i) => (
        <section key={weekStart} className="ep-sec">
          <div className="ep-sec-head">
            <h2>{t("Semaine du")} {at(weekStart).toLocaleDateString(intlLocale(locale), { day: "numeric", month: "long" })}</h2>
            {i === 0 && <a href={`/api/export/daily-logs/${clientId}`} aria-label={t("Tout télécharger")} title={t("Tout télécharger")}><Download size={19} strokeWidth={1.8} aria-hidden /></a>}
          </div>
          <Figures items={[
            ...(a.weight != null && !quiet ? [{ value: num(a.weight), label: "kg" }] : []),
            ...(a.steps != null ? [{ value: frNumber(Math.round(a.steps)), label: t("pas par jour") }] : []),
            ...(a.sleep_hours != null ? [{ value: `${num(a.sleep_hours)} h`, label: t("sommeil") }] : []),
            ...(a.calories_kcal != null && !quiet ? [{ value: num(Math.round(a.calories_kcal)), label: "kcal" }] : []),
          ]} />
          <ul className="ep-group" data-plain style={{ marginTop: 12 }}>
            {logs.map((l) => (
              <li key={l.id} className="ep-group-row">
                <span className="ep-group-text">
                  <strong>{cap(at(l.log_date).toLocaleDateString(intlLocale(locale), { weekday: "long", day: "numeric" }))}{l.training_name ? `, ${l.training_name}` : ""}</strong>
                  <small>{line(l)}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
