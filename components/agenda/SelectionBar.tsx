"use client";

import { useState } from "react";
import { ArrowDownToLine, CalendarDays, Copy, Minus, Plus, Trash2, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useT } from "@/components/i18n/I18nProvider";
import { ALL_DAYS, DAY_LABELS } from "@/lib/agenda-engine";
import type { Scope } from "@/lib/agenda-bulk";

export type SelectionMode = "copier" | "deplacer" | null;

/** Barre d'une sélection de blocs : décaler, changer de jour, copier, supprimer. */
export default function SelectionBar({ count, scope, showScope, initialMode, onScope, onShift, onFollowing, onMoveTo, onCopyTo, onDelete, onClose }: {
  count: number;
  scope: Scope;
  /** Faux si tout est déjà ponctuel : le choix n'aurait aucun effet. */
  showScope: boolean;
  initialMode: SelectionMode;
  onScope: (s: Scope) => void;
  onShift: (minutes: number) => void;
  /** Prend aussi tout ce qui suit dans la journée. */
  onFollowing?: () => void;
  onMoveTo: (col: number) => void;
  onCopyTo: (cols: number[]) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const [mode, setMode] = useState<SelectionMode>(initialMode);
  const [days, setDays] = useState<number[]>([]);
  const swap = (m: SelectionMode) => { setDays([]); setMode((x) => (x === m ? null : m)); };
  return createPortal(
    <div className="ep-ag-bar" role="toolbar" aria-label={t("Sélection")}>
      <div className="ep-ag-bar-top">
        {mode ? (
          <div className="ep-days ep-glass" role="group" aria-label={t(mode === "copier" ? "Copier sur" : "Déplacer au")}>
            {ALL_DAYS.map((d) => (
              <button key={d} type="button" aria-pressed={days.includes(d)} aria-label={t(DAY_LABELS[d])} onClick={() => (mode === "deplacer" ? onMoveTo(d) : setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d])))}>{t(DAY_LABELS[d]).slice(0, 1)}</button>
            ))}
            {mode === "copier" && <button type="button" data-ok="" disabled={!days.length} onClick={() => onCopyTo(days)}>{t("Copier")}</button>}
          </div>
        ) : (
          <>
            {showScope && <button type="button" className="ep-glass ep-ag-pill" onClick={() => onScope(scope === "jour" ? "toujours" : "jour")}>{t(scope === "jour" ? "Ce jour seulement" : "Chaque semaine")}</button>}
            {onFollowing && <button type="button" className="ep-glass ep-ag-pill" onClick={onFollowing}><ArrowDownToLine size={15} aria-hidden />{t("Toute la suite")}</button>}
          </>
        )}
      </div>
      <div className="ep-glass ep-ag-bar-main">
        <button type="button" onClick={onClose} aria-label={t("Terminer la sélection")}><X size={20} aria-hidden /></button>
        <b aria-live="polite">{count}</b>
        <button type="button" onClick={() => onShift(-15)} aria-label={t("15 min plus tôt")}><Minus size={15} aria-hidden />15</button>
        <button type="button" onClick={() => onShift(15)} aria-label={t("15 min plus tard")}><Plus size={15} aria-hidden />15</button>
        <button type="button" aria-pressed={mode === "deplacer"} onClick={() => swap("deplacer")} aria-label={t("Changer de jour")} title={t("Changer de jour")}><CalendarDays size={20} aria-hidden /></button>
        <button type="button" aria-pressed={mode === "copier"} onClick={() => swap("copier")} aria-label={t("Copier")} title={t("Copier")}><Copy size={19} aria-hidden /></button>
        <button type="button" onClick={onDelete} aria-label={t("Supprimer")} title={t("Supprimer")}><Trash2 size={19} aria-hidden /></button>
      </div>
    </div>,
    document.body
  );
}
