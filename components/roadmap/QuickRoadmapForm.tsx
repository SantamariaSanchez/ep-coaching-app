"use client";

import DateField from "@/components/ui/DateField";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useMemo } from "react";
import { Check, ChevronDown, ChevronRight, ChevronUp, Minus, Plus, Target, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { PHASE_COLORS } from "@/lib/roadmap-colors";
import type { RoadmapPhase, RoadmapObjective } from "@/utils/roadmap";
import { addDaysIso, diffDaysIso, isValidIsoDate } from "@/lib/roadmap-weeks";
import { formatIsoFr } from "@/lib/roadmap-weeks";
import { dateToWeek, weekToDate } from "@/lib/roadmap-template-weeks";

// Road map en 1 minute (2026-10-13, « la conception c'est trop compliqué,
// des questions à remplir à chaque fois ») : plus de date de début / date de
// fin à choisir pour chaque phase. On choisit le départ, des phases en
// semaines qui s'enchaînent toutes seules (ou une trajectoire toute faite),
// et des objectifs sur une ligne. L'échéance (court / moyen / long terme)
// se déduit de la date.

export interface PhaseRow extends Omit<RoadmapPhase, "id" | "roadmap_id"> {
  localId: string;
}
export interface ObjectiveRow extends Omit<RoadmapObjective, "id" | "roadmap_id"> {
  localId: string;
}

const uid = () => Math.random().toString(36).slice(2);
const PHASE_KEYS = Object.keys(PHASE_COLORS) as (keyof typeof PHASE_COLORS)[];

type Preset = { key: string; label: string; phases: [keyof typeof PHASE_COLORS, number, string?][] };
// La perte de gras d'abord : c'est ce que cherche une débutante. La compétition, en dernier.
const PRESETS: Preset[] = [
  { key: "seche", label: "Perte de gras · 4 mois", phases: [["deficit", 8], ["diet_break", 2], ["deficit", 6], ["maintenance", 2]] },
  { key: "recompo", label: "Moins de gras, plus de muscle · 3 mois", phases: [["maintenance", 12, "Moins de gras, plus de muscle"]] },
  { key: "masse", label: "Prise de muscle · 6 mois", phases: [["masse", 21], ["maintenance", 3]] },
  { key: "saison", label: "Saison complète · 1 an", phases: [["masse", 32], ["maintenance", 4], ["deficit", 10], ["maintenance", 5]] },
  { key: "prepa", label: "Prépa compétition · 6 mois", phases: [["deficit", 16], ["peak_week", 1], ["competition", 1], ["maintenance", 4, "Remontée des calories"]] },
];

const OBJ_KINDS = [
  { type: "weight", label: "Poids", unit: "kg", placeholder: "Atteindre 72 kg" },
  { type: "performance", label: "Performance", unit: "kg", placeholder: "100 kg au développé couché" },
  { type: "measurement", label: "Mensuration", unit: "cm", placeholder: "Tour de taille 80 cm" },
  { type: "competition", label: "Compétition", unit: "", placeholder: "Nom de la compétition" },
  { type: "custom", label: "Autre", unit: "", placeholder: "10 000 pas par jour" },
] as const;

export function weeksOf(p: { start_date: string; end_date: string }): number {
  if (!isValidIsoDate(p.start_date) || !isValidIsoDate(p.end_date)) return 4;
  return Math.max(1, Math.round((diffDaysIso(p.start_date, p.end_date) + 1) / 7));
}

/** Recalcule les dates : chaque phase commence le lendemain de la précédente. */
export function chainPhases(start: string, rows: (PhaseRow & { weeks: number })[]): PhaseRow[] {
  let cursor = start;
  return rows.map((r, i) => {
    const s = cursor;
    const e = addDaysIso(s, r.weeks * 7 - 1);
    cursor = addDaysIso(e, 1);
    const { weeks: _w, ...rest } = r;
    return { ...rest, start_date: s, end_date: e, position: i };
  });
}

function termFor(start: string, target: string): "short" | "medium" | "long" {
  if (!isValidIsoDate(start) || !isValidIsoDate(target)) return "medium";
  const d = diffDaysIso(start, target);
  return d <= 42 ? "short" : d <= 183 ? "medium" : "long";
}

function Weeks({ label, value, text, onChange }: { label: string; value: number; text: string; onChange: (weeks: number) => void }) {
  const t = useT();
  return (
    <div className="ep-row-line" role="group" aria-label={label}>
      {label}
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <button type="button" onClick={() => onChange(Math.max(1, value - 1))} aria-label={t("Une semaine de moins")} className="ep-round-btn" style={{ background: "var(--ep-field)" }}><Minus size={18} /></button>
        <strong style={{ minWidth: 64, textAlign: "center", color: "var(--ep-strong)" }}>{text}</strong>
        <button type="button" onClick={() => onChange(Math.min(104, value + 1))} aria-label={t("Une semaine de plus")} className="ep-round-btn" style={{ background: "var(--ep-field)" }}><Plus size={18} /></button>
      </span>
    </div>
  );
}

export default function QuickRoadmapForm({
  startDate,
  phases,
  objectives,
  today,
  relative = false,
  onChange,
}: {
  startDate: string;
  phases: PhaseRow[];
  objectives: ObjectiveRow[];
  today: string;
  /** Un modèle n'a pas de date : on lit « Semaines 1 à 8 », et rien ne se coche « Atteint ». */
  relative?: boolean;
  onChange: (next: { startDate: string; endDate: string; phases: PhaseRow[]; objectives: ObjectiveRow[] }) => void;
}) {
  const t = useT();
  const toast = useToast();
  // Suppression immédiate, « Annuler » remet tout comme avant.
  function remove(run: () => void, message: string) {
    const before = { startDate: start, endDate, phases, objectives };
    run();
    toast(message, { actionLabel: t("Annuler"), onAction: () => onChange(before) });
  }
  const start = isValidIsoDate(startDate) ? startDate : today;
  const rows = useMemo(() => phases.map((p) => ({ ...p, weeks: weeksOf(p) })), [phases]);
  const endDate = phases.length ? phases[phases.length - 1].end_date : addDaysIso(start, 7 * 12 - 1);
  const totalWeeks = rows.reduce((a, r) => a + r.weeks, 0);

  function commit(nextRows: (PhaseRow & { weeks: number })[], nextStart = start, nextObjectives = objectives) {
    const chained = chainPhases(nextStart, nextRows);
    const end = chained.length ? chained[chained.length - 1].end_date : addDaysIso(nextStart, 7 * 12 - 1);
    onChange({
      startDate: nextStart,
      endDate: end,
      phases: chained,
      objectives: nextObjectives.map((o) => ({ ...o, term: termFor(nextStart, o.target_date) })),
    });
  }

  function applyPreset(p: Preset) {
    commit(
      p.phases.map(([type, weeks, label]) => ({
        localId: uid(),
        type,
        label: label ?? PHASE_COLORS[type].label,
        start_date: start,
        end_date: start,
        notes: null,
        position: 0,
        weeks,
      }))
    );
  }

  function setRow(i: number, patch: Partial<PhaseRow & { weeks: number }>) {
    commit(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    commit(next);
  }

  function addPhase() {
    commit([...rows, { localId: uid(), type: "maintenance", label: PHASE_COLORS.maintenance.label, start_date: start, end_date: start, notes: null, position: rows.length, weeks: 4 }]);
  }

  function setObjectives(next: ObjectiveRow[]) {
    onChange({ startDate: start, endDate, phases, objectives: next.map((o) => ({ ...o, term: termFor(start, o.target_date) })) });
  }

  function addObjective(kind: (typeof OBJ_KINDS)[number]) {
    setObjectives([
      ...objectives,
      {
        localId: uid(),
        type: kind.type,
        term: "medium",
        label: "",
        target_date: endDate,
        target_value: null,
        target_unit: kind.unit,
        description: null,
        is_achieved: false,
        achieved_at: null,
      },
    ]);
  }

  const day = (iso: string) => formatIsoFr(iso, { day: "numeric", month: "short" });
  const week = (iso: string) => dateToWeek(start, iso);
  const span = (r: PhaseRow) => {
    if (!relative) return `${day(r.start_date)} ${t("au")} ${day(r.end_date)}`;
    const [a, b] = [week(r.start_date), week(r.end_date)];
    return a === b ? `${t("Semaine")} ${a}` : `${t("Semaines")} ${a} ${t("à")} ${b}`;
  };
  const setObjective = (id: string, patch: Partial<ObjectiveRow>) => setObjectives(objectives.map((x) => (x.localId === id ? { ...x, ...patch } : x)));

  // Rien de construit : une seule question, cinq réponses. Le départ, les
  // durées et les objectifs se règlent ensuite, sur un plan déjà posé.
  if (rows.length === 0 && objectives.length === 0) {
    return (
      <section>
        <div className="ep-sec-head"><h2>{t("Tu pars sur quoi ?")}</h2></div>
        <div className="ep-group">
          {PRESETS.map((p) => (
            <button key={p.key} type="button" onClick={() => applyPreset(p)} className="ep-group-row">
              <span className="ep-dot" style={{ background: PHASE_COLORS[p.phases[0][0]].solid }} aria-hidden />
              <span className="ep-group-text">
                <strong>{t(p.label.split(" · ")[0])}</strong>
                <small>{t(p.label.split(" · ")[1])}{p.phases.length > 1 && `, ${p.phases.length} ${t("phases")}`}</small>
              </span>
              <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
            </button>
          ))}
          <button type="button" onClick={addPhase} className="ep-group-row">
            <Plus size={18} className="ep-group-icon" style={{ width: 14 }} aria-hidden />
            <span className="ep-group-text"><strong>{t("Je la construis moi-même")}</strong></span>
            <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
          </button>
        </div>
      </section>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      <section>
        <div className="ep-sec-head">
          <h2>{relative ? t("Phases") : t("Mes phases")}</h2>
          <span style={{ fontSize: 15, color: "var(--ep-muted)" }}>{totalWeeks} {t("semaines")}</span>
        </div>
        {rows.length > 1 && (
          <div className="flex h-2 rounded-full overflow-hidden mb-3" style={{ gap: 2 }} aria-hidden>
            {rows.map((r) => <span key={r.localId} style={{ flex: r.weeks, background: (PHASE_COLORS[r.type as keyof typeof PHASE_COLORS] ?? PHASE_COLORS.custom).solid }} />)}
          </div>
        )}
        {!relative && (
          <div className="ep-group" style={{ marginBottom: 10 }}>
            <div className="ep-group-row">
              <span className="ep-group-text"><strong>{t("Départ")}</strong></span>
              <DateField value={start} onChange={(v) => commit(rows, v)} label={t("Date de départ")} />
            </div>
          </div>
        )}
        <div className="ep-group">
          {rows.map((r, i) => {
            const c = PHASE_COLORS[r.type as keyof typeof PHASE_COLORS] ?? PHASE_COLORS.custom;
            return (
              <details key={r.localId} className="ep-row-edit">
                <summary className="ep-group-row">
                  <span className="ep-dot" style={{ background: c.solid }} aria-hidden />
                  <span className="ep-group-text">
                    <strong>{r.label || c.label}</strong>
                    <small>{span(r)}</small>
                  </span>
                  <span className="ep-group-side">{r.weeks} {t("sem.")}</span>
                  <ChevronDown size={18} className="ep-tile-chev" aria-hidden />
                </summary>
                <div className="ep-row-body">
                  <div className="ep-row-line">
                    {t("Type")}
                    <Select
                      value={r.type}
                      onChange={(e) => {
                        const type = e.target.value as keyof typeof PHASE_COLORS;
                        const wasDefault = r.label === c.label || !r.label;
                        setRow(i, { type, label: wasDefault ? PHASE_COLORS[type].label : r.label });
                      }}
                      aria-label={t("Type de phase")}
                      style={{ background: "none", border: 0, padding: "8px 0", fontSize: 15, color: "var(--ep-strong)" }}
                    >
                      {PHASE_KEYS.map((k) => <option key={k} value={k}>{t(PHASE_COLORS[k].label)}</option>)}
                    </Select>
                  </div>
                  <Weeks label={t("Durée")} value={r.weeks} text={`${r.weeks} ${t("sem.")}`} onChange={(w) => setRow(i, { weeks: w })} />
                  <input value={r.label} onChange={(e) => setRow(i, { label: e.target.value })} aria-label={t("Nom de la phase")} className="ep-build-input" />
                  <input value={r.notes ?? ""} onChange={(e) => setRow(i, { notes: e.target.value || null })} placeholder={t("Note pour cette phase (facultatif)")} aria-label={t("Note de phase")} className="ep-build-input" />
                  <div style={{ display: "flex", gap: 8 }}>
                    {i > 0 && <button type="button" onClick={() => move(i, -1)} aria-label={t("Monter")} className="ep-round-btn" style={{ background: "var(--ep-field)" }}><ChevronUp size={18} /></button>}
                    {i < rows.length - 1 && <button type="button" onClick={() => move(i, 1)} aria-label={t("Descendre")} className="ep-round-btn" style={{ background: "var(--ep-field)" }}><ChevronDown size={18} /></button>}
                    <button type="button" onClick={() => remove(() => commit(rows.filter((_, k) => k !== i)), t("Phase supprimée."))} aria-label={t("Supprimer la phase")} className="ep-round-btn" style={{ background: "var(--ep-field)", marginLeft: "auto" }}><Trash2 size={18} /></button>
                  </div>
                </div>
              </details>
            );
          })}
          <button type="button" onClick={addPhase} className="ep-group-row">
            <Plus size={18} className="ep-group-icon" aria-hidden />
            <span className="ep-group-text"><strong>{t("Ajouter une phase")}</strong></span>
          </button>
        </div>
      </section>

      <section>
        <div className="ep-sec-head"><h2>{relative ? t("Objectifs") : t("Mes objectifs")}</h2></div>
        {objectives.length > 0 && (
          <div className="ep-group" style={{ marginBottom: 12 }}>
            {objectives.map((o) => {
              const kind = OBJ_KINDS.find((k) => k.type === o.type) ?? OBJ_KINDS[4];
              return (
                <details key={o.localId} className="ep-row-edit" open={!o.label || undefined}>
                  <summary className="ep-group-row">
                    <Target size={18} className="ep-group-icon" aria-hidden />
                    <span className="ep-group-text">
                      <strong>{o.label || t(kind.label)}</strong>
                      <small>{relative ? `${t("Semaine")} ${week(o.target_date)}` : o.is_achieved ? t("Atteint") : `${t("Pour le")} ${formatIsoFr(o.target_date, { day: "numeric", month: "long" })}`}</small>
                    </span>
                    {o.target_value != null && <span className="ep-group-side">{o.target_value} {o.target_unit || kind.unit}</span>}
                    <ChevronDown size={18} className="ep-tile-chev" aria-hidden />
                  </summary>
                  <div className="ep-row-body">
                    <input defaultValue={o.label} onBlur={(e) => e.target.value !== o.label && setObjective(o.localId, { label: e.target.value })} placeholder={t(kind.placeholder)} aria-label={t("Objectif")} className="ep-build-input" />
                    {kind.unit && (
                      <label className="ep-row-line">
                        {t("Valeur cible")}
                        <span className="ep-food-qty">
                          <input
                            inputMode="decimal"
                            defaultValue={o.target_value ?? ""}
                            onChange={(e) => {
                              const v = parseFloat(e.target.value.replace(",", "."));
                              setObjective(o.localId, { target_value: Number.isFinite(v) ? v : null });
                            }}
                            placeholder="0"
                          />
                          {o.target_unit || kind.unit}
                        </span>
                      </label>
                    )}
                    {relative ? (
                      <Weeks label={t("Semaine")} value={week(o.target_date)} text={String(week(o.target_date))} onChange={(w) => setObjective(o.localId, { target_date: weekToDate(start, w) })} />
                    ) : (
                      <div className="ep-row-line">
                        {t("Pour le")}
                        <DateField value={o.target_date} onChange={(v) => setObjective(o.localId, { target_date: v })} label={t("Date cible")} />
                      </div>
                    )}
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {!relative && <button type="button" aria-pressed={o.is_achieved} onClick={() => setObjective(o.localId, { is_achieved: !o.is_achieved, achieved_at: o.is_achieved ? null : today })} className="ep-chip ep-chip-field">
                        {o.is_achieved && <Check size={16} aria-hidden />} {t("Atteint")}
                      </button>}
                      <button type="button" onClick={() => remove(() => setObjectives(objectives.filter((x) => x.localId !== o.localId)), t("Objectif supprimé."))} aria-label={t("Supprimer l'objectif")} className="ep-round-btn" style={{ background: "var(--ep-field)", marginLeft: "auto" }}><Trash2 size={18} /></button>
                    </div>
                  </div>
                </details>
              );
            })}
          </div>
        )}
        <div className="ep-chips">
          {OBJ_KINDS.map((k) => (
            <button key={k.type} type="button" onClick={() => addObjective(k)} className="ep-chip"><Plus size={16} aria-hidden /> {t(k.label)}</button>
          ))}
        </div>
      </section>
    </div>
  );
}
