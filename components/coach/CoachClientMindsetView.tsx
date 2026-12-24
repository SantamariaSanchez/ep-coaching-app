"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { PROFILE_TYPES, ENVIRONMENTS, OBSTACLES, HABITS } from "@/lib/mindset-content";
import type { MindsetProfile, MindsetHabitLog } from "@/utils/mindset";
import { todayInParis } from "@/lib/dates";

// Vue coach en lecture seule du mindset d'un client — avant, rien de tout
// ça (profil, obstacle principal, habitudes) n'était visible côté coach,
// alors que c'est exactement le genre de signal qui aide à adapter
// l'accompagnement (relancer sur la discipline, ménager quelqu'un de
// stressé...). Volontairement partiel : le journal reste privé, jamais
// affiché ici — c'est un espace d'écriture libre (image du corps, doutes,
// stress), pas une donnée de suivi comme les habitudes ou le quiz.

function todayStr(): string {
  return todayInParis();
}

// Même algorithme que HabitsTab côté client (components/ui/MindsetView.tsx) —
// une série cassée par un seul jour manquant, jamais un simple comptage des
// occurrences qui masquerait les trous.
function streakFor(habitLogs: MindsetHabitLog[], habitKey: string, today: string): number {
  const dates = new Set(habitLogs.filter((l) => l.habit_key === habitKey).map((l) => l.logged_at));
  let streak = 0;
  const cursor = new Date(today + "T12:00:00");
  while (dates.has(cursor.toISOString().split("T")[0])) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export default function CoachClientMindsetView({
  profile,
  habitLogs,
}: {
  profile: MindsetProfile | null;
  habitLogs: MindsetHabitLog[];
}) {
  const t = useT();
  const today = todayStr();

  if (!profile) return <div className="ep-empty"><strong>{t("Quiz pas encore fait")}</strong></div>;

  const profileDef = PROFILE_TYPES.find((p) => p.key === profile.profile_type);
  const envDef = ENVIRONMENTS.find((e) => e.key === profile.environment);
  const obstacleDef = OBSTACLES.find((o) => o.key === profile.main_obstacle);

  const activeHabits = HABITS.map((h) => ({ h, streak: streakFor(habitLogs, h.key, today) }))
    .filter(({ streak }) => streak > 0)
    .sort((a, b) => b.streak - a.streak);

  const facts: [string, string | undefined][] = [
    ["Son profil", profileDef?.label],
    ["Son entourage", envDef?.label],
    ["Ce qui la freine", obstacleDef?.label],
  ];

  return (
    <div className="ep-stack">
      <ul className="ep-group" data-plain>
        {facts.filter(([, v]) => v).map(([k, v]) => (
          <li key={k} className="ep-group-row"><span className="ep-group-text"><small>{t(k)}</small><strong>{t(v as string)}</strong></span></li>
        ))}
      </ul>
      {activeHabits.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Ses habitudes en cours")}</h2></div>
          <ul className="ep-group" data-plain>
            {activeHabits.map(({ h, streak }) => (
              <li key={h.key} className="ep-group-row"><span className="ep-group-text"><strong>{t(h.label)}</strong></span><span className="ep-group-side">{streak} {t(streak > 1 ? "jours" : "jour")}</span></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
