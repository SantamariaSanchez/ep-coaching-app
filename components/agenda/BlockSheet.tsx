"use client";

// Fiche d'un bloc, refaite le 24/12 (« beaucoup trop de boutons partout ») :
// l'heure, ce qu'il y a vraiment dedans (exercices, aliments, tâches), et une
// seule action en bas. Modifier, copier et supprimer sont 3 icônes ; bouger se
// fait en glissant le bloc dans l'agenda.

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, Pencil, Play, Plus, Trash2, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import { DAY_LABELS, blockKind, clockLabel, formatSteps, mealSlotOf, travelModeOf, travelSteps, type Placed } from "@/lib/agenda-engine";
import { mealItemsFor, resolveSession, type AgendaContext } from "@/lib/agenda-links";
import type { Scope } from "@/lib/agenda-bulk";
import { useStartSession } from "@/hooks/useStartSession";
import type { ScheduleBlock } from "@/utils/agenda";

export interface BlockSheetHandlers {
  onSetTasks?: (tasks: string[], removedIndex?: number) => Promise<string | null>;
  onToggleTask?: (key: string) => void;
  onCopy?: () => void;
  onEdit?: () => void;
  onDelete?: (scope: Scope) => void;
}

const hueOf = (kind: ReturnType<typeof blockKind>) => (kind === "seance" ? "seance" : kind === "repas" ? "kcal" : kind === "trajet" ? "pas" : undefined);

export default function BlockSheet({ placed, ctx, space, editable, isToday, completedKeys, canCheck, destination, handlers, onClose }: {
  /** Page à ouvrir pour un bloc sans contenu lié (formations, bilan...). */
  destination?: { label: string; href: string } | null;
  placed: Placed<ScheduleBlock>;
  ctx: AgendaContext;
  space: "coach" | "client";
  editable: boolean;
  isToday: boolean;
  completedKeys: Set<string>;
  canCheck: boolean;
  handlers: BlockSheetHandlers;
  onClose: () => void;
}) {
  const t = useT();
  const b = placed.block;
  const kind = blockKind(b);
  const me = space === "coach" ? "/dashboard/coach/moi" : "/dashboard/client";
  const { start, loading: starting, error: startError } = useStartSession(`${me}/logbook`);
  const [newTask, setNewTask] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const tasks = b.tasks ?? [];
  const session = kind === "seance" ? resolveSession(ctx, b, placed.col).session : null;
  const slot = kind === "repas" ? mealSlotOf(b) : null;
  const foods = slot ? mealItemsFor(ctx, placed.col, slot) : [];
  const steps = kind === "trajet" ? travelSteps(travelModeOf(b), placed.e - placed.s) : 0;

  async function saveTasks(next: string[], removed?: number) {
    setErr(null);
    const e = await handlers.onSetTasks?.(next, removed);
    if (e) setErr(e);
  }

  // Une seule action : ce que la personne vient faire en ouvrant ce bloc.
  const go = (href: string, label: string) => <Link href={href} onClick={onClose} className="ep-btn-primary w-full">{t(label)}</Link>;
  let action: React.ReactNode = null;
  if (session && editable && ctx.programId) {
    action = (
      <button type="button" disabled={starting} onClick={() => start({ dayLabel: session.label, programId: ctx.programId!, muscleGroups: session.muscleGroups })} className="ep-btn-primary w-full">
        <Play size={18} aria-hidden /> {t(starting ? "Démarrage…" : "Démarrer")}
      </button>
    );
  } else if (kind === "seance") action = go(space === "coach" ? `${me}/programme` : `${me}/program`, "Voir mon programme");
  else if (slot) action = go(`${me}/nutrition?repas=${slot}`, "Ouvrir ce repas");
  else if (destination) action = go(destination.href, destination.label);

  return (
    <Sheet label={b.label} onClose={onClose} footer={action || undefined}>
      <div className="ep-ag-sheet" data-hue={hueOf(kind)}>
        <h2 className="ep-sheet-title">{b.label}</h2>
        <p className="ep-ag-when">{t(DAY_LABELS[placed.col])}, {clockLabel(placed.s)} – {clockLabel(placed.e)}</p>

        {editable && !asking && (
          <div className="ep-ag-tools">
            {handlers.onEdit && <button type="button" className="ep-round-btn" onClick={handlers.onEdit} aria-label={t("Modifier")} title={t("Modifier")}><Pencil size={18} aria-hidden /></button>}
            {handlers.onCopy && <button type="button" className="ep-round-btn" onClick={handlers.onCopy} aria-label={t("Copier")} title={t("Copier")}><Copy size={18} aria-hidden /></button>}
            {handlers.onDelete && <button type="button" className="ep-round-btn" onClick={() => (b.specific_date ? handlers.onDelete!("toujours") : setAsking(true))} aria-label={t("Supprimer")} title={t("Supprimer")}><Trash2 size={18} aria-hidden /></button>}
          </div>
        )}
        {asking && (
          <div className="ep-ag-tools">
            <button type="button" className="ep-btn-secondary flex-1" onClick={() => handlers.onDelete!("jour")}>{t(isToday ? "Aujourd'hui" : "Ce jour")}</button>
            <button type="button" className="ep-btn-secondary flex-1" onClick={() => handlers.onDelete!("toujours")}>{t("Chaque semaine")}</button>
            <button type="button" className="ep-round-btn" onClick={() => setAsking(false)} aria-label={t("Annuler")}><X size={18} aria-hidden /></button>
          </div>
        )}

        {b.notes && <p className="ep-ag-note ep-selectable">{b.notes}</p>}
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
        {tasks.length > 0 && (
          <ul className="ep-ag-list" data-tasks="">
            {tasks.map((task, i) => {
              const key = `${b.id}:${i}`;
              const done = completedKeys.has(key);
              return (
                <li key={key} data-done={done || undefined}>
                  <button type="button" disabled={!canCheck} aria-pressed={done} onClick={() => handlers.onToggleTask?.(key)}><i aria-hidden>{done && <Check size={14} strokeWidth={3} />}</i><span>{task}</span></button>
                  {editable && handlers.onSetTasks && <button type="button" aria-label={t("Retirer la tâche")} onClick={() => void saveTasks(tasks.filter((_, j) => j !== i), i)}><X size={16} aria-hidden /></button>}
                </li>
              );
            })}
          </ul>
        )}
        {editable && handlers.onSetTasks && kind !== "seance" && kind !== "repas" && (
          <form className="ep-ag-add" onSubmit={(e) => { e.preventDefault(); const v = newTask.trim(); if (!v) return; setNewTask(""); void saveTasks([...tasks, v]); }}>
            <Plus size={18} aria-hidden />
            <input value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder={t("Ajouter une tâche")} aria-label={t("Ajouter une tâche")} enterKeyHint="done" />
          </form>
        )}
        {(err || startError) && <p role="alert" className="m-0 mt-3 text-[14px] text-(--ep-bad)">{t(err ?? startError ?? "")}</p>}
      </div>
    </Sheet>
  );
}
