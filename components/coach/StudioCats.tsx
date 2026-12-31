"use client";

import { useState } from "react";
import { Reorder, useDragControls } from "framer-motion";
import { createPortal } from "react-dom";
import { Check, Eye, EyeOff, FolderPlus, GripVertical, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/ui/Sheet";
import { frenchSpaces } from "@/lib/i18n";
import { safeAction } from "@/lib/safe-action";
import { saveStudioCatsAction } from "@/app/actions/app-setup";
import { STUDIO_GROUPS } from "@/lib/content-themes";
import { applyStudio, cleanCatLabel, isAutoCat, CAT_LABEL_MAX, type StudioCat, type StudioChange, type StudioPrefs } from "@/lib/studio-cats";

/** Les catégories du Studio : l'écran change tout de suite, la base suit. */
export function useStudioCats(initial: StudioPrefs) {
  const t = useT();
  const toast = useToast();
  const [prefs, setPrefs] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setPrefs(initial);
  }
  function change(c: StudioChange) {
    const before = prefs;
    setPrefs((p) => applyStudio(p, c));
    void safeAction(() => saveStudioCatsAction(c)).then((res) => {
      if (!res.error) return;
      setPrefs(before);
      toast(t(res.error), { error: true });
    });
  }
  return { prefs, change };
}

const newId = () => `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function AddCat({ onAdd }: { onAdd: (label: string) => void }) {
  const t = useT();
  const [label, setLabel] = useState("");
  const add = () => { const l = cleanCatLabel(label); if (l) { onAdd(l); setLabel(""); } };
  return (
    <form className="ep-cat-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <Plus size={18} aria-hidden />
      <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={CAT_LABEL_MAX} placeholder={t("Nouvelle catégorie")} aria-label={t("Nouvelle catégorie")} enterKeyHint="done" />
      {label.trim() && <button type="submit">{t("Ajouter")}</button>}
    </form>
  );
}

/** Ce que l'appli calcule toute seule : rien à cocher à la main. */
const COMPUTED = new Set(["new", "gym"]);

/**
 * « Ranger dans… » : une coche par catégorie, comme les collections d'Instagram.
 * Le format du compte est un choix parmi d'autres (`groups`), le reste se cumule.
 */
export function FileSheet({ scripts, title, prefs, groups, group, onGroup, isIn, onChange, onClose }: {
  scripts: string[];
  title: string;
  prefs: StudioPrefs;
  groups: { id: string; label: string }[];
  /** Le format de tous les scripts choisis, null s'ils diffèrent. */
  group: string | null;
  onGroup: (id: string) => void;
  /** Tous les scripts choisis y sont. */
  isIn: (cat: string) => boolean;
  onChange: (c: StudioChange) => void;
  onClose: () => void;
}) {
  const t = useT();
  const groupIds = new Set(STUDIO_GROUPS.map((g) => g.id));
  const mark = (cat: string, on: boolean) => onChange({ type: "mark", scripts, cat, on: !on && !isAutoCat(cat) ? null : on });
  function add(label: string) {
    const same = prefs.cats.find((c) => c.label.toLowerCase() === label.toLowerCase());
    if (same && !COMPUTED.has(same.id) && !groupIds.has(same.id)) return mark(same.id, true);
    const id = newId();
    onChange({ type: "cats", cats: [{ id, label }, ...prefs.cats] });
    mark(id, true);
  }
  const row = (id: string, label: string, on: boolean, run: () => void, role: "checkbox" | "radio") => (
    <button key={id} type="button" role={role} aria-checked={on} className="ep-cat-row" onClick={run}>
      <span>{t(label)}</span><i aria-hidden data-round={role === "radio" || undefined}>{on && <Check size={14} strokeWidth={3} />}</i>
    </button>
  );
  return (
    <Sheet label={t("Ranger dans")} onClose={onClose}>
      <h2 className="ep-sheet-title ep-hold-title">{t("Ranger dans")}</h2>
      <p className="ep-cat-for">{frenchSpaces(title)}</p>
      <AddCat onAdd={add} />
      <div className="ep-cat-list">
        {prefs.cats.filter((c) => !COMPUTED.has(c.id) && !groupIds.has(c.id)).map((c) => row(c.id, c.label, isIn(c.id), () => mark(c.id, !isIn(c.id)), "checkbox"))}
      </div>
      {groups.length > 0 && (
        <>
          <h3 className="ep-cat-title">{t("Format")}</h3>
          <div className="ep-cat-list" role="radiogroup" aria-label={t("Format")}>
            {groups.map((g) => row(g.id, prefs.cats.find((c) => c.id === g.id)?.label ?? g.label, group === g.id, () => onGroup(g.id), "radio"))}
          </div>
        </>
      )}
    </Sheet>
  );
}

/** « Mes catégories » : créer, renommer, masquer, déplacer, supprimer les siennes. */
export function CatsSheet({ prefs, onChange, onClose }: { prefs: StudioPrefs; onChange: (c: StudioChange) => void; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  // L'ordre bouge sous le doigt et ne s'enregistre qu'une fois lâché.
  const [order, setOrder] = useState<StudioCat[] | null>(null);
  const cats = order ?? prefs.cats;
  const save = (next: StudioCat[]) => { setOrder(null); onChange({ type: "cats", cats: next }); };
  const patch = (id: string, p: Partial<StudioCat>) => save(prefs.cats.map((c) => (c.id === id ? { ...c, ...p } : c)));
  function remove(c: StudioCat) {
    const { cats: before, marks } = prefs;
    save(before.filter((x) => x.id !== c.id));
    toast(t("Catégorie supprimée, les scripts restent."), {
      onAction: () => {
        onChange({ type: "cats", cats: before });
        onChange({ type: "mark", scripts: Object.keys(marks).filter((s) => marks[s][c.id] === 1), cat: c.id, on: true });
      },
    });
  }
  return (
    <Sheet label={t("Mes catégories")} onClose={onClose}>
      <h2 className="ep-sheet-title ep-hold-title">{t("Mes catégories")}</h2>
      <AddCat onAdd={(label) => { if (!prefs.cats.some((c) => c.label.toLowerCase() === label.toLowerCase())) save([{ id: newId(), label }, ...prefs.cats]); }} />
      <Reorder.Group as="div" axis="y" values={cats} onReorder={setOrder} className="ep-cat-list">
        {cats.map((c) => <CatLine key={c.id} cat={c} onDrop={() => order && save(order)} onRename={(label) => patch(c.id, { label })} onToggle={() => patch(c.id, { off: c.off ? undefined : true })} onRemove={isAutoCat(c.id) ? undefined : () => remove(c)} />)}
      </Reorder.Group>
    </Sheet>
  );
}

function CatLine({ cat, onDrop, onRename, onToggle, onRemove }: { cat: StudioCat; onDrop: () => void; onRename: (label: string) => void; onToggle: () => void; onRemove?: () => void }) {
  const t = useT();
  const drag = useDragControls();
  const shown = isAutoCat(cat.id) ? t(cat.label) : cat.label;
  const [draft, setDraft] = useState<string | null>(null);
  const done = () => { const l = cleanCatLabel(draft); setDraft(null); if (l && l !== shown) onRename(l); };
  return (
    <Reorder.Item as="div" value={cat} dragListener={false} dragControls={drag} onDragEnd={onDrop} className="ep-cat-row" data-off={cat.off || undefined}>
      <span className="ep-cat-grip" onPointerDown={(e) => { e.preventDefault(); drag.start(e); }} aria-hidden><GripVertical size={17} /></span>
      <input value={draft ?? shown} onFocus={() => setDraft(shown)} onChange={(e) => setDraft(e.target.value)} onBlur={done} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} maxLength={CAT_LABEL_MAX} aria-label={t("Renommer")} enterKeyHint="done" />
      <button type="button" onClick={onToggle} aria-label={t(cat.off ? "Afficher" : "Masquer")} title={t(cat.off ? "Afficher" : "Masquer")}>{cat.off ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}</button>
      {onRemove && <button type="button" onClick={onRemove} aria-label={t("Supprimer")} title={t("Supprimer")}><Trash2 size={17} aria-hidden /></button>}
    </Reorder.Item>
  );
}

/** La rangée de catégories au-dessus d'une liste. « Tous » d'abord, le réglage à la fin. */
export function CatChips({ chips, open, onOpen, onManage }: { chips: { id: string; label: string; n: number }[]; open: string | null; onOpen: (id: string | null) => void; onManage: () => void }) {
  const t = useT();
  return (
    <div className="ep-chips" data-fine role="group" aria-label={t("Catégories")}>
      <button type="button" className="ep-chip" aria-pressed={!open} onClick={() => onOpen(null)}>{t("Tous")}</button>
      {chips.map((c) => <button key={c.id} type="button" className="ep-chip" aria-pressed={open === c.id} onContextMenu={(e) => { e.preventDefault(); onManage(); }} onClick={() => onOpen(open === c.id ? null : c.id)}>{t(c.label)}{c.n > 0 && <small>{c.n}</small>}</button>)}
      <button type="button" className="ep-chip" data-icon onClick={onManage} aria-label={t("Mes catégories")} title={t("Mes catégories")}><SlidersHorizontal size={15} aria-hidden /></button>
    </div>
  );
}

/** Plusieurs à la fois, comme dans Photos : la barre remplace celle du bas. */
export function PickBar({ n, onFile, onDone, doneLabel, onDelete, onClose }: { n: number; onFile: () => void; onDone?: () => void; doneLabel?: string; onDelete: () => void; onClose: () => void }) {
  const t = useT();
  return createPortal(
    <div className="ep-pickbar ep-glass" role="toolbar" aria-label={t("Sélection")}>
      <button type="button" onClick={onClose} aria-label={t("Annuler")}><X size={19} aria-hidden /></button>
      <strong>{n}</strong>
      <button type="button" disabled={!n} onClick={onFile}><FolderPlus size={18} aria-hidden />{t("Ranger")}</button>
      {onDone && <button type="button" disabled={!n} onClick={onDone}><Check size={18} aria-hidden />{doneLabel && t(doneLabel)}</button>}
      <button type="button" disabled={!n} data-danger onClick={onDelete} aria-label={t("Supprimer")}><Trash2 size={18} aria-hidden /></button>
    </div>,
    document.body
  );
}
