"use client";

// Les 3 petits points d'un bloc (24/12/2026) : à quel rythme il revient, le
// copier, le supprimer. Un geste, c'est fait, et ça s'annule.

import { useState } from "react";
import { CalendarDays, Check, Copy, CopyPlus, MapPin, Pencil, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import { ALL_DAYS, DAY_LABELS, WEEK_DAYS } from "@/lib/agenda-engine";
import type { Repeat } from "@/lib/agenda-bulk";

export type DeleteScope = "jour" | "toujours" | "tout";

export default function BlockMenu({ title, day, days, dated, onRepeat, onEdit, onDuplicate, onCopy, onDelete, onOpen, onClose }: {
  title: string;
  /** Jour du bloc, 1 à 7. */
  day: number;
  /** Jours où il revient chaque semaine ; vide s'il n'a qu'une date. */
  days: number[];
  dated: boolean;
  onRepeat: (r: Repeat) => void;
  onEdit?: () => void;
  onDuplicate: () => void;
  onCopy: () => void;
  onDelete: (scope: DeleteScope) => void;
  /** La page du bloc (repas, séance, tournage…). */
  onOpen?: { label: string; run: () => void };
  onClose: () => void;
}) {
  const t = useT();
  const [step, setStep] = useState<"menu" | "jours" | "supprimer">("menu");
  const [picked, setPicked] = useState<number[]>(days.length ? days : [day]);
  const same = (a: number[]) => !dated && days.length === a.length && a.every((d) => days.includes(d));
  const name = t(DAY_LABELS[day]).toLowerCase();
  const act = (fn: () => void) => () => { onClose(); fn(); };
  const rhythms: { label: string; on: boolean; run: () => void }[] = [
    { label: t("Une seule fois"), on: dated, run: act(() => onRepeat({ kind: "jour" })) },
    { label: t("Chaque {jour}", { jour: name }), on: same([day]), run: act(() => onRepeat({ kind: "jours", days: [day] })) },
    { label: t("Du lundi au vendredi"), on: same(WEEK_DAYS), run: act(() => onRepeat({ kind: "jours", days: WEEK_DAYS })) },
    { label: t("Tous les jours"), on: same(ALL_DAYS), run: act(() => onRepeat({ kind: "jours", days: ALL_DAYS })) },
    { label: t("Une semaine sur 2"), on: false, run: act(() => onRepeat({ kind: "quinzaine" })) },
    { label: t("Chaque mois"), on: false, run: act(() => onRepeat({ kind: "mois" })) },
    { label: t("Choisir les jours"), on: days.length > 0 && !rhythmKnown(days, day), run: () => setStep("jours") },
  ];

  return (
    <Sheet
      label={title}
      onClose={onClose}
      footer={step === "jours" ? <button type="button" className="ep-btn-primary w-full disabled:opacity-50" disabled={!picked.length} onClick={act(() => onRepeat({ kind: "jours", days: picked }))}>{t("Enregistrer")}</button> : undefined}
    >
      <h2 className="ep-sheet-title ep-hold-title">{step === "supprimer" ? t("Supprimer") : title}</h2>
      {step === "menu" && (
        <>
          <div className="ep-group" data-inset role="group" aria-label={t("Répéter")}>
            {rhythms.map((r) => (
              <button key={r.label} type="button" className="ep-group-row ep-ag-rhythm" aria-pressed={r.on} onClick={r.run}>
                <span className="ep-group-text"><strong>{r.label}</strong></span>{r.on && <Check size={19} aria-hidden />}
              </button>
            ))}
          </div>
          <div className="ep-group" data-inset>
            {onOpen && <button type="button" className="ep-group-row" onClick={act(onOpen.run)}><MapPin size={20} aria-hidden /><span className="ep-group-text"><strong>{t(onOpen.label)}</strong></span></button>}
            {onEdit && <button type="button" className="ep-group-row" onClick={act(onEdit)}><Pencil size={20} aria-hidden /><span className="ep-group-text"><strong>{t("Modifier")}</strong></span></button>}
            <button type="button" className="ep-group-row" onClick={act(onDuplicate)}><CopyPlus size={20} aria-hidden /><span className="ep-group-text"><strong>{t("Dupliquer juste après")}</strong></span></button>
            <button type="button" className="ep-group-row" onClick={act(onCopy)}><Copy size={20} aria-hidden /><span className="ep-group-text"><strong>{t("Copier sur d'autres jours")}</strong></span></button>
            <button type="button" className="ep-group-row" data-danger="" onClick={() => setStep("supprimer")}><Trash2 size={20} aria-hidden /><span className="ep-group-text"><strong>{t("Supprimer")}</strong></span></button>
          </div>
        </>
      )}
      {step === "jours" && (
        <div className="ep-days" role="group" aria-label={t("Jours")}>
          {ALL_DAYS.map((d) => <button key={d} type="button" aria-pressed={picked.includes(d)} aria-label={t(DAY_LABELS[d])} onClick={() => setPicked((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))}>{t(DAY_LABELS[d]).slice(0, 1)}</button>)}
        </div>
      )}
      {step === "supprimer" && (
        <div className="ep-group" data-inset>
          <button type="button" className="ep-group-row" onClick={act(() => onDelete("jour"))}><CalendarDays size={20} aria-hidden /><span className="ep-group-text"><strong>{t("Ce jour seulement")}</strong></span></button>
          {!dated && <button type="button" className="ep-group-row" onClick={act(() => onDelete("toujours"))}><CalendarDays size={20} aria-hidden /><span className="ep-group-text"><strong>{t("Chaque {jour}", { jour: name })}</strong></span></button>}
          <button type="button" className="ep-group-row" data-danger="" onClick={act(() => onDelete("tout"))}><Trash2 size={20} aria-hidden /><span className="ep-group-text"><strong>{t(dated ? "Celui-ci et les suivants" : "Tous les jours")}</strong></span></button>
        </div>
      )}
    </Sheet>
  );
}

function rhythmKnown(days: number[], day: number): boolean {
  return days.length === 7 || (days.length === 1 && days[0] === day) || (days.length === 5 && !days.includes(6) && !days.includes(7));
}
