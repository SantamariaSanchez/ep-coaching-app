"use client";

import { useState, useTransition } from "react";
import { BedDouble, Flame, Sunrise } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import TimeField from "@/components/ui/TimeField";
import type { DailyLog } from "@/utils/daily-logs";

// Les heures visées : on touche l'heure, c'est enregistré. Elles servent à
// placer le bilan du soir et à compter les jours tenus.

type ScheduleAction = (
  prev: { error?: string; success?: boolean } | null,
  formData: FormData
) => Promise<{ error?: string; success?: boolean }>;


function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

// Écart en minutes entre une heure réelle et la cible, en tenant compte du
// passage de minuit pour le coucher (23:50 vs cible 23:30 -> 20 min, pas 1420).
function deviationMinutes(actual: string, target: string): number {
  const a = toMinutes(actual.slice(0, 5));
  const t = toMinutes(target.slice(0, 5));
  const diff = Math.abs(a - t);
  return Math.min(diff, 1440 - diff);
}

const TOLERANCE_MIN = 30;

function computeStreak(logs: DailyLog[], targetBedtime: string | null, targetWakeTime: string | null): number {
  if (!targetBedtime && !targetWakeTime) return 0;
  // logs est trié du plus récent au plus ancien (voir getClientDailyLogs).
  let streak = 0;
  for (const log of logs) {
    const bedtimeOk = !targetBedtime || (log.bedtime_actual != null && deviationMinutes(log.bedtime_actual, targetBedtime) <= TOLERANCE_MIN);
    const wakeOk = !targetWakeTime || (log.wake_time_actual != null && deviationMinutes(log.wake_time_actual, targetWakeTime) <= TOLERANCE_MIN);
    // Un jour sans aucune heure loggée casse la série sans compter comme raté.
    if (log.bedtime_actual == null && log.wake_time_actual == null) break;
    if (bedtimeOk && wakeOk) streak++;
    else break;
  }
  return streak;
}

export default function SleepScheduleCard({
  targetBedtime,
  targetWakeTime,
  recentLogs,
  updateAction,
}: {
  targetBedtime: string | null;
  targetWakeTime: string | null;
  recentLogs: DailyLog[];
  updateAction: ScheduleAction;
}) {
  const t = useT();
  const toast = useToast();
  const [bed, setBed] = useState(targetBedtime?.slice(0, 5) ?? "");
  const [wake, setWake] = useState(targetWakeTime?.slice(0, 5) ?? "");
  const [, start] = useTransition();
  const streak = computeStreak(recentLogs, targetBedtime, targetWakeTime);

  function save(nextBed: string, nextWake: string) {
    const before = { bed, wake };
    setBed(nextBed);
    setWake(nextWake);
    start(async () => {
      const form = new FormData();
      form.set("target_bedtime", nextBed);
      form.set("target_wake_time", nextWake);
      const res = await updateAction(null, form).catch(() => ({ error: "Connexion perdue. Réessaie." }));
      if (res.error) {
        setBed(before.bed);
        setWake(before.wake);
        toast(t(res.error), { error: true });
      }
    });
  }

  return (
    <section className="ep-sec">
      <div className="ep-sec-head">
        <h2>{t("Mes horaires")}</h2>
        {streak > 0 && <span className="ep-sleep-streak"><Flame size={15} aria-hidden /> {streak} {t(streak > 1 ? "jours tenus" : "jour tenu")}</span>}
      </div>
      <div className="ep-group">
        <div className="ep-group-row">
          <BedDouble size={20} className="ep-group-icon" aria-hidden />
          <span className="ep-group-text"><strong>{t("Je me couche")}</strong></span>
          <TimeField value={bed} onChange={(v) => save(v, wake)} label={t("Heure de coucher visée")} placeholder={t("Choisir")} />
        </div>
        <div className="ep-group-row">
          <Sunrise size={20} className="ep-group-icon" aria-hidden />
          <span className="ep-group-text"><strong>{t("Je me lève")}</strong></span>
          <TimeField value={wake} onChange={(v) => save(bed, v)} label={t("Heure de lever visée")} placeholder={t("Choisir")} />
        </div>
      </div>
    </section>
  );
}
