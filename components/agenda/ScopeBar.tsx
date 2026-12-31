"use client";

// Après un déplacement : c'est déjà enregistré, et ici on choisit jusqu'où ça
// vaut. Même endroit et même geste que « Annuler ».

import { Undo2 } from "lucide-react";
import { createPortal } from "react-dom";
import { useT } from "@/components/i18n/I18nProvider";
import { useReachLabels } from "@/components/agenda/ReachSeg";
import type { Reach } from "@/lib/agenda-flow";

export default function ScopeBar({ reach, day, everyDay, onReach, onUndo }: {
  reach: Reach;
  /** Jour du bloc, 1 à 7. */
  day: number;
  /** Faux quand le bloc a changé de jour : « Tous les jours » n'aurait pas de sens. */
  everyDay: boolean;
  onReach: (r: Reach) => void;
  onUndo: () => void;
}) {
  const t = useT();
  const labels = useReachLabels(day).filter(([r]) => everyDay || r !== "tous");
  return createPortal(
    <div className="ep-ag-bar" role="toolbar" aria-label={t("Jusqu'où ça vaut")}>
      <div className="ep-glass ep-ag-reach">
        {labels.map(([r, label]) => <button key={r} type="button" aria-pressed={reach === r} onClick={() => r !== reach && onReach(r)}>{label}</button>)}
        <button type="button" onClick={onUndo} aria-label={t("Annuler")} title={t("Annuler")}><Undo2 size={19} aria-hidden /></button>
      </div>
    </div>,
    document.body
  );
}
