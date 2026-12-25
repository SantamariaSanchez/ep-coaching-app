"use client";

import { useState } from "react";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { intlLocale } from "@/lib/i18n";
import type { DailyLog } from "@/utils/daily-logs";
import { groupLogsByWeek } from "@/lib/daily-logs-helpers";
import { todayInParis } from "@/lib/dates";
import { frNumber } from "@/lib/fr-number";

// Progression du bilan, façon Santé d'Apple : une mesure à la fois, son
// chiffre en grand, l'écart avec la semaine d'avant, une seule courbe. Avant :
// cinq tuiles puis quatre graphiques qui répétaient les mêmes données.

const METRICS = [
  { key: "poids", label: "Poids", unit: "kg", decimals: 1, pick: (l: DailyLog) => l.weight_morning },
  { key: "sommeil", label: "Sommeil", unit: "h", decimals: 1, pick: (l: DailyLog) => l.sleep_hours },
  { key: "pas", label: "Pas", unit: "", decimals: 0, pick: (l: DailyLog) => l.steps },
  { key: "kcal", label: "Calories", unit: "kcal", decimals: 0, pick: (l: DailyLog) => l.calories_kcal },
  { key: "prot", label: "Protéines", unit: "g", decimals: 0, pick: (l: DailyLog) => l.proteins_g },
] as const;

const RANGES = [
  { key: "30", label: "30 jours", days: 30 },
  { key: "90", label: "90 jours", days: 90 },
  { key: "all", label: "Tout", days: 0 },
] as const;

const num = (n: number, d: number) => frNumber(n, { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtWeekday = (d: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric" }).format(new Date(d + "T12:00:00"));

function shift(iso: string, delta: number): string {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

function avg(values: (number | null | undefined)[]): number | null {
  const v = values.filter((x): x is number => typeof x === "number");
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export default function BilanProgressView({ logs, exportHref }: {
  logs: DailyLog[];
  /** Lien de téléchargement CSV, omis si non pertinent (ex. vue lecture seule sans export). */
  exportHref?: string;
}) {
  const t = useT();
  const quiet = useQuietFood();
  const lang = intlLocale(useLocale());
  const fmtDay = (d: string) => new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(d + "T12:00:00"));
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("30");
  const available = METRICS.filter((m) => !(quiet && ["poids", "kcal", "prot"].includes(m.key)) && logs.some((l) => m.pick(l) != null));
  const [picked, setPicked] = useState<string | null>(null);
  const today = todayInParis();
  const metric = available.find((m) => m.key === picked) ?? available[0];

  // Rien de noté : le bilan est juste au-dessus, une phrase de plus n'aide pas.
  if (logs.length === 0 || !metric) return null;

  const sorted = [...logs].sort((a, b) => a.log_date.localeCompare(b.log_date));
  const between = (from: string, to: string) => sorted.filter((l) => l.log_date >= from && l.log_date <= to).map((l) => metric.pick(l));
  const now = avg(between(shift(today, -6), today));
  const before = avg(between(shift(today, -13), shift(today, -7)));
  const delta = now != null && before != null ? Number((now - before).toFixed(metric.decimals)) : null;

  const days = RANGES.find((r) => r.key === range)!.days;
  const min = days ? shift(today, -days) : "";
  // Moyenne sur 7 jours : la tendance, sans les hauts et bas d'un jour à l'autre.
  const data = sorted
    .map((l, i) => ({ date: l.log_date, value: metric.pick(l) ?? null, avg: avg(sorted.slice(Math.max(0, i - 6), i + 1).map((x) => metric.pick(x))) }))
    .filter((d) => d.date >= min);
  const values = data.flatMap((d) => [d.value, d.avg]).filter((v): v is number => v != null);
  const lo = Math.min(...values), hi = Math.max(...values), pad = (hi - lo || 1) * 0.12;

  // Même règle que lib/biometric-rules.ts (3 nuits à moins de 6 h sur les 4
  // dernières), appliquée au sommeil noté dans le bilan.
  const last4Sleep = sorted.slice(-4).map((l) => l.sleep_hours);
  const shortNights = last4Sleep.filter((h) => h != null && h < 6).length;
  const weeks = groupLogsByWeek(logs);

  return (
    <div className="ep-stack">
      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Ta progression")}</h2>{exportHref && <a href={exportHref}>{t("Exporter")}</a>}</div>
        {available.length > 1 && (
          <div className="ep-chips" role="tablist" aria-label={t("Mes chiffres")} style={{ marginBottom: 12 }}>
            {available.map((m) => (
              <button key={m.key} type="button" role="tab" aria-selected={m.key === metric.key} className="ep-chip" onClick={() => setPicked(m.key)}>{t(m.label)}</button>
            ))}
          </div>
        )}
        <div className="ep-tile">
          <div className="ep-big">
            <strong>{now != null ? num(now, metric.decimals) : "-"}{metric.unit && <small> {metric.unit}</small>}</strong>
            <span>
              {t("Moyenne sur 7 jours")}
              {delta != null && delta !== 0 && `, ${delta > 0 ? "+" : "−"}${num(Math.abs(delta), metric.decimals)}${metric.unit ? ` ${metric.unit}` : ""} ${t("en une semaine")}`}
            </span>
          </div>
          {values.length > 1 && (
            <div style={{ height: 190, margin: "20px 0 16px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 6, right: 2, bottom: 0, left: 2 }}>
                  <XAxis dataKey="date" tickFormatter={fmtDay} tick={{ fill: "var(--ep-muted)", fontSize: 12 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={60} />
                  <YAxis hide domain={[lo - pad, hi + pad]} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "var(--ep-s3)", border: 0, borderRadius: 14, color: "var(--ep-ink)", fontSize: 14 }}
                    labelStyle={{ color: "var(--ep-muted)", fontSize: 13 }}
                    labelFormatter={(d) => fmtDay(String(d))}
                    formatter={(v, name) => [`${num(Number(v), metric.decimals)} ${metric.unit}`, name === "avg" ? t("Moyenne") : t("Ce jour")]}
                  />
                  <Line type="monotone" dataKey="value" stroke="none" dot={{ r: 2.5, fill: "var(--ep-ink)", fillOpacity: 0.28, strokeWidth: 0 }} isAnimationActive={false} />
                  <Line type="monotone" dataKey="avg" stroke="var(--ep-accent)" strokeWidth={3} strokeLinecap="round" dot={false} connectNulls isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="ep-seg" role="tablist" aria-label={t("Période")}>
            {RANGES.map((r) => (
              <button key={r.key} type="button" role="tab" aria-selected={range === r.key} onClick={() => setRange(r.key)}>{t(r.label)}</button>
            ))}
          </div>
        </div>
      </section>

      {last4Sleep.length >= 3 && shortNights >= 3 && (
        <div className="ep-tile ep-tile-row" role="note">
          <span className="ep-tile-icon"><AlertTriangle size={20} aria-hidden /></span>
          <span className="ep-tile-text">
            <strong>{shortNights} {t("nuits à moins de 6 h")}</strong>
            <small>{t("Priorise ton sommeil cette semaine, et parles-en à ton coach si ça dure.")}</small>
          </span>
        </div>
      )}

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Semaine par semaine")}</h2></div>
        <div className="ep-group">
          {weeks.map(({ weekStart, logs: wLogs, averages }) => (
            <details key={weekStart} className="ep-week-row ep-home-details">
              <summary>
                <span className="ep-group-text">
                  <strong>{fmtDay(weekStart)}</strong>
                  <small>
                    {[
                      averages.steps != null && `${num(Math.round(averages.steps), 0)} ${t("pas")}`,
                      averages.sleep_hours != null && `${num(averages.sleep_hours, 1)} h ${t("de sommeil")}`,
                    ].filter(Boolean).join(", ") || `${wLogs.length} ${wLogs.length > 1 ? t("bilans") : t("bilan")}`}
                  </small>
                </span>
                {averages.weight != null && !quiet && <span className="ep-group-side">{num(averages.weight, 1)} kg</span>}
                <ChevronDown size={18} className="ep-tile-chev" aria-hidden />
              </summary>
              <div className="ep-table">
                <table>
                  <thead><tr><th>{t("Jour")}</th>{!quiet && <th>{t("Poids")}</th>}{!quiet && <th>{t("Kcal")}</th>}<th>{t("Pas")}</th><th>{t("Sommeil")}</th></tr></thead>
                  <tbody>
                    {wLogs.map((log) => (
                      <tr key={log.id}>
                        <td>{fmtWeekday(log.log_date)}</td>
                        {!quiet && <td>{log.weight_morning != null ? num(log.weight_morning, 1) : "-"}</td>}
                        {!quiet && <td>{log.calories_kcal ?? "-"}</td>}
                        <td>{log.steps != null ? num(log.steps, 0) : "-"}</td>
                        <td>{log.sleep_hours != null ? `${num(log.sleep_hours, 1)} h` : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
