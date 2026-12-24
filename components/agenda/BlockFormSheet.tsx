"use client";

// Régler un bloc : l'heure en grand, son nom, ses jours. Le type (qui donne
// l'icône et la couleur), la note et le rappel viennent dessous, sans menu caché.

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import { AGENDA_PRESETS } from "@/lib/agenda-presets";
import { ALL_DAYS, DAY_LABELS, MEAL_SLOT_NAMES, MEAL_SLOT_ORDER, TRAVEL_MODES, blockKind, durationLabel, hhmm, mealSlotOf, shiftEnd, toMin, travelModeOf } from "@/lib/agenda-engine";
import type { BlockFormData } from "./types";

const DURATIONS = [15, 30, 45, 60, 90, 120];

export default function BlockFormSheet({ initial, editing, allowRepeat, overlapsFor, freeSlotFor, onSave, onClose }: {
  initial: BlockFormData;
  editing: boolean;
  allowRepeat: boolean;
  overlapsFor: (f: BlockFormData) => string[];
  /** Premier créneau libre de même durée ce jour-là (null : journée pleine). */
  freeSlotFor?: (f: BlockFormData) => { start: string; end: string } | null;
  onSave: (data: BlockFormData, repeatDays: number[]) => Promise<string | null>;
  onClose: () => void;
}) {
  const t = useT();
  const [form, setForm] = useState<BlockFormData>(initial);
  const [repeat, setRepeat] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (patch: Partial<BlockFormData>) => setForm((f) => ({ ...f, ...patch }));
  const end = form.end_time === "24:00" ? "00:00" : form.end_time;
  const minutes = toMin(end === "00:00" ? "24:00" : end) - toMin(form.start_time);
  const over = overlapsFor(form);
  const slot = over.length > 0 && freeSlotFor ? freeSlotFor(form) : null;
  const kind = blockKind(form);

  async function save() {
    if (!form.label.trim()) return setErr("Donne un nom à ce bloc.");
    if (minutes <= 0) return setErr("L'heure de fin doit être après l'heure de début.");
    setBusy(true);
    setErr(null);
    const res = await onSave({ ...form, label: form.label.trim(), end_time: end === "00:00" ? "24:00" : end, notes: form.notes?.trim() || null }, repeat);
    setBusy(false);
    if (res) setErr(res);
  }

  function pickDay(d: number) {
    if (!allowRepeat) return set({ day_of_week: d });
    if (d === form.day_of_week) {
      if (!repeat.length) return;
      const [first, ...others] = repeat;
      set({ day_of_week: first });
      setRepeat(others);
    } else setRepeat((r) => (r.includes(d) ? r.filter((x) => x !== d) : [...r, d].sort()));
  }

  return (
    <Sheet
      label={t(editing ? "Modifier le bloc" : "Nouveau bloc")}
      onClose={onClose}
      footer={<button type="submit" form="bloc" disabled={busy} className="ep-btn-primary w-full disabled:opacity-50">{t("Enregistrer")}</button>}
    >
      <form id="bloc" className="ep-form ep-ag-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {/* Changer le début garde la durée : la fin suit. */}
        <div className="ep-ag-times">
          <input data-big type="time" required value={form.start_time} aria-label={t("Début")} className="ep-rem-time" onChange={(e) => { const v = e.target.value; if (v) setForm((f) => ({ ...f, start_time: v, end_time: shiftEnd(f.start_time, f.end_time, v) })); }} />
          <span aria-hidden>–</span>
          <input data-big type="time" required value={end} aria-label={t("Fin")} className="ep-rem-time" onChange={(e) => e.target.value && set({ end_time: e.target.value })} />
        </div>
        <div className="ep-chips" role="group" aria-label={t("Durée")}>
          {DURATIONS.map((m) => <button key={m} type="button" className="ep-chip" aria-pressed={minutes === m} onClick={() => set({ end_time: hhmm(Math.min(1440, toMin(form.start_time) + m)) })}>{durationLabel(m)}</button>)}
        </div>
        {over.length > 0 && (
          <p className="ep-ag-over">{t("Chevauche")} {over.join(", ")}{slot && <button type="button" onClick={() => set({ start_time: slot.start, end_time: slot.end })}>{t("Mettre à {h}", { h: slot.start })}</button>}</p>
        )}

        <input className="ep-build-input" value={form.label} onChange={(e) => set({ label: e.target.value })} maxLength={80} placeholder={t("Cours, montage, courses…")} aria-label={t("Nom")} />

        {/* Bloc d'un seul jour : sa date se change en le glissant. */}
        {!form.specific_date && (
          <div className="ep-days" role="group" aria-label={t("Jours")}>
            {ALL_DAYS.map((d) => <button key={d} type="button" aria-pressed={form.day_of_week === d || repeat.includes(d)} aria-label={t(DAY_LABELS[d])} onClick={() => pickDay(d)}>{t(DAY_LABELS[d]).slice(0, 1)}</button>)}
          </div>
        )}

        {kind === "repas" && (
          <div className="ep-chips" role="group" aria-label={t("Repas")}>
            {MEAL_SLOT_ORDER.map((sl) => <button key={sl} type="button" className="ep-chip" aria-pressed={mealSlotOf(form) === sl} onClick={() => set({ link_ref: sl, label: MEAL_SLOT_NAMES[sl] })}>{t(MEAL_SLOT_NAMES[sl])}</button>)}
          </div>
        )}
        {kind === "trajet" && (
          <div className="ep-chips" role="group" aria-label={t("Trajet")}>
            {TRAVEL_MODES.map((m) => <button key={m.key} type="button" className="ep-chip" aria-pressed={travelModeOf(form) === m.key} onClick={() => set({ link_ref: m.key, icon: m.key === "marche" ? "pas" : "trajet" })}>{t(m.label)}</button>)}
          </div>
        )}

        <div className="ep-ag-types" role="group" aria-label={t("Type")}>
          {AGENDA_PRESETS.map((p) => (
            <button key={p.key} type="button" aria-pressed={form.icon === p.key} aria-label={t(p.label)} title={t(p.label)} style={{ "--hue": p.color } as React.CSSProperties} onClick={() => form.icon !== p.key && set({ icon: p.key, color: p.color, link_ref: null, label: form.label.trim() ? form.label : p.label })}><p.icon size={20} aria-hidden /></button>
          ))}
        </div>

        <textarea className="ep-input" rows={2} value={form.notes ?? ""} onChange={(e) => set({ notes: e.target.value || null })} placeholder={t("Une note")} aria-label={t("Une note")} style={{ width: "100%", resize: "vertical" }} />
        <button type="button" role="switch" aria-checked={form.notify} className="ep-ag-switch" onClick={() => set({ notify: !form.notify })}><span>{t("Me prévenir au début")}</span><span className="ep-switch" aria-checked={form.notify} aria-hidden><i /></span></button>
        {err && <p role="alert" className="m-0 text-[14px] text-(--ep-bad)">{t(err)}</p>}
      </form>
    </Sheet>
  );
}
