"use client";

// Le bouton d'Emmanuel (24/12) : ce que je change vaut pour tous les jours,
// pour ce jour de la semaine, ou juste pour aujourd'hui.

import { useT } from "@/components/i18n/I18nProvider";
import { DAY_LABELS } from "@/lib/agenda-engine";
import type { Reach } from "@/lib/agenda-flow";

export function useReachLabels(day: number): [Reach, string][] {
  const t = useT();
  return [["tous", t("Tous les jours")], ["semaine", t("Chaque {jour}", { jour: t(DAY_LABELS[day]).toLowerCase() })], ["jour", t("Ce jour")]];
}

export default function ReachSeg({ reach, day, onReach }: { reach: Reach; day: number; onReach: (r: Reach) => void }) {
  const t = useT();
  return (
    <div className="ep-seg ep-ag-when-seg" role="group" aria-label={t("Jusqu'où ça vaut")}>
      {useReachLabels(day).map(([r, label]) => <button key={r} type="button" aria-pressed={reach === r} onClick={() => onReach(r)}>{label}</button>)}
    </div>
  );
}
