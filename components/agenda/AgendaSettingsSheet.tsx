"use client";

// L'heure du réveil et celle du coucher. Quelqu'un qui travaille de nuit met
// 20:00 à 08:00 et la journée passe minuit.

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import TimeField from "@/components/ui/TimeField";
import { clockLabel, toMin, type DayWindow } from "@/lib/agenda-engine";

export default function AgendaSettingsSheet({ window: initial, onSave, onClose }: {
  window: DayWindow;
  onSave: (w: DayWindow) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [w, setW] = useState<DayWindow>(initial);
  const same = w.start === w.end;
  const close = () => {
    if (!same && (w.start !== initial.start || w.end !== initial.end)) onSave(w);
    onClose();
  };
  return (
    <Sheet label={t("Mes heures")} onClose={close} footer={<button type="button" className="ep-btn-primary w-full" disabled={same} onClick={close}>{t("Enregistrer")}</button>}>
      <h2 className="ep-sheet-title">{t("Du réveil au coucher")}</h2>
      <div className="ep-ag-times" style={{ paddingBottom: 12 }}>
        <TimeField value={clockLabel(w.start)} label={t("Début de journée")} onChange={(v) => setW((x) => ({ ...x, start: toMin(v) }))} />
        <span aria-hidden>à</span>
        <TimeField value={clockLabel(w.end)} label={t("Fin de journée")} onChange={(v) => setW((x) => ({ ...x, end: toMin(v) }))} />
      </div>
    </Sheet>
  );
}
