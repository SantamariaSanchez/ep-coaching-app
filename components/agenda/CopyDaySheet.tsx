"use client";

// « Aujourd'hui le 24, copie ça de partout » (Emmanuel, 24/12) : on choisit les
// jours, et chaque jour garde sa séance.

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import { ALL_DAYS, DAY_LABELS } from "@/lib/agenda-engine";

export default function CopyDaySheet({ day, onCopy, onClose }: { day: number; onCopy: (days: number[]) => void; onClose: () => void }) {
  const t = useT();
  const [days, setDays] = useState<number[]>(ALL_DAYS.filter((d) => d !== day));
  return (
    <Sheet label={t("Copier cette journée")} onClose={onClose} footer={<button type="button" className="ep-btn-primary w-full disabled:opacity-50" disabled={!days.length} onClick={() => onCopy(days)}>{t("Copier")}</button>}>
      <h2 className="ep-sheet-title">{t("Copier {jour} sur", { jour: t(DAY_LABELS[day]).toLowerCase() })}</h2>
      <div className="ep-days" style={{ marginTop: 22 }} role="group" aria-label={t("Jours")}>
        {ALL_DAYS.map((d) => <button key={d} type="button" disabled={d === day} aria-pressed={days.includes(d)} aria-label={t(DAY_LABELS[d])} onClick={() => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))}>{t(DAY_LABELS[d]).slice(0, 1)}</button>)}
      </div>
      <p className="ep-form-hint" style={{ marginTop: 14 }}>{t("Chaque jour garde sa séance. Sans séance prévue, le bloc n'y est pas.")}</p>
    </Sheet>
  );
}
