"use client";

// Une séance sur téléphone (24/12) : la liste des exercices, rien d'autre.
// On touche un exercice pour changer ses séries, répétitions et repos ; les
// réglages rares sont repliés. Le tableau complet reste sur ordinateur.

import Pic from "@/components/ui/Pic";
import { musclePic } from "@/lib/pics";
import { useMemo, useState } from "react";
import { Reorder, useDragControls } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Copy, GripVertical, Link2, Minus, MoreHorizontal, Plus, Repeat2, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import type { LibraryExercise } from "@/utils/exercise-library";
import type { TrainingGym } from "@/utils/training-gyms";
import { MUSCLE_GROUPS } from "@/lib/volume-data";
import { TECHNIQUES, unitShort } from "@/lib/program-sheet";
import { WEEKDAY_LONG } from "@/lib/program-week";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { type SheetDay, type SheetRow, isRowFilled, normalizeRepsInput, normalizeRestInput, normalizeSupersets } from "./sheet-model";

const REPS = ["6-8", "8-10", "10-12", "12-15"];
const RESTS = ["1:00", "1:30", "2:00", "3:00"];

export default function MobileSession({ day, total, index, minutes, gyms, library, warnings, picking, onPicking, onChange, onPatch, onAdd, onAddFree, onRows, onRemoveRow, onLink, onSwap, onMove, onDuplicate, onRemove }: {
  day: SheetDay;
  index: number;
  total: number;
  minutes: number;
  gyms: TrainingGym[];
  library: LibraryExercise[];
  /** Exercice qui croise la fiche (blessure, matériel détesté) : l'explication. */
  warnings: (row: SheetRow) => string | null;
  /** Le choix d'exercices, ouvert depuis la barre du bas. */
  picking: boolean;
  onPicking: (open: boolean) => void;
  onChange: (day: SheetDay) => void;
  onPatch: (rowId: string, patch: Partial<SheetRow>) => void;
  onAdd: (lib: LibraryExercise) => void;
  onAddFree: (name: string) => void;
  onRows: (rows: SheetRow[]) => void;
  onRemoveRow: (rowId: string) => void;
  onLink: (index: number) => void;
  onSwap: (rowId: string) => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [settings, setSettings] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [more, setMore] = useState(false);

  const muscleOf = useMemo(() => new Map(library.map((l) => [l.name.toLowerCase(), l.muscle_group])), [library]);
  const filled = day.rows.filter(isRowFilled);
  const editIdx = filled.findIndex((r) => r.id === editId);
  const row = editIdx >= 0 ? filled[editIdx] : null;
  const picOf = (r: SheetRow) => musclePic(muscleOf.get(r.name.toLowerCase()) ?? r.muscle_group);

  // Les lignes vides du tableau (ordinateur) restent toujours à la fin.
  const order = (rows: SheetRow[]) => onRows(normalizeSupersets([...rows, ...day.rows.filter((r) => !isRowFilled(r))]));
  function remove(r: SheetRow) {
    const before = day.rows;
    onRemoveRow(r.id);
    setEditId(null);
    toast(t("{name} retiré.", { name: r.name }), { onAction: () => onRows(before) });
  }
  const [hold, holdMenu] = useHoldMenu<SheetRow>((r) => ({
    title: r.name,
    actions: [
      { label: "Régler", icon: SlidersHorizontal, run: () => { setMore(false); setEditId(r.id); } },
      { label: "Retirer", icon: Trash2, danger: true, run: () => remove(r) },
    ],
  }));
  const linkedNext = (i: number) => !!filled[i].superset && filled[i + 1]?.superset === filled[i].superset;

  return (
    <section aria-label={day.label} className="ep-session">
      {holdMenu}
      <div className="ep-session-head">
        <input data-big value={day.label} onChange={(e) => onChange({ ...day, label: e.target.value })} placeholder={t("Nom de la séance")} aria-label={t("Nom de la séance")} />
        {filled.length > 0 && <span>{minutes} min</span>}
        <button type="button" className="ep-round-btn" onClick={() => setSettings(true)} aria-label={`${t("Réglages de")} ${day.label}`}><MoreHorizontal size={20} aria-hidden /></button>
        <button type="button" className="ep-round-btn" onClick={onRemove} aria-label={t("Supprimer la séance")} title={t("Supprimer la séance")}><Trash2 size={18} aria-hidden /></button>
      </div>
      <div className="ep-days" role="group" aria-label={t("Jour")}>
        {[1, 2, 3, 4, 5, 6, 7].map((w) => <button key={w} type="button" aria-pressed={day.weekday === w} aria-label={t(WEEKDAY_LONG[w])} onClick={() => onChange({ ...day, weekday: day.weekday === w ? null : w })}>{t(WEEKDAY_LONG[w]).charAt(0)}</button>)}
      </div>

      {filled.length === 0 ? (
        <button type="button" className="ep-session-empty" onClick={() => onPicking(true)}><Pic name="haltere" size={96} /><span>{t("Ajouter un exercice")}</span></button>
      ) : (
        <Reorder.Group axis="y" as="ul" values={filled} onReorder={order} className="ep-lines">
          {filled.map((r, i) => (
            <Line key={r.id} row={r} pic={picOf(r)} warn={warnings(r)} linked={linkedNext(i)} hold={hold(r)} onOpen={() => { setMore(false); setEditId(r.id); }} onKey={(dir) => {
              const to = i + dir;
              if (to < 0 || to >= filled.length) return;
              const next = [...filled];
              [next[i], next[to]] = [next[to], next[i]];
              order(next);
            }} />
          ))}
        </Reorder.Group>
      )}

      {picking && <ExercisePicker library={library} chosen={filled} onPick={onAdd} onFree={onAddFree} onUnpick={onRemoveRow} onClose={() => onPicking(false)} />}

      {row && (
        <Sheet
          label={row.name}
          onClose={() => setEditId(null)}
          footer={<button type="button" onClick={() => setEditId(null)} className="ep-btn-primary w-full">{t("Terminé")}</button>}
        >
          <div className="ep-form">
            <div className="ep-edit-head"><Pic name={picOf(row)} size={52} /><h2>{row.name}</h2></div>
            <Stepper label={t("Séries")} value={Number(row.sets) || 0} min={1} max={10} onChange={(n) => onPatch(row.id, { sets: String(n) })} />
            <Choice
              label={row.unit === "sec" ? t("Secondes") : row.unit === "m" ? t("Mètres") : t("Répétitions")}
              options={row.unit === "reps" ? REPS : row.unit === "sec" ? ["20", "30", "45", "60"] : ["20", "40", "100", "200"]}
              value={row.reps}
              onChange={(v) => onPatch(row.id, { reps: v })}
              onBlur={(v) => onPatch(row.id, normalizeRepsInput(v, row.unit))}
            />
            <Choice label={t("Repos")} options={RESTS} value={row.rest} onChange={(v) => onPatch(row.id, { rest: v })} onBlur={(v) => onPatch(row.id, { rest: normalizeRestInput(v) })} />
            <Choice label={t("Répétitions en réserve")} options={["0", "1", "2", "3"]} value={row.rir} onChange={(v) => onPatch(row.id, { rir: v })} />
            <input value={row.notes} onChange={(e) => onPatch(row.id, { notes: e.target.value })} placeholder={t("Réglage du siège, consigne…")} aria-label={t("Note")} className="ep-build-input" />
            {more && (
              <>
                <section>
                  <h3 className="ep-food-h">{t("Technique")}</h3>
                  <Select value={row.technique} onChange={(e) => onPatch(row.id, { technique: e.target.value })} aria-label={t("Technique")} className="ep-build-input">
                    <option value="">{t("Séries classiques")}</option>
                    {TECHNIQUES.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                  </Select>
                </section>
                <Choice label={t("On compte en")} options={["reps", "sec", "m"]} labels={{ reps: t("Répétitions"), sec: t("Secondes"), m: t("Mètres") }} value={row.unit} onChange={(v) => onPatch(row.id, { unit: v as SheetRow["unit"] })} fixed />
                <Choice label={t("Un côté puis l'autre")} options={["non", "oui"]} labels={{ non: t("Non"), oui: t("Oui") }} value={row.unilateral ? "oui" : "non"} onChange={(v) => onPatch(row.id, { unilateral: v === "oui" })} fixed />
                <Choice label={t("Tempo")} options={["2-0-1-0", "3-1-1-0"]} value={row.tempo} onChange={(v) => onPatch(row.id, { tempo: v })} />
              </>
            )}
            <div className="ep-edit-acts">
              {library.some((l) => l.name.toLowerCase() === row.name.trim().toLowerCase() && l.category) && <button type="button" onClick={() => onSwap(row.id)}><Repeat2 size={20} aria-hidden />{t("Changer")}</button>}
              {editIdx < filled.length - 1 && <button type="button" aria-pressed={linkedNext(editIdx)} onClick={() => onLink(day.rows.findIndex((r) => r.id === row.id))}><Link2 size={20} aria-hidden />{t("Superset")}</button>}
              <button type="button" aria-pressed={more} onClick={() => setMore(!more)}><SlidersHorizontal size={20} aria-hidden />{t("Avancé")}</button>
              <button type="button" data-bad onClick={() => remove(row)}><Trash2 size={20} aria-hidden />{t("Retirer")}</button>
            </div>
          </div>
        </Sheet>
      )}

      {settings && (
        <Sheet label={day.label || t("Séance")} onClose={() => setSettings(false)}>
          <div className="ep-form" style={{ paddingTop: 34 }}>
            {gyms.length > 0 && (
              <Select value={day.gym_id ?? ""} onChange={(e) => onChange({ ...day, gym_id: e.target.value || null })} aria-label={t("Salle de la séance")} className="ep-build-input">
                <option value="">{t("Toutes les salles")}</option>
                {gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </Select>
            )}
            <textarea value={day.notes} onChange={(e) => onChange({ ...day, notes: e.target.value })} rows={2} placeholder={t("Échauffement, cardio de fin…")} aria-label={t("Consigne de séance")} className="ep-build-input" />
            <div className="ep-edit-acts">
              {index > 0 && <button type="button" onClick={() => { onMove(-1); setSettings(false); }}><ArrowLeft size={20} aria-hidden />{t("Avant")}</button>}
              {index < total - 1 && <button type="button" onClick={() => { onMove(1); setSettings(false); }}><ArrowRight size={20} aria-hidden />{t("Après")}</button>}
              <button type="button" onClick={() => { onDuplicate(); setSettings(false); }}><Copy size={20} aria-hidden />{t("Dupliquer")}</button>
            </div>
          </div>
        </Sheet>
      )}
    </section>
  );
}

function Line({ row: r, pic, warn, linked, hold, onOpen, onKey }: { hold: object; row: SheetRow; pic: ReturnType<typeof musclePic>; warn: string | null; linked: boolean; onOpen: () => void; onKey: (dir: -1 | 1) => void }) {
  const t = useT();
  const drag = useDragControls();
  return (
    <Reorder.Item value={r} dragListener={false} dragControls={drag} className="ep-line" data-linked={linked || undefined}>
      <button type="button" {...hold} onClick={onOpen}>
        <Pic name={pic} size={48} />
        <span>
          <strong>{r.name}</strong>
          <small data-warn={!!warn || undefined}>{warn ?? `${r.sets || "?"} × ${r.reps || "?"}${r.unit !== "reps" ? ` ${unitShort(r.unit)}` : ""}${r.rest ? ` · ${r.rest}` : ""}`}</small>
        </span>
      </button>
      <button type="button" className="ep-line-grip" aria-label={`${t("Déplacer")} ${r.name}`} onPointerDown={(e) => { e.preventDefault(); drag.start(e); }} onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); onKey(e.key === "ArrowUp" ? -1 : 1); } }}><GripVertical size={19} aria-hidden /></button>
    </Reorder.Item>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const t = useT();
  return (
    <section className="flex items-center justify-between">
      <h3 className="ep-food-h" style={{ margin: 0 }}>{label}</h3>
      <div className="flex items-center gap-4">
        <button type="button" aria-label={`${t("Moins de")} ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="ep-round-btn disabled:opacity-40" style={{ background: "var(--ep-field)" }}><Minus size={20} /></button>
        <strong className="w-8 text-center text-[24px] font-semibold tabular-nums text-(--ep-strong)" aria-live="polite">{value || "?"}</strong>
        <button type="button" aria-label={`${t("Plus de")} ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)} className="ep-round-btn disabled:opacity-40" style={{ background: "var(--ep-field)" }}><Plus size={20} /></button>
      </div>
    </section>
  );
}

function Choice({ label, options, labels, value, onChange, onBlur, fixed }: { label: string; options: string[]; labels?: Record<string, string>; value: string; onChange: (v: string) => void; onBlur?: (v: string) => void; fixed?: boolean }) {
  const t = useT();
  const other = !fixed && !options.includes(value) ? value : "";
  return (
    <section>
      <h3 className="ep-food-h">{label}</h3>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)} className="ep-chip ep-chip-field">{labels?.[o] ?? o}</button>)}
        {!fixed && <input value={other} onChange={(e) => onChange(e.target.value)} onBlur={(e) => e.target.value && onBlur?.(e.target.value)} placeholder={t("Autre")} aria-label={`${label}, ${t("autre valeur")}`} className="ep-build-input" style={{ width: 64, minHeight: 44, borderRadius: 999, textAlign: "center", padding: "0 6px" }} />}
      </div>
    </section>
  );
}

function ExercisePicker({ library, chosen, onPick, onFree, onUnpick, onClose }: { library: LibraryExercise[]; chosen: SheetRow[]; onPick: (l: LibraryExercise) => void; onFree: (name: string) => void; onUnpick: (rowId: string) => void; onClose: () => void }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<string | null>(null);
  const text = q.trim();
  const list = useMemo(() => {
    const pool = library.filter((l) => !muscle || l.muscle_group === muscle);
    if (!text) return pool.slice(0, 60);
    const start = pool.filter((l) => l.name.toLowerCase().startsWith(text.toLowerCase()));
    return [...start, ...pool.filter((l) => !start.includes(l) && fuzzyMatchAny([l.name, l.muscle_group ?? ""], text))].slice(0, 60);
  }, [library, muscle, text]);
  const have = new Map(chosen.map((c) => [c.name.toLowerCase(), c.id]));
  return (
    <Sheet label={t("Ajouter un exercice")} onClose={onClose} footer={<button type="button" onClick={onClose} className="ep-btn-primary w-full">{chosen.length > 0 ? `${t("Terminé")} · ${chosen.length}` : t("Fermer")}</button>}>
      <div className="ep-pick-top">
        <label className="ep-search-line"><Search size={19} aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Presse, tirage, hip thrust…")} aria-label={t("Chercher un exercice")} autoComplete="off" /></label>
        <div className="ep-chips">
          {MUSCLE_GROUPS.map((m) => <button key={m} type="button" aria-pressed={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)} className="ep-chip">{t(m)}</button>)}
        </div>
      </div>
      <ul className="ep-lines" data-pick>
        {list.map((l) => {
          const on = have.get(l.name.toLowerCase());
          return (
            <li key={l.id} className="ep-line">
              <button type="button" aria-pressed={!!on} onClick={() => (on ? onUnpick(on) : onPick(l))}>
                <Pic name={musclePic(l.muscle_group)} size={48} />
                <span><strong>{l.name}</strong><small>{t(l.muscle_group)}</small></span>
                <i data-on={!!on || undefined}>{on ? <Check size={17} strokeWidth={3} aria-hidden /> : <Plus size={18} aria-hidden />}</i>
              </button>
            </li>
          );
        })}
        {text && !list.some((l) => l.name.toLowerCase() === text.toLowerCase()) && (
          <li className="ep-line"><button type="button" onClick={() => { onFree(text); setQ(""); }}><span><strong>« {text} »</strong><small>{t("Pas dans la bibliothèque")}</small></span><i><Plus size={18} aria-hidden /></i></button></li>
        )}
      </ul>
    </Sheet>
  );
}
