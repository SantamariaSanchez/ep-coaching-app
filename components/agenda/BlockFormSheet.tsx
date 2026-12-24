"use client";

// Régler un bloc : l'heure en grand, son nom, son jour. Le type (qui donne
// l'icône et la couleur), la note et le rappel viennent dessous. Les 3 points
// ouvrent le reste : répéter, dupliquer, copier, supprimer.

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { MoreHorizontal } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import DateField from "@/components/ui/DateField";
import TimeField from "@/components/ui/TimeField";
import { AGENDA_PRESETS } from "@/lib/agenda-presets";
import { ALL_DAYS, DAY_LABELS, MEAL_SLOT_NAMES, MEAL_SLOT_ORDER, TRAVEL_MODES, blockKind, durationLabel, hhmm, mealSlotOf, shiftEnd, toMin, travelModeOf } from "@/lib/agenda-engine";
import type { Repeat } from "@/lib/agenda-bulk";
import type { BlockFormData } from "./types";

const DURATIONS = [15, 30, 45, 60, 90, 120];

type When = "jour" | "semaine" | "tous" | "choix";

export default function BlockFormSheet({ initial, editing, date, overlapsFor, freeSlotFor, onMenu, onSave, onClose }: {
  initial: BlockFormData;
  editing: boolean;
  /** La date touchée dans l'agenda : celle d'un bloc posé un seul jour. */
  date: string | null;
  overlapsFor: (f: BlockFormData) => string[];
  /** Premier créneau libre de même durée ce jour-là (null : journée pleine). */
  freeSlotFor?: (f: BlockFormData) => { start: string; end: string } | null;
  /** Les 3 points, pour un bloc qui existe déjà. */
  onMenu?: () => void;
  /** `repeat` : seulement à la création. */
  onSave: (data: BlockFormData, repeat: Repeat | null) => string | null;
  onClose: () => void;
}) {
  const t = useT();
  const [form, setForm] = useState<BlockFormData>(initial);
  const [when, setWhen] = useState<When>(initial.specific_date ? "jour" : "semaine");
  const [days, setDays] = useState<number[]>([initial.day_of_week]);
  const [err, setErr] = useState<string | null>(null);
  const set = (patch: Partial<BlockFormData>) => setForm((f) => ({ ...f, ...patch }));
  const end = form.end_time === "24:00" ? "00:00" : form.end_time;
  const minutes = toMin(end === "00:00" ? "24:00" : end) - toMin(form.start_time);
  const over = overlapsFor(form);
  const slot = over.length > 0 && freeSlotFor ? freeSlotFor(form) : null;
  const kind = blockKind(form);

  function save() {
    if (!form.label.trim()) return setErr("Donne un nom à ce bloc.");
    if (minutes <= 0) return setErr("L'heure de fin doit être après l'heure de début.");
    setErr(null);
    const repeat: Repeat | null = editing ? null : when === "jour" ? { kind: "jour" } : { kind: "jours", days: when === "tous" ? ALL_DAYS : when === "choix" ? days : [form.day_of_week] };
    const { specific_date, ...rest } = form;
    const once = editing ? !!initial.specific_date : when === "jour";
    const res = onSave({ ...rest, ...(once ? { specific_date: specific_date ?? date } : {}), label: form.label.trim(), end_time: end === "00:00" ? "24:00" : end, notes: form.notes?.trim() || null }, repeat);
    if (res) setErr(res);
  }

  const setDate = (d: string) => set({ specific_date: d, day_of_week: new Date(`${d}T12:00:00Z`).getUTCDay() || 7 });
  const chip = (w: When, label: string) => <button key={w} type="button" className="ep-chip" aria-pressed={when === w} onClick={() => setWhen(w)}>{label}</button>;
  const once = editing ? !!initial.specific_date : when === "jour";

  return (
    <Sheet
      label={t(editing ? "Modifier le bloc" : "Nouveau bloc")}
      onClose={onClose}
      footer={<button type="submit" form="bloc" className="ep-btn-primary w-full">{t("Enregistrer")}</button>}
    >
      <form id="bloc" className="ep-form ep-ag-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {onMenu && <button type="button" className="ep-round-btn ep-ag-more" onClick={onMenu} aria-label={t("Répéter, dupliquer, supprimer")} title={t("Répéter, dupliquer, supprimer")}><MoreHorizontal size={20} aria-hidden /></button>}
        {/* Changer le début garde la durée : la fin suit. */}
        <div className="ep-ag-times">
          <TimeField value={form.start_time} label={t("Début")} onChange={(v) => setForm((f) => ({ ...f, start_time: v, end_time: shiftEnd(f.start_time, f.end_time, v) }))} />
          <span aria-hidden>–</span>
          <TimeField value={end} label={t("Fin")} onChange={(v) => set({ end_time: v })} />
        </div>
        <div className="ep-chips" role="group" aria-label={t("Durée")}>
          {DURATIONS.map((m) => <button key={m} type="button" className="ep-chip" aria-pressed={minutes === m} onClick={() => set({ end_time: hhmm(Math.min(1440, toMin(form.start_time) + m)) })}>{durationLabel(m)}</button>)}
        </div>
        {over.length > 0 && (
          <p className="ep-ag-over">{t("Chevauche")} {over.join(", ")}{slot && <button type="button" onClick={() => set({ start_time: slot.start, end_time: slot.end })}>{t("Mettre à {h}", { h: slot.start })}</button>}</p>
        )}

        <input className="ep-build-input" value={form.label} onChange={(e) => set({ label: e.target.value })} maxLength={80} placeholder={t("Cours, montage, courses…")} aria-label={t("Nom")} />

        {!editing && (
          <div className="ep-chips" role="group" aria-label={t("Répéter")}>
            {date && chip("jour", t("Une seule fois"))}
            {chip("semaine", t("Chaque {jour}", { jour: t(DAY_LABELS[form.day_of_week]).toLowerCase() }))}
            {chip("tous", t("Tous les jours"))}
            {chip("choix", t("Choisir les jours"))}
          </div>
        )}
        {once && (form.specific_date ?? date) && <DateField value={(form.specific_date ?? date)!} onChange={setDate} label={t("Date")} />}
        {!editing && when === "choix" && (
          <div className="ep-days" role="group" aria-label={t("Jours")}>
            {ALL_DAYS.map((d) => <button key={d} type="button" aria-pressed={days.includes(d)} aria-label={t(DAY_LABELS[d])} onClick={() => setDays((x) => (x.includes(d) ? (x.length > 1 ? x.filter((y) => y !== d) : x) : [...x, d].sort()))}>{t(DAY_LABELS[d]).slice(0, 1)}</button>)}
          </div>
        )}
        {editing && !once && (
          <div className="ep-days" role="group" aria-label={t("Jour")}>
            {ALL_DAYS.map((d) => <button key={d} type="button" aria-pressed={form.day_of_week === d} aria-label={t(DAY_LABELS[d])} onClick={() => set({ day_of_week: d })}>{t(DAY_LABELS[d]).slice(0, 1)}</button>)}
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
