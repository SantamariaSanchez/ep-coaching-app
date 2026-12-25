"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { Trophy, TrendingUp, AlertTriangle } from "lucide-react";
import type { SessionWithSets, PersonalRecord } from "@/utils/sessions";

const TOOLTIP_STYLE = {
  contentStyle: {
    backgroundColor: "var(--ep-s1)",
    border: "1px solid rgba(var(--ep-line-rgb),0.4)",
    borderRadius: "8px",
    color: "var(--ep-ink)",
    fontSize: "11px",
  },
  labelStyle: { color: "rgba(var(--ep-ink-rgb),0.6)", fontSize: "10px" },
};

const TICK_STYLE = { fill: "rgba(var(--ep-ink-rgb),0.35)", fontSize: 11 };

// Per-exercise weight progression chart, built straight from session_sets —
// covers every exercise ever logged, not just the ones with a recorded PR.
export default function ExerciseProgressionChart({
  sessions,
  records,
}: {
  sessions: SessionWithSets[];
  records: PersonalRecord[];
}) {
  const t = useT();
  const [selectedExercise, setSelectedExercise] = useState<string | null>(null);

  const allExerciseNames = [
    ...new Set(sessions.flatMap((s) => s.sets.map((set) => set.exercise_name))),
  ].sort();

  if (allExerciseNames.length === 0) {
    return (
      <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-8 text-center">
        <TrendingUp size={24} className="text-(--ep-ink)/15 mx-auto mb-3" strokeWidth={1.5} />
        <p className="text-sm text-(--ep-muted)">
          {t("Tes performances par exercice apparaîtront ici après ta première séance")}
        </p>
      </div>
    );
  }

  const current = selectedExercise ?? allExerciseNames[0];

  const bySession: Record<string, { date: string; maxWeight: number; reps: number | null; rir: number | null; score: number | null }> = {};

  for (const session of sessions) {
    const setsForEx = session.sets.filter(
      (s) => s.exercise_name === current && s.weight_kg != null
    );
    if (setsForEx.length === 0) continue;
    const maxSet = setsForEx.reduce((best, s) =>
      (s.weight_kg ?? 0) > (best.weight_kg ?? 0) ? s : best
    );
    if (!bySession[session.id]) {
      bySession[session.id] = {
        date: new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(
          new Date(session.session_date + "T12:00:00")
        ),
        maxWeight: maxSet.weight_kg ?? 0,
        reps: maxSet.reps_actual,
        rir: maxSet.rir_actual,
        score: maxSet.standardization_score,
      };
    }
  }

  // sessions arrive triées du plus récent au plus ancien (voir
  // getAllClientSessions/getClientSessions) : bySession hérite de cet ordre.
  // slice(0, 10) prend donc bien les 10 séances les PLUS RÉCENTES (slice(-10)
  // prenait à tort les 10 plus anciennes dès qu'il y en avait plus de 10),
  // puis reverse() remet la courbe dans le sens chronologique gauche→droite,
  // logique pour lire une progression.
  const chartData = Object.values(bySession).slice(0, 10).reverse();

  // Item 12 : décharge suggérée depuis les vraies données loggées, en miroir
  // du rescale automatique déjà fait côté diète. Sur les 4 dernières séances
  // de CET exercice, si la charge max n'a jamais dépassé son propre point de
  // départ, c'est un vrai signal de stagnation — pas juste une séance moins
  // bonne isolée, qui se serait rattrapée dans la fenêtre.
  const recentWindow = chartData.slice(-4);
  const isStagnant =
    recentWindow.length === 4 &&
    Math.max(...recentWindow.map((d) => d.maxWeight)) <= recentWindow[0].maxWeight;

  const bestRecord = records
    .filter((r) => r.exercise_name === current)
    .sort((a, b) => b.weight_kg - a.weight_kg)[0];

  const recentTableData = sessions
    .filter((s) => s.sets.some((set) => set.exercise_name === current))
    .slice(0, 5)
    .map((s) => {
      const setsForEx = s.sets.filter((set) => set.exercise_name === current);
      const maxSet = setsForEx.reduce((best, set) =>
        (set.weight_kg ?? 0) > (best.weight_kg ?? 0) ? set : best
      );
      return {
        date: new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(
          new Date(s.session_date + "T12:00:00")
        ),
        weight: maxSet.weight_kg,
        reps: maxSet.reps_actual,
        rir: maxSet.rir_actual,
        score: maxSet.standardization_score,
      };
    });

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-5">
      {/* Sélecteur d'exercice — avant, une simple liste de pastilles qui
          coupait les noms longs ("BARRE AU FRONT (SKULL CRUSHER)" devenait
          illisible une fois entourée de dizaines d'autres pastilles). De
          vrais blocs, en grille, avec le nom complet qui retourne à la ligne
          plutôt que d'être tronqué. */}
      <div
        style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}
        className="mb-5"
      >
        {allExerciseNames.map((ex) => {
          const isActive = current === ex;
          return (
            <button
              key={ex}
              onClick={() => setSelectedExercise(ex)}
              style={{
                textAlign: "left",
                padding: "10px 12px",
                borderRadius: 10,
                background: isActive ? "rgba(var(--ep-accent-rgb),0.12)" : "var(--ep-s2)",
                border: `1px solid ${isActive ? "rgba(var(--ep-accent-rgb),0.4)" : "rgba(var(--ep-line-rgb),0.2)"}`,
                transition: "background 0.15s, border-color 0.15s",
              }}
            >
              <span
                style={{
                  display: "block",
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.02em",
                  textTransform: "uppercase",
                  lineHeight: 1.35,
                  color: isActive ? "var(--ep-accent)" : "var(--ep-muted)",
                }}
              >
                {ex}
              </span>
            </button>
          );
        })}
      </div>

      {/* Best record */}
      {bestRecord && (
        <div className="flex items-center gap-3 mb-4 p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl">
          <Trophy size={14} className="text-amber-400" />
          <div>
            <p className="text-[11px] text-(--ep-muted) uppercase tracking-wider">{t("Record")}</p>
            <p className="text-lg font-semibold text-(--ep-strong)">
              {bestRecord.weight_kg}{" "}{t("kg")}
              {bestRecord.reps && (
                <span className="text-sm font-normal text-(--ep-muted) ml-1.5">
                  × {bestRecord.reps}{" "}{t("reps")}
                </span>
              )}
            </p>
          </div>
          <p className="ml-auto text-[11px] text-(--ep-muted)">
            {new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(
              new Date(bestRecord.achieved_at + "T12:00:00")
            )}
          </p>
        </div>
      )}

      {/* Suggestion de décharge — voir isStagnant plus haut. */}
      {isStagnant && (
        <div className="flex items-start gap-3 mb-4 p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl">
          <AlertTriangle size={14} className="text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-(--ep-ink)/60 leading-relaxed">
            <span className="font-semibold text-amber-400">{t("Charge stable depuis 4 séances")}</span>{" "}{t("sur cet exercice (")}{recentWindow[0].maxWeight}{" "}{t("kg). Pistes avant d'ajouter des séries : changer la plage de répétitions, la variante ou le repos.")}
          </p>
        </div>
      )}

      {/* Chart */}
      {chartData.length > 1 ? (
        <div className="h-40 mb-5">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(var(--ep-line-rgb),0.15)" />
              <XAxis dataKey="date" tick={TICK_STYLE} axisLine={false} tickLine={false} />
              <YAxis tick={TICK_STYLE} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
              <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [`${v} kg`, "Charge max"]} />
              {bestRecord && (
                <ReferenceLine
                  y={bestRecord.weight_kg}
                  stroke="var(--ep-warn)"
                  strokeDasharray="4 4"
                  label={{ value: t("Record"), fill: "var(--ep-warn)", fontSize: 11 }}
                />
              )}
              <Line
                type="monotone"
                dataKey="maxWeight"
                stroke="var(--ep-accent)"
                strokeWidth={2}
                dot={{ fill: "var(--ep-accent)", r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-xs text-(--ep-muted) italic mb-5">
          {t("Encore trop peu de séances sur cet exercice pour tracer une courbe.")}
        </p>
      )}

      {/* Table */}
      {recentTableData.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr>
                {["Date", "Poids", "Reps", "En réserve", "Technique"].map((h) => (
                  <th
                    key={h}
                    className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) pb-2 text-left pr-3"
                  >
                    {t(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recentTableData.map((row, i) => (
                <tr key={i} className="border-t border-(--ep-line)/10">
                  <td className="py-2 pr-3 text-(--ep-ink)/60">{row.date}</td>
                  <td className="py-2 pr-3 font-semibold text-(--ep-strong)">
                    {row.weight != null ? `${row.weight} kg` : "-"}
                  </td>
                  <td className="py-2 pr-3 text-(--ep-ink)/60">{row.reps ?? "-"}</td>
                  <td className="py-2 pr-3">
                    {row.rir != null ? (
                      <span
                        className={`font-semibold ${
                          row.rir <= 1 ? "text-red-400" : row.rir <= 3 ? "text-green-400" : "text-blue-400"
                        }`}
                      >
                        {row.rir}
                      </span>
                    ) : "-"}
                  </td>
                  <td className="py-2">
                    {row.score != null ? (
                      <span
                        className={`font-semibold ${
                          row.score < 3 ? "text-red-400" : row.score < 4 ? "text-amber-400" : "text-green-400"
                        }`}
                      >
                        {row.score}/5
                      </span>
                    ) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
