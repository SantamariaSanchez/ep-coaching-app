"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import {
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import { Download, HeartPulse } from "lucide-react";
import Figures from "@/components/ui/Figures";
import type { SessionWithSets, PersonalRecord } from "@/utils/sessions";
import ExerciseProgressionChart from "@/components/ui/ExerciseProgressionChart";
import SessionHistoryCard from "@/components/ui/SessionHistoryCard";

interface Props {
  clientId: string;
  sessions: SessionWithSets[];
  records: PersonalRecord[];
  // Item 29 : blessures/problèmes de santé déclarés dans la fiche client,
  // affichés en contexte pendant que le coach lit les notes de séance —
  // pas de matching automatique "intelligent", juste les deux infos
  // rapprochées dans la même vue pour que le coach fasse le lien lui-même.
  declaredInjuries: string | null;
  declaredHealthIssues: string | null;
}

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

/** Les 7 derniers jours, puis 2 repères : cette semaine et la dernière. */
function WeeklyOverview({ sessions }: { sessions: SessionWithSets[] }) {
  const t = useT();
  const today = new Date();
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  const at = (iso: string) => new Date(`${iso}T12:00:00`);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    const iso = d.toISOString().split("T")[0];
    return { d, iso, done: sessions.some((s) => s.session_date === iso) };
  });
  const ago = Math.round((new Date(days[6].iso + "T12:00:00").getTime() - at(sessions[0].session_date).getTime()) / 86400000);
  return (
    <div style={{ marginBottom: 18 }}>
      <div className="ep-log-week">
        {days.map(({ d, iso, done }) => (
          <span key={iso} data-done={done || undefined}>{["D", "L", "M", "M", "J", "V", "S"][d.getDay()]}<i>{d.getDate()}</i></span>
        ))}
      </div>
      <Figures items={[
        { value: String(sessions.filter((s) => at(s.session_date) >= monday).length), label: t("cette semaine") },
        { value: ago <= 0 ? t("Aujourd'hui") : ago === 1 ? t("Hier") : `${ago} j`, label: t(ago > 1 ? "depuis la dernière" : "la dernière") },
      ]} />
    </div>
  );
}

// ── Quality Analysis ──────────────────────────────────────────────────────────

function QualityAnalysis({ sessions }: { sessions: SessionWithSets[] }) {
  const t = useT();
  // Build average score per exercise over last ~28 days
  const scoreByExercise: Record<string, number[]> = {};
  for (const session of sessions) {
    for (const set of session.sets) {
      if (set.standardization_score != null) {
        const key = set.exercise_name;
        if (!scoreByExercise[key]) scoreByExercise[key] = [];
        scoreByExercise[key].push(set.standardization_score);
      }
    }
  }

  const avgScores = Object.entries(scoreByExercise).map(([name, scores]) => ({
    name: name.slice(0, 10),
    fullName: name,
    score: Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10,
  })).sort((a, b) => a.score - b.score);

  if (avgScores.length === 0) return <div className="ep-empty"><strong>{t("Pas encore d'exécution notée")}</strong></div>;

  return (
    <div>
      <div>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={avgScores} layout="vertical">
              <XAxis
                type="number"
                domain={[0, 5]}
                tick={TICK_STYLE}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                dataKey="name"
                type="category"
                tick={TICK_STYLE}
                axisLine={false}
                tickLine={false}
                width={70}
              />
              <Tooltip
                {...TOOLTIP_STYLE}
                formatter={(v) => [`${v}/5`, "Score moy."]}
                labelFormatter={(label) =>
                  avgScores.find((e) => e.name === label)?.fullName ?? label
                }
              />
              <Bar dataKey="score" radius={[0, 3, 3, 0]}>
                {avgScores.map((entry, i) => (
                  <Cell
                    key={i}
                    fill={
                      entry.score < 3
                        ? "#ef4444"
                        : entry.score < 4
                        ? "var(--ep-warn)"
                        : "var(--ep-ok)"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function CoachLogbookClient({ clientId, sessions, records, declaredInjuries, declaredHealthIssues }: Props) {
  const t = useT();
  const [tab, setTab] = useState<"seances" | "progression" | "execution">("seances");
  const health = [declaredInjuries, declaredHealthIssues].filter(Boolean).join(". ");

  if (sessions.length === 0) return <div className="ep-empty"><strong>{t("Pas encore de séance")}</strong></div>;
  return (
    <div className="ep-stack">
      {/* Item 29 : ce qu'elle a déclaré reste sous les yeux pendant qu'on lit
          ses séances. */}
      {health && (
        <p className="ep-log-health"><HeartPulse size={18} strokeWidth={1.8} aria-hidden /> {health}</p>
      )}
      <div className="ep-seg" role="tablist" aria-label={t("Logbook")}>
        {([["seances", "Séances"], ["progression", "Progression"], ["execution", "Exécution"]] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t(l)}</button>
        ))}
      </div>
      {tab === "seances" && (
        <div>
          <WeeklyOverview sessions={sessions} />
          <div className="ep-stack">{sessions.map((s) => <SessionHistoryCard key={s.id} session={s} />)}</div>
          <a className="ep-log-export" href={`/api/export-logbook?clientId=${clientId}`}><Download size={18} strokeWidth={1.8} aria-hidden /> {t("Tout télécharger")}</a>
        </div>
      )}
      {tab === "progression" && <ExerciseProgressionChart sessions={sessions} records={records} />}
      {tab === "execution" && <QualityAnalysis sessions={sessions} />}
    </div>
  );
}
