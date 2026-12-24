"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { FOCUS_HABIT_DAYS } from "@/lib/focus-habit";
import { HABITS, habitStreak } from "@/lib/mindset-content";
import { todayInParis } from "@/lib/dates";
import type { FocusHabit, MindsetHabitLog } from "@/utils/mindset";

// Côté coach, en lecture seule : son habitude du moment et celles qu'elle tient
// encore. Son journal n'apparaît jamais ici, c'est à elle.
export default function CoachClientMindsetView({ focus, habitLogs }: { focus: FocusHabit | null; habitLogs: MindsetHabitLog[] }) {
  const t = useT();
  const today = todayInParis();
  const current = focus && HABITS.find((h) => h.key === focus.key);
  const others = HABITS.filter((h) => h.key !== focus?.key)
    .map((h) => ({ h, streak: habitStreak(habitLogs.filter((l) => l.habit_key === h.key).map((l) => l.logged_at), today) }))
    .filter((x) => x.streak > 0)
    .sort((a, b) => b.streak - a.streak);

  if (!current && others.length === 0) return <div className="ep-empty"><strong>{t("Aucune habitude en cours")}</strong></div>;
  return (
    <ul className="ep-group" data-plain>
      {focus && current && (
        <li className="ep-group-row"><span className="ep-group-text"><strong>{t(current.label)}</strong></span><span className="ep-group-side">{focus.progress.daysDone} {t("sur")} {FOCUS_HABIT_DAYS}</span></li>
      )}
      {others.map(({ h, streak }) => (
        <li key={h.key} className="ep-group-row"><span className="ep-group-text"><strong>{t(h.label)}</strong></span><span className="ep-group-side">{streak} {t(streak > 1 ? "jours" : "jour")}</span></li>
      ))}
    </ul>
  );
}
