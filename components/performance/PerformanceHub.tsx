"use client";

import { useT } from "@/components/i18n/I18nProvider";
// Performances par discipline (2026-10-07). L'écran entier se construit à
// partir des déclarations de lib/disciplines.ts : onglets, chiffres clés,
// records, historique et formulaire de saisie. Utilisé par le membre (et le
// coach pour lui-même) en écriture, et dans la fiche client en lecture seule.
import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Trash2, X } from "lucide-react";
import DateField from "@/components/ui/DateField";
import { addPerformanceEntryAction, deletePerformanceEntryAction } from "@/app/actions/performance";
import { updatePracticeAction } from "@/app/actions/app-setup";
import type { LogbookRecords } from "@/lib/training-styles";
import { bestRecords, DISCIPLINE_BY_KEY, DISCIPLINES, type DisciplineKey, type EntryKind, type FieldDef, type PerformanceEntry } from "@/lib/disciplines";
import { safeAction } from "@/lib/safe-action";

function todayIso(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
}

function frDate(iso: string): string {
  return new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: iso.slice(0, 4) === todayIso().slice(0, 4) ? undefined : "numeric" });
}

export default function PerformanceHub({
  disciplines,
  entries,
  bodyweightKg,
  isWoman,
  isMan = false,
  readOnly = false,
  currentPractices = [],
  logbook,
}: {
  disciplines: DisciplineKey[];
  entries: PerformanceEntry[];
  bodyweightKg: number | null;
  isWoman: boolean;
  isMan?: boolean;
  readOnly?: boolean;
  currentPractices?: string[];
  logbook?: LogbookRecords;
}) {
  const t = useT();
  const router = useRouter();
  // Lien direct : ?d=prepa ouvre la discipline demandée si elle est suivie.
  const wanted = useSearchParams().get("d");
  const [active, setActive] = useState<DisciplineKey | null>(disciplines.find((d) => d === wanted) ?? disciplines[0] ?? null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (disciplines.length === 0) {
    if (readOnly) return <p className="text-sm text-(--ep-muted)">{t("Aucune discipline suivie pour l'instant.")}</p>;
    return (
      <PracticePicker
        current={currentPractices}
        isMan={isMan}
        onSave={(list) =>
          startTransition(async () => {
            const res = await safeAction(() => updatePracticeAction(list));
            if (res.error) setError(res.error);
            else router.refresh();
          })
        }
        pending={pending}
        error={error}
      />
    );
  }

  const discipline = DISCIPLINE_BY_KEY[active ?? disciplines[0]];
  const list = entries.filter((e) => e.discipline === discipline.key).sort((a, b) => (a.performed_on < b.performed_on ? 1 : -1));
  const stats = discipline.stats(list, { bodyweightKg, isWoman });
  const records = bestRecords(discipline, list);

  return (
    <div className="ep-stack">
      {disciplines.length > 1 && (
        <div role="tablist" aria-label={t("Disciplines")} className="ep-chips">
          {disciplines.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={k === discipline.key} onClick={() => setActive(k)} className="ep-chip">{t(DISCIPLINE_BY_KEY[k].menuLabel)}</button>
          ))}
        </div>
      )}

      <div className="ep-tile">
        <div className="ep-figures ep-figures-grid">
          {stats.map((s) => <div key={s.label}><strong>{s.value}</strong><span>{t(s.label)}</span></div>)}
        </div>
      </div>

      {!readOnly && <button type="button" onClick={() => setAdding(true)} className="ep-btn-primary w-full">{t("Nouvelle saisie")}</button>}
      {error && <p role="alert" className="text-[15px] text-(--ep-pink)">{t(error)}</p>}

      {records.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Records")}</h2></div>
          <ul className="ep-group">
            {records.map((r) => (
              <li key={r.key} className="ep-exo">
                <span className="ep-exo-name">{t(r.label)}</span>
                <span className="ep-exo-target"><strong>{r.display}</strong><small>{frDate(r.date)}</small></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {logbook && discipline.key === "force" && (logbook.lifts.length > 0 || logbook.total != null) && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Depuis ton logbook")}</h2></div>
          <ul className="ep-group">
            {logbook.lifts.map((l) => (
              <li key={l.lift} className="ep-exo">
                <span className="ep-exo-name">{t(l.lift)}, {t("1RM estimé")}</span>
                <span className="font-semibold text-(--ep-strong) whitespace-nowrap">{Math.round(l.e1rm * 10) / 10} kg</span>
              </li>
            ))}
            {logbook.total != null && (
              <li className="ep-exo">
                <span className="ep-exo-name">{t("Total estimé (SBD)")}</span>
                <span className="font-semibold text-(--ep-strong)">{logbook.total} kg</span>
              </li>
            )}
          </ul>
        </section>
      )}

      {logbook && discipline.key === "calisthenics" && (logbook.skills.length > 0 || logbook.maxReps.length > 0) && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Depuis ton logbook")}</h2></div>
          <ul className="ep-group">
            {logbook.skills.map((s) => (
              <li key={s.key} className="ep-exo">
                <span className="ep-exo-name">{t(s.label)}</span>
                <span className="font-semibold text-(--ep-strong) whitespace-nowrap">{t(s.step)}{s.perf ? `, ${s.perf} ${s.unit === "sec" ? "s" : "reps"}` : ""}</span>
              </li>
            ))}
            {logbook.maxReps.map((m) => (
              <li key={m.name} className="ep-exo">
                <span className="ep-exo-name">{t(m.name)}</span>
                <span className="font-semibold text-(--ep-strong) whitespace-nowrap">{m.reps} reps</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Historique")}</h2></div>
        {list.length === 0 ? (
          <div className="ep-group"><p className="ep-group-empty">{readOnly ? t("Rien de noté") : t("Ta première saisie apparaîtra ici")}</p></div>
        ) : (
          <ul className="ep-group">
            {list.slice(0, 60).map((e) => {
              const kind = discipline.kinds.find((k) => k.key === e.kind);
              return (
                <li key={e.id} className="ep-group-row">
                  <span className="ep-group-text">
                    <strong>{kind?.summary(e.data) ?? ""}</strong>
                    <small>{kind?.label ?? e.kind}, {frDate(e.performed_on)}{e.data.notes ? `. ${String(e.data.notes)}` : ""}</small>
                  </span>
                  {!readOnly && (
                    <button
                      aria-label={t("Supprimer cette saisie")}
                      onClick={() => startTransition(async () => { const r = await safeAction(() => deletePerformanceEntryAction(e.id)); if (r.error) setError(r.error); else router.refresh(); })}
                      className="w-10 h-10 flex items-center justify-center text-(--ep-muted) hover:text-red-400"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {discipline.tip && <p className="text-[15px] text-(--ep-muted) leading-relaxed px-1">{t(discipline.tip)}</p>}

      {adding && (
        <EntrySheet
          kinds={discipline.kinds}
          title={`${t("Nouvelle saisie")} : ${t(discipline.menuLabel)}`}
          pending={pending}
          onClose={() => setAdding(false)}
          onSubmit={(kind, date, data) =>
            startTransition(async () => {
              const res = await safeAction(() => addPerformanceEntryAction({ discipline: discipline.key, kind, performedOn: date, data }));
              if (res.error) setError(res.error);
              else {
                setError(null);
                setAdding(false);
                router.refresh();
              }
            })
          }
          error={error}
        />
      )}
    </div>
  );
}

// Pratique du questionnaire Mon appli qui active chaque discipline (le plus
// souvent la même clé ; la prépa vient de « Bodybuilding de compétition »).
const PRACTICE_OF: Partial<Record<DisciplineKey, string>> = { prepa: "bodybuilding_compet" };
const practiceOf = (k: DisciplineKey) => PRACTICE_OF[k] ?? k;

function PracticePicker({ current, isMan, onSave, pending, error }: { current: string[]; isMan: boolean; onSave: (l: string[]) => void; pending: boolean; error: string | null }) {
  const t = useT();
  const practices = new Set(DISCIPLINES.map((d) => practiceOf(d.key)));
  const [sel, setSel] = useState<string[]>(current.filter((c) => practices.has(c)));
  return (
    <div className="ep-stack">
      <div className="ep-group">
        {DISCIPLINES.filter((d) => !isMan || d.key !== "maternite").map((d) => {
          const value = practiceOf(d.key);
          const on = sel.includes(value);
          return (
            <button key={d.key} type="button" aria-pressed={on} onClick={() => setSel((s) => (on ? s.filter((x) => x !== value) : [...s, value]))} className="ep-check-row">
              <strong>{t(d.label)}</strong>
              <i aria-hidden>{on && <Check size={16} strokeWidth={3} />}</i>
            </button>
          );
        })}
      </div>
      {error && <p role="alert" className="text-[15px] text-(--ep-pink)">{t(error)}</p>}
      <button
        disabled={pending || sel.length === 0}
        onClick={() => onSave([...new Set([...current.filter((c) => !practices.has(c)), ...sel])])}
        className="ep-btn-primary w-full"
      >
        {t("Activer")}
      </button>
    </div>
  );
}

function EntrySheet({ kinds, title, onClose, onSubmit, pending, error }: { kinds: EntryKind[]; title: string; onClose: () => void; onSubmit: (kind: string, date: string, data: Record<string, unknown>) => void; pending: boolean; error: string | null }) {
  const t = useT();
  const [kindKey, setKindKey] = useState(kinds[0].key);
  const [date, setDate] = useState(todayIso());
  const [values, setValues] = useState<Record<string, string>>({});
  const kind = useMemo(() => kinds.find((k) => k.key === kindKey) ?? kinds[0], [kinds, kindKey]);
  const set = (k: string, v: string) => setValues((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-(--ep-shade)/60" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-(--ep-s1) p-5 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[20px] font-semibold tracking-tight text-(--ep-strong)">{title}</p>
          <button aria-label={t("Fermer")} onClick={onClose} className="w-10 h-10 flex items-center justify-center text-(--ep-ink)/60"><X size={18} /></button>
        </div>
        {kinds.length > 1 && (
          <div className="flex gap-1.5 mb-3 flex-wrap" role="radiogroup" aria-label={t("Type de saisie")}>
            {kinds.map((k) => (
              <button key={k.key} role="radio" aria-checked={k.key === kindKey} onClick={() => { setKindKey(k.key); setValues({}); }} data-on={k.key === kindKey || undefined} className="ep-opt">
                {t(k.label)}
              </button>
            ))}
          </div>
        )}
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[15px] font-medium text-(--ep-ink)">{t("Date")}</span>
            <DateField value={date} max={todayIso()} onChange={setDate} label={t("Date")} />
          </div>
          {kind.fields.map((f) => (
            <FieldInput key={f.key} field={f} value={values[f.key] ?? ""} onChange={(v) => set(f.key, v)} />
          ))}
          {error && <p role="alert" className="text-[15px] text-(--ep-pink)">{t(error)}</p>}
          <button disabled={pending} onClick={() => onSubmit(kind.key, date, values)} className="ep-btn-primary w-full">
            {pending ? t("Enregistrement...") : t("Enregistrer")}
          </button>
        </div>
      </div>
    </div>
  );
}

function FieldInput({ field, value, onChange }: { field: FieldDef; value: string; onChange: (v: string) => void }) {
  const t = useT();
  const label = (
    <span className="text-[15px] font-medium text-(--ep-ink)">
      {t(field.label)}
      {field.unit ? ` (${field.unit})` : ""}
      {field.required ? "" : <span className="font-normal text-(--ep-muted)">{", "}{t("facultatif")}</span>}
    </span>
  );
  if (field.type === "select") {
    return (
      <div>
        {label}
        <div className="mt-1 flex flex-wrap gap-1.5">
          {field.options?.map((o) => (
            <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(value === o ? "" : o)} data-on={value === o || undefined} className="ep-opt">
              {t(o)}
            </button>
          ))}
        </div>
        {field.hint && <span className="block mt-1 text-[11px] text-(--ep-muted)">{t(field.hint)}</span>}
      </div>
    );
  }
  if (field.type === "scale") {
    const min = field.min ?? 0;
    const max = field.max ?? 10;
    return (
      <div>
        {label}
        <div className="mt-1 flex flex-wrap gap-1">
          {Array.from({ length: max - min + 1 }, (_, i) => String(min + i)).map((n) => (
            <button key={n} type="button" aria-pressed={value === n} onClick={() => onChange(value === n ? "" : n)} data-on={value === n || undefined} className="ep-opt" style={{ minWidth: 44, padding: 0 }}>
              {n}
            </button>
          ))}
        </div>
        {field.hint && <span className="block mt-1 text-[11px] text-(--ep-muted)">{t(field.hint)}</span>}
      </div>
    );
  }
  return (
    <label className="block">
      {label}
      <input
        type={field.type === "number" ? "number" : "text"}
        inputMode={field.type === "number" ? "decimal" : field.type === "duration" ? "numeric" : undefined}
        step={field.step}
        min={field.min}
        placeholder={field.placeholder ?? (field.type === "duration" ? t("mm:ss ou h:mm:ss") : undefined)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="ep-input mt-2"
      />
      {field.hint && <span className="block mt-1 text-[11px] text-(--ep-muted)">{t(field.hint)}</span>}
    </label>
  );
}
