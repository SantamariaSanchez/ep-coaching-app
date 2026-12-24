"use client";

// Une séance sur téléphone (24/12) : la liste des exercices, rien d'autre.
// On touche un exercice pour changer ses séries, répétitions et repos ; les
// réglages rares sont repliés. Le tableau complet reste sur ordinateur.

import Pic from "@/components/ui/Pic";
import { musclePic } from "@/lib/pics";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, Link2, Minus, MoreHorizontal, Plus, Search } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Select from "@/components/ui/Select";
import Sheet from "@/components/nutrition/Sheet";
import type { LibraryExercise } from "@/utils/exercise-library";
import type { TrainingGym } from "@/utils/training-gyms";
import { MUSCLE_GROUPS } from "@/lib/volume-data";
import { TECHNIQUES, unitShort } from "@/lib/program-sheet";
import { WEEKDAY_LONG } from "@/lib/program-week";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { type SheetDay, type SheetRow, isRowFilled, normalizeRepsInput, normalizeRestInput } from "./sheet-model";

const REPS = ["6-8", "8-10", "10-12", "12-15"];
const RESTS = ["1:00", "1:30", "2:00", "3:00"];

export default function MobileSession({ day, index, total, minutes, gyms, library, warnings, onChange, onPatch, onAdd, onAddFree, onRows, onRemoveRow, onMoveRow, onLink, onSwap, onMove, onDuplicate, onRemove }: {
  day: SheetDay;
  index: number;
  total: number;
  minutes: number;
  gyms: TrainingGym[];
  library: LibraryExercise[];
  /** Exercice qui croise la fiche (blessure, matériel détesté) : l'explication. */
  warnings: (row: SheetRow) => string | null;
  onChange: (day: SheetDay) => void;
  onPatch: (rowId: string, patch: Partial<SheetRow>) => void;
  onAdd: (lib: LibraryExercise) => void;
  onAddFree: (name: string) => void;
  onRows: (rows: SheetRow[]) => void;
  onRemoveRow: (rowId: string) => void;
  onMoveRow: (index: number, dir: -1 | 1) => void;
  onLink: (index: number) => void;
  onSwap: (rowId: string) => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [open, setOpen] = useState(index === 0);
  const [picking, setPicking] = useState(false);
  const [settings, setSettings] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [more, setMore] = useState(false);

  const muscleOf = useMemo(() => new Map(library.map((l) => [l.name.toLowerCase(), l.muscle_group])), [library]);
  const filled = day.rows.filter(isRowFilled);
  const editIdx = day.rows.findIndex((r) => r.id === editId);
  const row = editIdx >= 0 ? day.rows[editIdx] : null;
  const summary = [day.weekday ? t(WEEKDAY_LONG[day.weekday]) : null, `${filled.length} ${filled.length > 1 ? t("exercices") : t("exercice")}`, filled.length ? `${minutes} min` : null].filter(Boolean).join(", ");

  function remove(r: SheetRow) {
    const before = day.rows;
    onRemoveRow(r.id);
    setEditId(null);
    toast(t("{name} retiré.", { name: r.name }), { onAction: () => onRows(before) });
  }

  return (
    <section id={`seance-${day.id}`} className="ep-group scroll-mt-24" aria-label={day.label}>
      <div className="flex items-center pr-2">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="ep-food-pick flex-1 min-w-0" style={{ minHeight: 76 }}>
          <span className="ep-group-text"><strong style={{ fontSize: 19, fontWeight: 650 }}>{day.label || t("Séance")}</strong><small>{summary}</small></span>
          <ChevronDown size={20} aria-hidden className={`flex-shrink-0 text-(--ep-muted) transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        <button type="button" aria-label={`${t("Réglages de")} ${day.label}`} onClick={() => setSettings(true)} className="w-11 h-11 grid place-items-center text-(--ep-muted)"><MoreHorizontal size={22} /></button>
      </div>
      {open && (
        <>
          <ul>
            {day.rows.map((r, i) => {
              if (!isRowFilled(r)) return null;
              const warn = warnings(r);
              const linked = !!r.superset && day.rows[i + 1]?.superset === r.superset;
              return (
                <li key={r.id} style={{ borderTop: "1px solid rgba(var(--ep-ink-rgb),0.08)" }}>
                  <button type="button" onClick={() => { setMore(false); setEditId(r.id); }} className="ep-food-pick">
                    <Pic name={musclePic(muscleOf.get(r.name.toLowerCase()))} size={52} />
                    <span className="ep-group-text">
                      <strong>{r.name}</strong>
                      {warn && <small className="text-(--ep-warn)"><AlertTriangle size={13} className="inline -mt-0.5 mr-1" aria-hidden />{warn}</small>}
                      {linked && <small><Link2 size={13} className="inline -mt-0.5 mr-1" aria-hidden />{t("enchaîné avec le suivant")}</small>}
                    </span>
                    <span className="flex-shrink-0 text-right text-[16px] font-semibold tabular-nums text-(--ep-strong)">{r.sets || "?"} × {r.reps || "?"}{r.unit !== "reps" ? ` ${unitShort(r.unit)}` : ""}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" onClick={() => setPicking(true)} className="ep-food-pick text-(--ep-accent)" style={{ borderTop: "1px solid rgba(var(--ep-ink-rgb),0.08)" }}>
            <Plus size={20} aria-hidden /><span className="text-[16px] font-semibold">{t("Ajouter un exercice")}</span>
          </button>
        </>
      )}

      {picking && <ExercisePicker library={library} chosen={filled.map((r) => r.name)} onPick={onAdd} onFree={onAddFree} onClose={() => setPicking(false)} />}

      {row && (
        <Sheet
          title={row.name}
          onClose={() => setEditId(null)}
          footer={<button type="button" onClick={() => setEditId(null)} className="ep-btn-primary w-full">{t("Terminé")}</button>}
        >
          <div className="ep-form">
            <Stepper label={t("Séries")} value={Number(row.sets) || 0} min={1} max={10} onChange={(n) => onPatch(row.id, { sets: String(n) })} />
            <Choice
              label={row.unit === "sec" ? t("Secondes") : row.unit === "m" ? t("Mètres") : t("Répétitions")}
              options={row.unit === "reps" ? REPS : row.unit === "sec" ? ["20", "30", "45", "60"] : ["20", "40", "100", "200"]}
              value={row.reps}
              onChange={(v) => onPatch(row.id, { reps: v })}
              onBlur={(v) => onPatch(row.id, normalizeRepsInput(v, row.unit))}
            />
            <Choice label={t("Repos")} options={RESTS} value={row.rest} onChange={(v) => onPatch(row.id, { rest: v })} onBlur={(v) => onPatch(row.id, { rest: normalizeRestInput(v) })} />
            <Choice label={t("Répétitions gardées en réserve")} options={["0", "1", "2", "3"]} value={row.rir} onChange={(v) => onPatch(row.id, { rir: v })} />
            <section>
              <h3 className="ep-food-h">{t("Note")}</h3>
              <textarea value={row.notes} onChange={(e) => onPatch(row.id, { notes: e.target.value })} rows={2} placeholder={t("Réglage du siège, consigne…")} aria-label={t("Note")} className="ep-build-input" />
            </section>
            <div className="ep-group" style={{ background: "var(--ep-field)" }}>
              {library.some((l) => l.name.toLowerCase() === row.name.trim().toLowerCase() && l.category) && <Action label={t("Remplacer par un exercice proche")} onClick={() => onSwap(row.id)} />}
              {editIdx < filled.length - 1 && <Action label={row.superset && day.rows[editIdx + 1]?.superset === row.superset ? t("Ne plus enchaîner avec le suivant") : t("Enchaîner avec le suivant")} onClick={() => onLink(editIdx)} />}
              <Action label={t("Retirer de la séance")} danger onClick={() => remove(row)} />
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={editIdx === 0} onClick={() => onMoveRow(editIdx, -1)} className="ep-btn-secondary flex-1 disabled:opacity-40"><ArrowUp size={18} aria-hidden /> {t("Monter")}</button>
              <button type="button" disabled={editIdx >= filled.length - 1} onClick={() => onMoveRow(editIdx, 1)} className="ep-btn-secondary flex-1 disabled:opacity-40"><ArrowDown size={18} aria-hidden /> {t("Descendre")}</button>
            </div>
            {!more ? (
              <button type="button" onClick={() => setMore(true)} className="min-h-11 text-[15px] font-medium text-(--ep-muted)">{t("Plus de réglages")}</button>
            ) : (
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
          </div>
        </Sheet>
      )}

      {settings && (
        <Sheet title={day.label || t("Séance")} onClose={() => setSettings(false)} footer={<button type="button" onClick={() => setSettings(false)} className="ep-btn-primary w-full">{t("Terminé")}</button>}>
          <div className="ep-form">
            <section>
              <h3 className="ep-food-h">{t("Nom")}</h3>
              <input value={day.label} onChange={(e) => onChange({ ...day, label: e.target.value })} aria-label={t("Nom de la séance")} className="ep-build-input" />
            </section>
            <section>
              <h3 className="ep-food-h">{t("Jour")}</h3>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5, 6, 7].map((w) => <button key={w} type="button" aria-pressed={day.weekday === w} onClick={() => onChange({ ...day, weekday: day.weekday === w ? null : w })} className="ep-chip ep-chip-field">{t(WEEKDAY_LONG[w])}</button>)}
              </div>
            </section>
            {gyms.length > 0 && (
              <section>
                <h3 className="ep-food-h">{t("Salle")}</h3>
                <Select value={day.gym_id ?? ""} onChange={(e) => onChange({ ...day, gym_id: e.target.value || null })} aria-label={t("Salle de la séance")} className="ep-build-input">
                  <option value="">{t("Aucune")}</option>
                  {gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </Select>
              </section>
            )}
            <section>
              <h3 className="ep-food-h">{t("Consigne de séance")}</h3>
              <textarea value={day.notes} onChange={(e) => onChange({ ...day, notes: e.target.value })} rows={2} placeholder={t("Échauffement, cardio de fin…")} aria-label={t("Consigne de séance")} className="ep-build-input" />
            </section>
            <div className="ep-group" style={{ background: "var(--ep-field)" }}>
              {index > 0 && <Action label={t("Monter la séance")} onClick={() => { onMove(-1); setSettings(false); }} />}
              {index < total - 1 && <Action label={t("Descendre la séance")} onClick={() => { onMove(1); setSettings(false); }} />}
              <Action label={t("Dupliquer la séance")} onClick={() => { onDuplicate(); setSettings(false); }} />
              <Action label={t("Supprimer la séance")} danger onClick={() => { setSettings(false); onRemove(); }} />
            </div>
          </div>
        </Sheet>
      )}
    </section>
  );
}

function Action({ label, onClick, danger }: { label: string; onClick: () => void; danger?: boolean }) {
  return <button type="button" onClick={onClick} className="ep-build-action" data-danger={danger || undefined}>{label}</button>;
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const t = useT();
  return (
    <section className="flex items-center justify-between">
      <h3 className="ep-food-h" style={{ margin: 0 }}>{label}</h3>
      <div className="flex items-center gap-4">
        <button type="button" aria-label={`${t("Moins de")} ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="ep-round-btn disabled:opacity-40" style={{ background: "var(--ep-field)" }}><Minus size={20} /></button>
        <strong className="w-8 text-center text-[28px] font-semibold tabular-nums text-(--ep-strong)" aria-live="polite">{value || "?"}</strong>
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

function ExercisePicker({ library, chosen, onPick, onFree, onClose }: { library: LibraryExercise[]; chosen: string[]; onPick: (l: LibraryExercise) => void; onFree: (name: string) => void; onClose: () => void }) {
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
  const have = new Set(chosen.map((c) => c.toLowerCase()));
  return (
    <Sheet title={t("Ajouter un exercice")} onClose={onClose} footer={chosen.length > 0 ? <button type="button" onClick={onClose} className="ep-btn-primary w-full">{t("Terminé")}, {chosen.length} {chosen.length > 1 ? t("exercices") : t("exercice")}</button> : undefined}>
      <label className="ep-food-field mb-3"><Search size={20} aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Presse, tirage, hip thrust…")} aria-label={t("Chercher un exercice")} autoComplete="off" /></label>
      <div className="ep-chips mb-4">
        {MUSCLE_GROUPS.map((m) => <button key={m} type="button" aria-pressed={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)} className="ep-chip">{t(m)}</button>)}
      </div>
      <ul className="ep-group">
        {list.map((l) => (
          <li key={l.id}>
            <button type="button" onClick={() => onPick(l)} disabled={have.has(l.name.toLowerCase())} className="ep-food-pick">
              <Pic name={musclePic(l.muscle_group)} size={52} />
              <span className="ep-group-text"><strong>{l.name}</strong><small>{t(l.muscle_group)}</small></span>
              {have.has(l.name.toLowerCase()) ? <span className="text-[15px] text-(--ep-ok)">{t("Ajouté")}</span> : <Plus size={20} aria-hidden className="text-(--ep-accent)" />}
            </button>
          </li>
        ))}
        {text && !list.some((l) => l.name.toLowerCase() === text.toLowerCase()) && (
          <li><button type="button" onClick={() => { onFree(text); setQ(""); }} className="ep-food-pick"><span className="ep-group-text"><strong>{t("Ajouter")} « {text} »</strong><small>{t("Pas dans la bibliothèque")}</small></span><Plus size={20} aria-hidden className="text-(--ep-accent)" /></button></li>
        )}
      </ul>
    </Sheet>
  );
}
