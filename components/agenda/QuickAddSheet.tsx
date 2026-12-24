"use client";

// Poser un bloc (24/12, « beaucoup trop de boutons ») : l'heure, puis une
// pastille par type. On touche, c'est posé avec sa durée habituelle ; on le
// règle ensuite en l'ouvrant, on l'étire ou on le glisse dans l'agenda.

import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import { AGENDA_ICON_MAP } from "@/lib/agenda-presets";
import { KIND_STYLE, MEAL_SLOT_NAMES, MEAL_SLOT_ORDER, clockLabel, defaultMealAbs, durationLabel, type AgendaPrefs, type DayWindow, type TemplateBlock } from "@/lib/agenda-engine";
import { dietSlotsForDay, sessionForDay, type AgendaContext } from "@/lib/agenda-links";

export interface RecentBlock {
  label: string;
  icon: string | null;
  color: string;
  minutes: number;
  link_ref: string | null;
  tasks: string[];
  notify: boolean;
}

export default function QuickAddSheet({ col, start: initialStart, gapEnd, window: w, prefs, ctx, recents, onceLabel, defaultOnce = false, onCreate, onMore, onClose }: {
  col: number;
  start: number;
  gapEnd: number | null;
  window: DayWindow;
  prefs: AgendaPrefs;
  ctx: AgendaContext;
  recents: RecentBlock[];
  /** « Aujourd'hui », « Mardi » : absent = pas de choix. */
  onceLabel?: string;
  defaultOnce?: boolean;
  onCreate: (b: TemplateBlock, once: boolean) => void;
  onMore: (prefill: Partial<TemplateBlock> & { s: number; e: number }, once: boolean) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [start, setStart] = useState(initialStart);
  const [once, setOnce] = useState(defaultOnce);
  const session = sessionForDay(ctx, col);
  const daySlots = dietSlotsForDay(ctx, col);
  const slot = [...(daySlots.length ? daySlots : MEAL_SLOT_ORDER)].sort((a, b) => Math.abs(defaultMealAbs(a, w) - start) - Math.abs(defaultMealAbs(b, w) - start))[0] ?? "lunch";
  const work = prefs.work[0];

  const make = (label: string, icon: string, color: string, minutes: number, more: Partial<TemplateBlock> = {}): TemplateBlock => ({ s: start, e: start + minutes, label, icon, color, tasks: [], notes: null, link_ref: null, notify: prefs.notify, ...more });
  const types: { name: string; block: TemplateBlock }[] = [
    { name: session?.label ?? "Séance", block: make(session ? `Séance : ${session.label}` : "Séance", "salle", KIND_STYLE.seance.color, prefs.sessionMinutes, { link_ref: session?.label ?? null }) },
    { name: MEAL_SLOT_NAMES[slot] ?? "Repas", block: make(MEAL_SLOT_NAMES[slot] ?? "Repas", "repas", KIND_STYLE.repas.color, prefs.mealMinutes, { link_ref: slot }) },
    { name: work?.label ?? "Travail", block: make(work?.label ?? "Travail", "travail", KIND_STYLE.travail.color, 60, { tasks: work?.tasks ?? [] }) },
    { name: "Marche", block: make("Marche", "pas", KIND_STYLE.trajet.color, 30, { link_ref: "marche", notify: false }) },
    { name: "Rendez-vous", block: make("Rendez-vous", "rendezvous", "var(--ep-pink)", 30, { notify: true }) },
    { name: "Étude", block: make("Étude", "etude", KIND_STYLE.travail.color, 60) },
    { name: "Pause", block: make("Pause", "pause", KIND_STYLE.pause.color, 15, { notify: false }) },
  ];
  // Déjà proposé au-dessus : on ne le montre pas deux fois.
  const known = new Set(types.map((x) => x.block.label));
  const usual = recents.filter((r) => !known.has(r.label) && !types.some((x) => x.name === r.label)).slice(0, 4);
  const free = gapEnd !== null && gapEnd > start && gapEnd - start <= 120 ? gapEnd - start : 60;

  return (
    <Sheet label={t("Ajouter un bloc")} onClose={onClose}>
      <div className="ep-ag-quick">
        <div className="ep-ag-times">
          <input data-big type="time" required value={clockLabel(start)} aria-label={t("Début")} className="ep-rem-time" onChange={(e) => { const [h, m] = e.target.value.split(":").map(Number); if (Number.isFinite(h)) setStart(Math.floor(initialStart / 1440) * 1440 + h * 60 + m); }} />
        </div>
        {onceLabel && (
          <div className="ep-seg" role="group" aria-label={t("Quand")}>
            <button type="button" aria-pressed={once} onClick={() => setOnce(true)}>{onceLabel}</button>
            <button type="button" aria-pressed={!once} onClick={() => setOnce(false)}>{t("Chaque semaine")}</button>
          </div>
        )}
        <div className="ep-ag-kinds">
          {types.map(({ name, block }) => {
            const Icon = AGENDA_ICON_MAP[block.icon!];
            return <button key={block.icon} type="button" style={{ "--hue": block.color } as React.CSSProperties} onClick={() => onCreate(block, once)}><i><Icon size={23} aria-hidden /></i><span>{t(name)}</span></button>;
          })}
          <button type="button" style={{ "--hue": "var(--ep-ink)" } as React.CSSProperties} onClick={() => onMore({ s: start, e: start + free }, once)}><i><MoreHorizontal size={23} aria-hidden /></i><span>{t("Autre")}</span></button>
        </div>
        {usual.length > 0 && (
          <div className="ep-chips" style={{ marginTop: 22 }}>
            {usual.map((r) => <button key={r.label} type="button" className="ep-chip" onClick={() => onCreate({ s: start, e: start + r.minutes, label: r.label, icon: r.icon, color: r.color, tasks: r.tasks, notes: null, notify: r.notify, link_ref: r.link_ref }, once)}>{r.label} <small>{durationLabel(r.minutes)}</small></button>)}
          </div>
        )}
      </div>
    </Sheet>
  );
}
