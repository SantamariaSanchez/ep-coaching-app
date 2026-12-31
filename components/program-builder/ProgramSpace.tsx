"use client";

// L'espace de création d'un programme (24/12, « je suis pas dans l'espace
// vraiment dédié ») : plein écran, une séance à la fois, tout à portée de
// pouce. En haut fermer et enregistrer, puis les séances, puis les exercices.

import { useScrollLock } from "@/lib/scroll-lock";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Reorder, useDragControls } from "framer-motion";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, BarChart3, Bell, BellOff, BookmarkPlus, ClipboardList, Copy, Ellipsis, Loader2, NotebookPen, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import NotesPeek from "@/components/notes/NotesPeek";
import { focusGap } from "@/lib/program-focus";
import { volumeColor } from "./ClientContextPanel";
import QuickStart, { type QuickAnswers } from "./QuickStart";
import { isRowFilled, type SheetDay } from "./sheet-model";

const none = () => () => {};

export default function ProgramSpace({ name, onName, days, currentId, onCurrent, onAddDay, onOrder, onDuplicateDay, onRemoveDay, self, children, onAddExercise, canSave, saving, saveLabel, onSave, onClose, error, volume, volumeBefore, priority, quick, onCreate, onBlank, templates, onTemplate, onSaveTemplate, onDeleteProgram, notify, onNotify, clientName, panel }: {
  name: string;
  onName: (v: string) => void;
  days: SheetDay[];
  currentId: string | null;
  onCurrent: (id: string) => void;
  onAddDay: () => void;
  onOrder: (days: SheetDay[]) => void;
  onDuplicateDay: (index: number) => void;
  onRemoveDay: (index: number) => void;
  /** Je programme pour moi : ma fiche est montrée avec mes notes. */
  self: boolean;
  /** La séance ouverte. */
  children: React.ReactNode;
  onAddExercise: () => void;
  canSave: boolean;
  saving: boolean;
  saveLabel: string;
  onSave: () => void;
  onClose: () => void;
  error: string | null;
  volume: Record<string, number>;
  volumeBefore: Record<string, number>;
  /** Les muscles choisis en priorité dans « Mon appli ». */
  priority: string[];
  quick: { initial: QuickAnswers; busy: boolean; self: boolean; rhythm?: { done28d: number; since28d: boolean } | null };
  onCreate: (a: QuickAnswers) => void;
  onBlank: () => void;
  templates: { id: string; name: string; sessions: number }[];
  onTemplate: (id: string) => void;
  onSaveTemplate?: (name: string) => Promise<boolean>;
  /** Programme déjà enregistré : le retirer en entier. */
  onDeleteProgram?: () => void;
  /** Côté coach : la cliente reçoit une notification. */
  notify?: boolean;
  onNotify?: (v: boolean) => void;
  clientName?: string;
  /** Fiche de la cliente. */
  panel?: React.ReactNode;
}) {
  const t = useT();
  const mounted = useSyncExternalStore(none, () => true, () => false);
  const [sheet, setSheet] = useState<"menu" | "auto" | "modeles" | "volume" | "garder" | "fiche" | "notes" | null>(null);
  const [templateName, setTemplateName] = useState("");
  const strip = useRef<HTMLDivElement>(null);
  const empty = days.length === 0;

  useScrollLock();
  useEffect(() => {
    strip.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [currentId, days.length]);

  // Souris : la molette fait défiler la rangée des séances.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [mounted, empty]);
  const move = (i: number, dir: -1 | 1) => {
    const next = [...days];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    onOrder(next);
  };
  const [hold, holdMenu] = useHoldMenu<number>((i) => ({
    title: days[i]?.label || t("Séance"),
    actions: [
      i > 0 && { label: "Avancer", icon: ArrowLeft, run: () => move(i, -1) },
      i < days.length - 1 && { label: "Reculer", icon: ArrowRight, run: () => move(i, 1) },
      { label: "Dupliquer", icon: Copy, run: () => onDuplicateDay(i) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => onRemoveDay(i) },
    ],
  }));

  if (!mounted) return null;
  const groups = Object.keys({ ...volumeBefore, ...volume }).sort((a, b) => (volume[b] ?? 0) - (volume[a] ?? 0));
  const top = Math.max(1, ...groups.map((g) => volume[g] ?? 0));
  const gap = focusGap(volume, priority);
  const row = (label: string, Icon: typeof Plus, run: () => void, bad = false) => (
    <button type="button" className="ep-group-row" onClick={run}><Icon size={21} aria-hidden style={bad ? { color: "var(--ep-bad)" } : undefined} /><span className="ep-group-text"><strong style={bad ? { color: "var(--ep-bad)" } : undefined}>{t(label)}</strong></span></button>
  );

  return createPortal(
    <div className="ep-space" role="dialog" aria-modal="true" aria-label={t("Créer le programme")}>
      <header className="ep-space-bar">
        <button type="button" className="ep-round-btn" onClick={onClose} aria-label={t("Fermer")}><X size={21} aria-hidden /></button>
        <input value={name} onChange={(e) => onName(e.target.value)} placeholder={t("Nom du programme")} aria-label={t("Nom du programme")} />
        {!empty && <button type="button" className="ep-round-btn" onClick={() => setSheet("menu")} aria-label={t("Plus")}><Ellipsis size={21} aria-hidden /></button>}
        {!empty && <button type="button" className="ep-space-save" onClick={onSave} disabled={!canSave || saving}>{saving ? <Loader2 size={18} className="animate-spin" aria-label={t("Un instant…")} /> : saveLabel}</button>}
      </header>

      {!empty && (
        <div ref={strip} className="ep-space-tabs" role="tablist" aria-label={t("Séances")}>
          <Reorder.Group as="div" axis="x" values={days} onReorder={onOrder} className="contents">
            {days.map((d, i) => <Tab key={d.id} day={d} name={d.label || `${t("Séance")} ${i + 1}`} on={d.id === currentId} hold={hold(i)} onOpen={() => onCurrent(d.id)} />)}
          </Reorder.Group>
          {days.length < 7 && <button type="button" data-add onClick={onAddDay} aria-label={t("Ajouter une séance")} title={t("Ajouter une séance")}><Plus size={19} aria-hidden /></button>}
        </div>
      )}

      <div className="ep-space-page">
        {error && <p role="alert" className="ep-space-error">{error}</p>}
        {empty ? (
          <div className="ep-space-start" >
            <button type="button" onClick={() => setSheet("auto")}><Pic name="cible" size={60} /><strong>{t("Sur mesure")}</strong></button>
            <button type="button" onClick={onBlank}><Pic name="haltere" size={60} /><strong>{t("De 0")}</strong></button>
            {templates.length > 0 && <button type="button" onClick={() => setSheet("modeles")}><Pic name="logbook" size={60} /><strong>{t("Un modèle")}</strong></button>}
            {onDeleteProgram && <button type="button" className="ep-link-danger" onClick={onDeleteProgram}><Trash2 size={18} aria-hidden />{t("Supprimer le programme")}</button>}
          </div>
        ) : (
          <>
            {children}
            {gap && (
              <button type="button" className="ep-group-row" style={{ marginTop: 16, paddingInline: 0 }} onClick={() => setSheet("volume")}>
                <Pic name="cible" size={44} />
                <span className="ep-group-text">
                  <strong>{t("{m} en priorité", { m: t(gap.muscle) })}</strong>
                  <small>{t("{a} séries par semaine. {o} : {b}.", { a: gap.sets, b: gap.otherSets, o: t(gap.other) })}</small>
                </span>
              </button>
            )}
          </>
        )}
      </div>

      {!empty && (
        <div className="ep-space-tools ep-glass">
          <button type="button" onClick={() => setSheet("volume")} aria-label={t("Séries par muscle")} title={t("Séries par muscle")}><BarChart3 size={21} aria-hidden /></button>
          <button type="button" onClick={() => setSheet("auto")} aria-label={t("Remplir sur mesure")} title={t("Remplir sur mesure")}><Sparkles size={21} aria-hidden /></button>
          <button type="button" onClick={() => setSheet("notes")} aria-label={t("Mes notes")} title={t("Mes notes")}><NotebookPen size={20} aria-hidden /></button>
          {panel && <button type="button" onClick={() => setSheet("fiche")} aria-label={`${t("Fiche")} ${clientName ?? ""}`} title={t("Fiche")}><ClipboardList size={21} aria-hidden /></button>}
          {onNotify && <button type="button" onClick={() => onNotify(!notify)} aria-pressed={notify} aria-label={`${t("Prévenir")} ${clientName ?? ""}`} title={t("Prévenir")}>{notify ? <Bell size={21} aria-hidden /> : <BellOff size={21} aria-hidden />}</button>}
          <button type="button" data-main onClick={onAddExercise}><Plus size={20} aria-hidden />{t("Exercice")}</button>
        </div>
      )}

      {holdMenu}
      {sheet === "notes" && <NotesPeek topic="programme" self={self} onClose={() => setSheet(null)} />}
      {sheet === "auto" && (
        <Sheet label={t("Sur mesure")} onClose={() => setSheet(null)}>
          <QuickStart initial={quick.initial} busy={quick.busy} self={quick.self} rhythm={quick.rhythm} onCreate={(a) => { setSheet(null); onCreate(a); }} />
        </Sheet>
      )}
      {sheet === "modeles" && (
        <Sheet label={t("Modèles")} onClose={() => setSheet(null)}>
          <h2 className="ep-sheet-title">{t("Modèles")}</h2>
          <div className="ep-group" data-inset>
            {templates.map((m) => <button key={m.id} type="button" className="ep-group-row" onClick={() => { setSheet(null); onTemplate(m.id); }}><span className="ep-group-text"><strong>{m.name}</strong></span><span className="ep-group-side">{m.sessions} ×</span></button>)}
          </div>
        </Sheet>
      )}
      {sheet === "volume" && (
        <Sheet label={t("Séries par muscle")} onClose={() => setSheet(null)}>
          <h2 className="ep-sheet-title">{t("Séries par semaine")}</h2>
          {groups.length === 0 ? <div className="ep-empty"><Pic name="haltere" size={110} /></div> : (
            <ul className="ep-volume">
              {groups.map((g) => {
                const n = volume[g] ?? 0, before = volumeBefore[g];
                return <li key={g}><span>{t(g)}</span><i><b style={{ width: `${(n / top) * 100}%`, background: volumeColor(g, n) }} /></i><strong>{n}{before != null && before !== n && <small> / {before}</small>}</strong></li>;
              })}
            </ul>
          )}
        </Sheet>
      )}
      {sheet === "menu" && (
        <Sheet label={t("Plus")} onClose={() => setSheet(null)}>
          <div className="ep-group ep-settings" data-inset style={{ paddingTop: 30 }}>
            {templates.length > 0 && row("Partir d'un modèle", Copy, () => setSheet("modeles"))}
            {onSaveTemplate && row("Garder comme modèle", BookmarkPlus, () => { setTemplateName(name); setSheet("garder"); })}
            {onDeleteProgram && row("Supprimer le programme", Trash2, () => { setSheet(null); onDeleteProgram(); }, true)}
          </div>
        </Sheet>
      )}
      {sheet === "garder" && onSaveTemplate && (
        <Sheet label={t("Garder comme modèle")} onClose={() => setSheet(null)} footer={<button type="button" className="ep-btn-primary w-full" disabled={!templateName.trim()} onClick={async () => { if (await onSaveTemplate(templateName.trim())) setSheet(null); }}>{t("Garder comme modèle")}</button>}>
          <input className="ep-build-input" style={{ marginTop: 40 }} value={templateName} onChange={(e) => setTemplateName(e.target.value)} placeholder={t("Nom du modèle")} aria-label={t("Nom du modèle")} autoFocus />
        </Sheet>
      )}
      {sheet === "fiche" && panel && <Sheet label={t("Fiche")} onClose={() => setSheet(null)}><div style={{ paddingTop: 30 }}>{panel}</div></Sheet>}
    </div>,
    document.body
  );
}

/** Une séance de la rangée : on la glisse à la souris, appui long au doigt. */
function Tab({ day, name, on, hold, onOpen }: { day: SheetDay; name: string; on: boolean; hold: ReturnType<ReturnType<typeof useHoldMenu<number>>[0]>; onOpen: () => void }) {
  const drag = useDragControls();
  return (
    <Reorder.Item as="div" value={day} dragListener={false} dragControls={drag} className="ep-space-tab">
      <button type="button" role="tab" aria-selected={on} {...hold} onPointerDown={(e) => { hold.onPointerDown(e); if (e.pointerType === "mouse" && e.button === 0) drag.start(e, { distanceThreshold: 6 }); }} onClick={onOpen}>
        {name}<i>{day.rows.filter(isRowFilled).length}</i>
      </button>
    </Reorder.Item>
  );
}
