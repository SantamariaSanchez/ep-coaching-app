"use client";

import { useState } from "react";
import { Droplet, Plus, Trash2 } from "lucide-react";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { intlLocale } from "@/lib/i18n";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import DateField from "@/components/ui/DateField";
import Figures from "@/components/ui/Figures";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { PERIOD_SYMPTOMS } from "@/lib/period-input";
import { safeAction } from "@/lib/safe-action";
import type { CycleStats, PeriodLog } from "@/utils/period-tracking";

type Input = { start_date: string; end_date: string | null; flow: string | null; symptoms: string[]; notes: string | null };

const FLOW: [string, string][] = [["leger", "Léger"], ["moyen", "Moyen"], ["abondant", "Abondant"]];
const EMPTY: Input = { start_date: "", end_date: null, flow: null, symptoms: [], notes: null };

/** Le cycle : ce qui se répète, le prochain, et un geste pour noter. Utilisé
 *  par la cliente (page Mon cycle) et par le coach (sa fiche). */
export default function ClientPeriodTracking({ clientId, logs: initial, stats, addPeriodLog, deletePeriodLog }: {
  clientId: string;
  logs: PeriodLog[];
  stats: CycleStats;
  addPeriodLog: (clientId: string, data: Input) => Promise<{ error?: string; id?: string }>;
  deletePeriodLog: (clientId: string, logId: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const lang = intlLocale(useLocale());
  const short = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: "numeric", month: "short" });
  const long = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: "numeric", month: "long" });
  const toast = useToast();
  const [logs, setLogs] = useState(initial);
  const [synced, setSynced] = useState(initial);
  if (synced !== initial) { setSynced(initial); setLogs(initial); }
  const [form, setForm] = useState<Input | null>(null);

  const sorted = (list: PeriodLog[]) => [...list].sort((a, b) => b.start_date.localeCompare(a.start_date));

  // La ligne apparaît tout de suite, le serveur confirme derrière ; en cas
  // d'échec elle repart et la fiche revient remplie.
  async function add(data: Input) {
    const tmp = `tmp-${Date.now()}`;
    setForm(null);
    setLogs((prev) => sorted([{ id: tmp, client_id: clientId, ...data, flow: data.flow as PeriodLog["flow"], created_at: new Date().toISOString() }, ...prev]));
    const res = await safeAction<{ error?: string; id?: string }>(() => addPeriodLog(clientId, data));
    if (res.error) {
      setLogs((prev) => prev.filter((l) => l.id !== tmp));
      setForm(data);
      toast(t(res.error), { error: true });
      return;
    }
    if (res.id) setLogs((prev) => prev.map((l) => (l.id === tmp ? { ...l, id: res.id as string } : l)));
  }
  async function drop(log: PeriodLog) {
    if (log.id.startsWith("tmp-")) return;
    setLogs((prev) => prev.filter((l) => l.id !== log.id));
    const res = await safeAction(() => deletePeriodLog(clientId, log.id));
    if (res.error) { setLogs((prev) => sorted([...prev, log])); toast(t(res.error), { error: true }); return; }
    toast(t("Cycle supprimé"), { actionLabel: t("Annuler"), onAction: () => void add({ start_date: log.start_date, end_date: log.end_date, flow: log.flow, symptoms: log.symptoms, notes: log.notes }) });
  }
  const [hold, menu] = useHoldMenu<PeriodLog>((l) => ({ title: long(l.start_date), actions: [{ label: t("Supprimer"), icon: Trash2, danger: true, run: () => void drop(l) }] }));

  const figures = [
    ...(stats.nextEstimated ? [{ value: short(stats.nextEstimated), label: t("prochaines règles") }] : []),
    ...(stats.avgCycleLength ? [{ value: `${stats.avgCycleLength} j`, label: t("cycle") }] : []),
    ...(stats.avgPeriodLength ? [{ value: `${stats.avgPeriodLength} j`, label: t("règles") }] : []),
  ];
  const set = (patch: Partial<Input>) => setForm((f) => (f ? { ...f, ...patch } : f));

  return (
    <div className="ep-stack">
      {figures.length > 0 && <Figures items={figures} />}
      {logs.length === 0 ? (
        <div className="ep-empty">
          <Droplet size={26} strokeWidth={1.6} aria-hidden />
          <strong>{t("Aucun cycle noté")}</strong>
          <button type="button" className="ep-btn-primary" onClick={() => setForm(EMPTY)}>{t("Noter les règles")}</button>
        </div>
      ) : (
        <>
          <button type="button" className="ep-btn-secondary" onClick={() => setForm(EMPTY)}><Plus size={18} aria-hidden /> {t("Noter les règles")}</button>
          <ul className="ep-group">
            {logs.map((l) => (
              <li key={l.id} className="ep-group-row" {...hold(l)}>
                <Droplet size={20} strokeWidth={1.8} className="ep-group-icon" aria-hidden />
                <span className="ep-group-text">
                  <strong>{long(l.start_date)}{l.end_date ? ` - ${long(l.end_date)}` : ""}</strong>
                  {(l.flow || l.symptoms.length > 0 || l.notes) && <small>{[FLOW.find(([k]) => k === l.flow)?.[1], ...l.symptoms, l.notes].filter((x): x is string => !!x).map((x) => t(x)).join(", ")}</small>}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {menu}
      {form && (
        <Sheet
          label={t("Noter les règles")}
          onClose={() => setForm(null)}
          footer={<button type="button" className="ep-btn-primary" style={{ width: "100%" }} disabled={!form.start_date} onClick={() => void add({ ...form, notes: form.notes?.trim() || null })}>{t("Enregistrer")}</button>}
        >
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Noter les règles")}</h2>
          <div className="ep-form" style={{ marginTop: 16 }}>
            <div className="ep-field-pair">
              <div className="ep-field"><span>{t("Début")}</span><DateField label={t("Début")} value={form.start_date} onChange={(v) => set({ start_date: v })} placeholder={t("Choisir")} /></div>
              <div className="ep-field"><span>{t("Fin")}</span><DateField label={t("Fin")} value={form.end_date ?? ""} min={form.start_date || undefined} onChange={(v) => set({ end_date: v || null })} placeholder={t("Plus tard")} /></div>
            </div>
            <div className="ep-seg" role="radiogroup" aria-label={t("Flux")}>
              {FLOW.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={form.flow === k} onClick={() => set({ flow: form.flow === k ? null : k })}>{t(l)}</button>)}
            </div>
            <div className="ep-chips" data-wrap>
              {PERIOD_SYMPTOMS.map((s) => <button key={s} type="button" className="ep-chip" aria-pressed={form.symptoms.includes(s)} onClick={() => set({ symptoms: form.symptoms.includes(s) ? form.symptoms.filter((x) => x !== s) : [...form.symptoms, s] })}>{t(s)}</button>)}
            </div>
            <textarea className="ep-input ep-autogrow" rows={2} value={form.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} placeholder={t("Note")} aria-label={t("Note")} />
          </div>
        </Sheet>
      )}
    </div>
  );
}
