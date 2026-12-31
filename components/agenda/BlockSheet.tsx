"use client";

// Une seule fiche pour un bloc (24/12, « les repas, je peux pas les modifier »,
// « beaucoup trop complexe ») : on touche un bloc, son nom et ses heures se
// changent là, tout de suite. Fermer enregistre, et « Annuler » reste possible
// dans le message du bas. Le type, la note, le rappel et les jours sont dans
// « Plus ».

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Play, Plus, Trash2, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import DateField from "@/components/ui/DateField";
import TimeField from "@/components/ui/TimeField";
import ReachSeg from "@/components/agenda/ReachSeg";
import { AGENDA_ICON_MAP, AGENDA_PRESETS } from "@/lib/agenda-presets";
import { nameOf, shownColor } from "@/lib/agenda-look";
import { ALL_DAYS, DAY_LABELS, MEAL_SLOT_NAMES, MEAL_SLOT_ORDER, TRAVEL_MODES, blockKind, durationLabel, formatSteps, hhmm, mealSlotOf, shiftEnd, toMin, travelModeOf, travelSteps, type Placed } from "@/lib/agenda-engine";
import type { Reach } from "@/lib/agenda-flow";
import { mealItemsFor, resolveSession, type AgendaContext } from "@/lib/agenda-links";
import { useStartSession } from "@/hooks/useStartSession";
import type { ScheduleBlock } from "@/utils/agenda";
import type { BlockFormData } from "@/components/agenda/types";

const DURATIONS = [15, 30, 45, 60, 90, 120];
const minutesOf = (f: BlockFormData) => (f.end_time === "00:00" ? 1440 : toMin(f.end_time)) - toMin(f.start_time);

export interface SheetSave { data: BlockFormData; reach: Reach; /** Jours choisis à la main, sinon null. */ days: number[] | null }

export default function BlockSheet({ placed, initial, date, usualDays, defaultReach, ctx, space, editable, completedKeys, canCheck, destination, follows, onToggleTask, onSetTasks, onSave, onDelete, onClose }: {
  /** Le bloc touché ; null pour un nouveau. */
  placed: Placed<ScheduleBlock> | null;
  initial: BlockFormData;
  /** La date touchée dans l'agenda. */
  date: string | null;
  /** Jours où il revient déjà. */
  usualDays: number[];
  defaultReach: Reach;
  ctx: AgendaContext;
  space: "coach" | "client";
  editable: boolean;
  completedKeys: Set<string>;
  canCheck: boolean;
  /** Page à ouvrir pour un bloc sans contenu lié (formations, bilan...). */
  destination?: { label: string; href: string } | null;
  /** Ce qui se décale autour, avec ces heures (« Montage 21:00 »). */
  follows: (f: BlockFormData) => string[];
  onToggleTask?: (key: string) => void;
  onSetTasks?: (tasks: string[], removedIndex?: number) => void;
  onSave: (s: SheetSave) => void;
  onDelete?: (reach: Reach) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [form, setForm] = useState<BlockFormData>(initial);
  const [reach, setReach] = useState<Reach>(defaultReach);
  const [days, setDays] = useState<number[] | null>(null);
  const [more, setMore] = useState(!placed);
  const [newTask, setNewTask] = useState("");
  const set = (patch: Partial<BlockFormData>) => setForm((f) => ({ ...f, ...patch }));

  const kind = blockKind(form);
  const col = placed?.col ?? form.day_of_week;
  const minutes = minutesOf(form);
  const me = space === "coach" ? "/dashboard/coach/moi" : "/dashboard/client";
  const { start, loading: starting, error: startError } = useStartSession(`${me}/logbook`);

  const session = placed && kind === "seance" ? resolveSession(ctx, placed.block, col).session : null;
  const slot = kind === "repas" ? mealSlotOf(form) : null;
  const foods = slot ? mealItemsFor(ctx, col, slot) : [];
  const steps = kind === "trajet" ? travelSteps(travelModeOf(form), minutes) : 0;
  const tasks = placed?.block.tasks ?? [];
  const Icon = AGENDA_ICON_MAP[form.icon ?? ""] ?? null;

  const changed = JSON.stringify(form) !== JSON.stringify(initial) || days !== null || (!!initial.specific_date && !!placed && reach !== "jour");
  const valid = minutes > 0 && !!form.label.trim();
  const dirty = editable && valid && (changed || !placed);
  const around = editable && changed && valid ? follows(form) : [];

  function close(save = dirty && !!placed) {
    if (!save) return onClose();
    onSave({ data: { ...form, label: form.label.trim(), end_time: form.end_time === "00:00" ? "24:00" : form.end_time, notes: form.notes?.trim() || null }, reach, days });
  }

  // En bas, une seule action : enregistrer si on a changé quelque chose, sinon ce que ce bloc sert à faire.
  const go = (href: string, label: string) => <Link href={href} onClick={onClose} className="ep-btn-primary w-full">{t(label)}</Link>;
  let action: React.ReactNode = null;
  if (dirty || (!placed && editable)) action = <button type="button" className="ep-btn-primary w-full" disabled={!valid} onClick={() => close(true)}>{t("Enregistrer")}</button>;
  else if (session && editable && ctx.programId) {
    action = (
      <button type="button" disabled={starting} onClick={() => start({ dayLabel: session.label, programId: ctx.programId!, muscleGroups: session.muscleGroups })} className="ep-btn-primary w-full">
        <Play size={18} aria-hidden /> {t(starting ? "Démarrage…" : "Démarrer")}
      </button>
    );
  } else if (kind === "seance") action = go(space === "coach" ? `${me}/programme` : `${me}/program`, "Voir mon programme");
  else if (slot) action = go(`${me}/nutrition?repas=${slot}`, "Ouvrir ce repas");
  else if (destination) action = go(destination.href, destination.label);

  const setDate = (d: string) => set({ specific_date: d, day_of_week: new Date(`${d}T12:00:00Z`).getUTCDay() || 7 });
  const shownDays = days ?? (usualDays.length ? usualDays : [form.day_of_week]);

  return (
    <Sheet label={form.label || t("Nouveau bloc")} onClose={() => close()} footer={action || undefined}>
      <form className="ep-ag-sheet" style={{ "--hue": shownColor(form) } as React.CSSProperties} onSubmit={(e) => { e.preventDefault(); if (dirty) close(true); }}>
        <div className="ep-ag-name">
          {Icon && <i aria-hidden><Icon size={20} /></i>}
          {editable ? (
            <input value={nameOf(form)} onChange={(e) => set({ label: kind === "seance" && /^Séance : /.test(form.label) ? `Séance : ${e.target.value}` : e.target.value })} maxLength={80} placeholder={t("Cours, montage, courses…")} aria-label={t("Nom")} data-big="" enterKeyHint="done" />
          ) : <h2>{nameOf(form)}</h2>}
        </div>

        {editable ? (
          <>
            {/* Changer le début garde la durée : la fin suit. */}
            <div className="ep-ag-times">
              <TimeField value={form.start_time} label={t("Début")} onChange={(v) => setForm((f) => ({ ...f, start_time: v, end_time: shiftEnd(f.start_time, f.end_time, v) }))} />
              <span aria-hidden>à</span>
              <TimeField value={form.end_time === "24:00" ? "00:00" : form.end_time} label={t("Fin")} onChange={(v) => set({ end_time: v })} />
            </div>
            <div className="ep-ag-durations" role="group" aria-label={t("Durée")}>
              {DURATIONS.map((m) => <button key={m} type="button" aria-pressed={minutes === m} onClick={() => set({ end_time: hhmm(Math.min(1440, toMin(form.start_time) + m)) })}>{durationLabel(m)}</button>)}
            </div>
            {minutes <= 0 && <p role="alert" className="ep-ag-around" data-bad="">{t("L'heure de fin doit être après l'heure de début.")}</p>}
            {around.length > 0 && <p className="ep-ag-around">{t("Le reste suit : {liste}", { liste: around.join(", ") })}</p>}
            {days === null && <ReachSeg reach={reach} day={form.day_of_week} onReach={setReach} />}
          </>
        ) : <p className="ep-ag-when">{t(DAY_LABELS[col])}, {form.start_time} à {form.end_time}</p>}

        {!editable && form.notes && <p className="ep-ag-note ep-selectable">{form.notes}</p>}
        {editable && !more && form.notes && <p className="ep-ag-note" onClick={() => setMore(true)}>{form.notes}</p>}
        {steps > 0 && <p className="ep-ag-note">~{formatSteps(steps)} {t("pas")}</p>}

        {session && session.exercises.length > 0 && (
          <ol className="ep-ag-list">
            {session.exercises.map((ex, i) => <li key={i}><span>{ex.name}</span>{ex.sets ? <small>{ex.sets} × {ex.reps ?? "?"}</small> : null}</li>)}
          </ol>
        )}
        {foods.length > 0 && (
          <ul className="ep-ag-list">
            {foods.map((f, i) => <li key={i}><span>{f.name}</span><small>{Math.round(f.grams)} g</small></li>)}
          </ul>
        )}

        {/* Sous-tâches cochables (mêmes clés que la carte « En ce moment »). */}
        {placed && tasks.length > 0 && (
          <ul className="ep-ag-list" data-tasks="">
            {tasks.map((task, i) => {
              const key = `${placed.block.id}:${i}`;
              const done = completedKeys.has(key);
              return (
                <li key={key} data-done={done || undefined}>
                  <button type="button" disabled={!canCheck} aria-pressed={done} onClick={() => onToggleTask?.(key)}><i aria-hidden>{done && <Check size={14} strokeWidth={3} />}</i><span>{task}</span></button>
                  {editable && onSetTasks && <button type="button" aria-label={t("Retirer la tâche")} onClick={() => onSetTasks(tasks.filter((_, j) => j !== i), i)}><X size={16} aria-hidden /></button>}
                </li>
              );
            })}
          </ul>
        )}
        {placed && editable && onSetTasks && kind !== "seance" && kind !== "repas" && kind !== "trajet" && (
          <div className="ep-ag-add">
            <Plus size={18} aria-hidden />
            <input value={newTask} onChange={(e) => setNewTask(e.target.value)} onKeyDown={(e) => { if (e.key !== "Enter") return; e.preventDefault(); const v = newTask.trim(); if (!v) return; setNewTask(""); onSetTasks([...tasks, v]); }} placeholder={t("Ajouter une tâche")} aria-label={t("Ajouter une tâche")} enterKeyHint="done" />
          </div>
        )}

        {editable && (
          <div className="ep-ag-more-rows">
            <button type="button" className="ep-ag-switch" aria-expanded={more} onClick={() => setMore((v) => !v)}><span>{t("Plus")}</span><ChevronDown size={18} aria-hidden data-open={more || undefined} /></button>
            {more && (
              <div className="ep-ag-more">
                {reach === "jour" && days === null && (form.specific_date ?? date) ? (
                  <DateField value={(form.specific_date ?? date)!} onChange={setDate} label={t("Date")} />
                ) : (
                  <div className="ep-days" role="group" aria-label={t("Jours")}>
                    {ALL_DAYS.map((d) => <button key={d} type="button" aria-pressed={shownDays.includes(d)} aria-label={t(DAY_LABELS[d])} onClick={() => setDays(shownDays.includes(d) ? (shownDays.length > 1 ? shownDays.filter((x) => x !== d) : shownDays) : [...shownDays, d].sort())}>{t(DAY_LABELS[d]).slice(0, 1)}</button>)}
                  </div>
                )}
                <div className="ep-ag-types" role="group" aria-label={t("Type")}>
                  {AGENDA_PRESETS.map((p) => (
                    <button key={p.key} type="button" aria-pressed={form.icon === p.key} aria-label={t(p.label)} title={t(p.label)} style={{ "--hue": shownColor({ icon: p.key, label: "", color: p.color }) } as React.CSSProperties} onClick={() => form.icon !== p.key && set({ icon: p.key, color: p.color, link_ref: null, label: form.label.trim() ? form.label : p.label })}><p.icon size={20} aria-hidden /></button>
                  ))}
                </div>
                {kind === "repas" && (
                  <div className="ep-chips" role="group" aria-label={t("Repas")}>
                    {MEAL_SLOT_ORDER.map((sl) => <button key={sl} type="button" className="ep-chip" aria-pressed={slot === sl} onClick={() => set({ link_ref: sl, label: MEAL_SLOT_NAMES[sl] })}>{t(MEAL_SLOT_NAMES[sl])}</button>)}
                  </div>
                )}
                {kind === "trajet" && (
                  <div className="ep-chips" role="group" aria-label={t("Trajet")}>
                    {TRAVEL_MODES.map((m) => <button key={m.key} type="button" className="ep-chip" aria-pressed={travelModeOf(form) === m.key} onClick={() => set({ link_ref: m.key, icon: m.key === "marche" ? "pas" : "trajet" })}>{t(m.label)}</button>)}
                  </div>
                )}
                <textarea className="ep-input" rows={2} value={form.notes ?? ""} onChange={(e) => set({ notes: e.target.value || null })} placeholder={t("Une note")} aria-label={t("Une note")} style={{ width: "100%", resize: "vertical" }} />
                <button type="button" role="switch" aria-checked={form.notify} className="ep-ag-switch" onClick={() => set({ notify: !form.notify })}><span>{t("Me prévenir au début")}</span><span className="ep-switch" aria-checked={form.notify} aria-hidden><i /></span></button>
              </div>
            )}
            {placed && onDelete && <button type="button" className="ep-ag-switch" data-danger="" onClick={() => onDelete(reach)}><span>{t("Supprimer")}</span><Trash2 size={18} aria-hidden /></button>}
          </div>
        )}
        {startError && <p role="alert" className="m-0 mt-3 text-[14px] text-(--ep-bad)">{t(startError)}</p>}
      </form>
    </Sheet>
  );
}
