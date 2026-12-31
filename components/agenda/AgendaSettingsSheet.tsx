"use client";

// Une seule petite feuille : du réveil au coucher, l'heure de la séance, et
// son travail ou ses cours. Les repas et les séances se posent déjà tout
// seuls. Quelqu'un qui travaille de nuit met 20:00 à 08:00 et la journée
// passe minuit.

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import TimeField from "@/components/ui/TimeField";
import { ALL_DAYS, DAY_LABELS, absOfClock, clockLabel, durationLabel, toMin, type AgendaPrefs, type DayWindow } from "@/lib/agenda-engine";

export interface AgendaSettingsResult {
  window: DayWindow;
  prefs: AgendaPrefs;
  /** Travail ou cours à poser, en minutes de la journée. */
  work: { label: string; days: number[]; s: number; e: number } | null;
  alarm: boolean;
}

const DURATIONS = [30, 45, 60, 75, 90, 105, 120];

export default function AgendaSettingsSheet({ window: initial, prefs, hasSession, canAddWork, canAddAlarm, onSave, onClose }: {
  window: DayWindow;
  prefs: AgendaPrefs;
  /** Une séance se pose toute seule : son heure se règle ici. */
  hasSession: boolean;
  /** Pas encore de travail ni de réveil dans la semaine. */
  canAddWork: boolean;
  canAddAlarm: boolean;
  onSave: (r: AgendaSettingsResult) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [w, setW] = useState<DayWindow>(initial);
  const [time, setTime] = useState(prefs.sessionTime);
  const [minutes, setMinutes] = useState(prefs.sessionMinutes);
  const [label, setLabel] = useState(t("Travail"));
  const [days, setDays] = useState<number[]>([]);
  const [from, setFrom] = useState("09:00");
  const [to, setTo] = useState("17:00");
  const [alarm, setAlarm] = useState(false);

  const same = w.start === w.end;
  const s = absOfClock(from, w);
  const work = canAddWork && days.length > 0 ? { label: label.trim() || t("Travail"), days, s, e: toMin(to) > toMin(from) ? s + toMin(to) - toMin(from) : s + 1440 + toMin(to) - toMin(from) } : null;
  const sessionChanged = time !== prefs.sessionTime || minutes !== prefs.sessionMinutes;
  const changed = !same && (w.start !== initial.start || w.end !== initial.end || sessionChanged || !!work || alarm);
  const close = () => {
    if (changed) onSave({ window: w, prefs: sessionChanged ? { ...prefs, sessionTime: time, sessionMinutes: minutes } : prefs, work, alarm });
    onClose();
  };
  const durations = DURATIONS.includes(minutes) ? DURATIONS : [...DURATIONS, minutes].sort((a, b) => a - b);

  return (
    <Sheet label={t("Mes heures")} onClose={onClose} footer={<button type="button" className="ep-btn-primary w-full" disabled={!changed} onClick={close}>{t("Enregistrer")}</button>}>
      <h2 className="ep-sheet-title">{t("Mes heures")}</h2>
      <div className="ep-stack" style={{ padding: "16px 0 12px" }}>
        <div className="ep-group" data-inset data-plain>
          <div className="ep-group-row">
            <span className="ep-group-text"><strong>{t("Du réveil au coucher")}</strong></span>
            <span className="ep-time-pair">
              <TimeField value={clockLabel(w.start)} label={t("Début de journée")} onChange={(v) => setW((x) => ({ ...x, start: toMin(v) }))} />
              <span aria-hidden>à</span>
              <TimeField value={clockLabel(w.end)} label={t("Fin de journée")} onChange={(v) => setW((x) => ({ ...x, end: toMin(v) }))} />
            </span>
          </div>
          {canAddAlarm && (
            <div className="ep-group-row">
              <span className="ep-group-text"><strong>{t("Me réveiller à")} {clockLabel(w.start)}</strong></span>
              <button type="button" role="switch" aria-checked={alarm} aria-label={t("Réveil")} className="ep-switch" onClick={() => setAlarm((v) => !v)}><i /></button>
            </div>
          )}
          {hasSession && (
            <div className="ep-group-row">
              <span className="ep-group-text"><strong>{t("Séance")}</strong></span>
              <span className="ep-time-pair">
                <TimeField value={time} label={t("Heure de séance")} onChange={setTime} />
                <Select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} aria-label={t("Durée de la séance")}>
                  {durations.map((m) => <option key={m} value={m}>{durationLabel(m)}</option>)}
                </Select>
              </span>
            </div>
          )}
        </div>
        {canAddWork && (
          <div className="ep-tile" data-inset>
            <h3 className="ep-tile-title">{t("Travail ou cours")}</h3>
            <div className="ep-days" style={{ margin: "14px 0 0" }}>
              {ALL_DAYS.map((d) => (
                <button key={d} type="button" aria-pressed={days.includes(d)} aria-label={t(DAY_LABELS[d])} onClick={() => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d].sort()))}>{t(DAY_LABELS[d]).charAt(0)}</button>
              ))}
            </div>
            {days.length > 0 && (
              <div className="ep-ag-work">
                <input className="ep-input" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} aria-label={t("Nom du bloc")} />
                <span className="ep-time-pair">
                  <TimeField value={from} label={t("Début")} onChange={setFrom} />
                  <span aria-hidden>à</span>
                  <TimeField value={to} label={t("Fin")} onChange={setTo} />
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
