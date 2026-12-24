"use client";

// Après un déplacement ou un réglage : c'est déjà enregistré, et ici on choisit
// jusqu'où ça vaut. Même endroit et même geste que « Annuler ».

import { Undo2 } from "lucide-react";
import { createPortal } from "react-dom";
import { useT } from "@/components/i18n/I18nProvider";

export type Reach = "jour" | "semaine" | "tous";

export default function ScopeBar({ reach, dayLabel, onReach, onUndo }: {
  reach: Reach;
  dayLabel: string;
  onReach: (r: Reach) => void;
  onUndo: () => void;
}) {
  const t = useT();
  const items: [Reach, string][] = [["jour", t("Ce jour")], ["semaine", t("Chaque {jour}", { jour: dayLabel })], ["tous", t("Tous les jours")]];
  return createPortal(
    <div className="ep-ag-bar" role="toolbar" aria-label={t("Jusqu'où ça vaut")}>
      <div className="ep-glass ep-ag-reach">
        {items.map(([r, label]) => <button key={r} type="button" aria-pressed={reach === r} onClick={() => r !== reach && onReach(r)}>{label}</button>)}
        <button type="button" onClick={onUndo} aria-label={t("Annuler")} title={t("Annuler")}><Undo2 size={19} aria-hidden /></button>
      </div>
    </div>,
    document.body
  );
}
