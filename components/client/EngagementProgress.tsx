"use client";

import { useT } from "@/components/i18n/I18nProvider";

export interface EngagementProgressData {
  monthIndex: number;
  months: number;
  weekIndex: number;
  totalWeeks: number;
  pct: number;
  daysLeft: number;
}

// Progression sobre de l'accompagnement : « Mois X sur 6 ». Aucune échéance
// commerciale côté client, juste un repère de parcours.
export default function EngagementProgressCard({ progress }: { progress: EngagementProgressData }) {
  const t = useT();
  return (
    <div className="ep-tile" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="ep-sec-head" style={{ padding: 0, margin: 0 }}>
        <h3 className="ep-tile-title">{t("Mois")} {progress.monthIndex} {t("sur")} {progress.months}</h3>
        <span>{t("Semaine")} {progress.weekIndex} {t("sur")} {progress.totalWeeks}</span>
      </div>
      <span className="ep-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.pct} aria-label={t("Progression de ton accompagnement")}><i style={{ width: `${progress.pct}%` }} /></span>
    </div>
  );
}
