"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { Plus, Trash2, Droplet } from "lucide-react";
import type { PeriodLog, CycleStats } from "@/utils/period-tracking";
import { PERIOD_SYMPTOMS } from "@/lib/period-input";

const inputClass =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 focus:border-(--ep-accent)/60 rounded-lg px-3 py-2.5 text-sm text-(--ep-strong) placeholder-(--ep-ink)/20 outline-none transition-colors";
const labelClass = "block text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5";

const FLOW_LABELS: Record<string, string> = { leger: "Léger", moyen: "Moyen", abondant: "Abondant" };
const SYMPTOM_OPTIONS = PERIOD_SYMPTOMS;

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-(--ep-s2) border border-(--ep-line)/20 rounded-xl px-3 py-2.5 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{label}</p>
      <p className="text-sm font-semibold text-(--ep-strong) mt-0.5">{value}</p>
    </div>
  );
}

export default function ClientPeriodTracking({
  clientId,
  logs: initialLogs,
  stats,
  addPeriodLog,
  deletePeriodLog,
}: {
  clientId: string;
  logs: PeriodLog[];
  stats: CycleStats;
  addPeriodLog: (
    clientId: string,
    data: { start_date: string; end_date: string | null; flow: string | null; symptoms: string[]; notes: string | null }
  ) => Promise<{ error?: string; id?: string }>;
  deletePeriodLog: (clientId: string, logId: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const [logs, setLogs] = useState(initialLogs);

  // MASTERCLASS.md Axe E : resynchronise depuis le serveur quand
  // initialLogs change (même piège que todayLogs dans ClientNutritionView —
  // useState ne reprend jamais un nouveau prop après le premier rendu).
  // Ajustement pendant le rendu (recommandé par React) plutôt qu'un effet.
  const [syncedLogs, setSyncedLogs] = useState(initialLogs);
  if (syncedLogs !== initialLogs) {
    setSyncedLogs(initialLogs);
    setLogs(initialLogs);
  }
  const [showForm, setShowForm] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [flow, setFlow] = useState<string>("");
  const [symptoms, setSymptoms] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleSymptom(s: string) {
    setSymptoms((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  }

  async function handleAdd() {
    if (!startDate) {
      setError("Indique au moins la date de début.");
      return;
    }
    // Enregistrement instantané (16/12/2026) : le cycle apparaît tout de suite,
    // le serveur confirme en arrière-plan ; en cas d'échec, la ligne disparaît
    // et le formulaire revient rempli avec l'erreur.
    setError(null);
    const draft = { startDate, endDate, flow, symptoms: new Set(symptoms), notes };
    const tmpId = `tmp-${Date.now()}`;
    const entry: PeriodLog = { id: tmpId, client_id: clientId, start_date: startDate, end_date: endDate || null, flow: (flow || null) as PeriodLog["flow"], symptoms: [...symptoms], notes: notes.trim() || null, created_at: new Date().toISOString() };
    setLogs((prev) => [entry, ...prev].sort((a, b) => b.start_date.localeCompare(a.start_date)));
    setStartDate("");
    setEndDate("");
    setFlow("");
    setSymptoms(new Set());
    setNotes("");
    setShowForm(false);
    setSaving(true);
    const res = await addPeriodLog(clientId, {
      start_date: entry.start_date,
      end_date: entry.end_date,
      flow: entry.flow,
      symptoms: entry.symptoms,
      notes: entry.notes,
    });
    setSaving(false);
    if (res.error) {
      setLogs((prev) => prev.filter((l) => l.id !== tmpId));
      setStartDate(draft.startDate);
      setEndDate(draft.endDate);
      setFlow(draft.flow);
      setSymptoms(draft.symptoms);
      setNotes(draft.notes);
      setShowForm(true);
      setError(res.error);
      return;
    }
    if (res.id) setLogs((prev) => prev.map((l) => (l.id === tmpId ? { ...l, id: res.id as string } : l)));
  }

  async function handleDelete(logId: string) {
    if (logId.startsWith("tmp-")) return; // encore en cours d'enregistrement
    const removed = logs.find((l) => l.id === logId);
    setLogs((prev) => prev.filter((l) => l.id !== logId));
    const res = await deletePeriodLog(clientId, logId);
    // MASTERCLASS.md Axe B (repasse 2026-09-10) : la suppression optimiste
    // n'était jamais annulée en cas d'échec serveur — le cycle réapparaissait
    // en base mais restait invisible côté client jusqu'au prochain rechargement.
    if (res.error && removed) {
      setError(res.error);
      setLogs((prev) => [...prev, removed].sort((a, b) => b.start_date.localeCompare(a.start_date)));
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-(--ep-muted) leading-relaxed">
        {t("Note le début de chaque cycle : la durée moyenne se calcule seule.")}
      </p>

      <div className="grid grid-cols-3 gap-2">
        <StatCard label={t("Cycle moyen")} value={stats.avgCycleLength ? `${stats.avgCycleLength}j` : "···"} />
        <StatCard label={t("Règles (moy.)")} value={stats.avgPeriodLength ? `${stats.avgPeriodLength}j` : "···"} />
        <StatCard
          label={t("Prochain cycle")}
          value={
            stats.nextEstimated
              ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(stats.nextEstimated))
              : "···"
          }
        />
      </div>

      {!showForm ? (
        <button
          onClick={() => setShowForm(true)}
          className="w-full flex items-center justify-center gap-1.5 border border-dashed border-(--ep-line)/30 hover:border-(--ep-line)/55 rounded-xl px-4 py-2.5 text-xs font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors"
        >
          <Plus size={13} />{" "}{t("Logger un cycle")}
        </button>
      ) : (
        <div className="bg-(--ep-s1) border border-(--ep-line)/30 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>{t("Date de début")}</label>
              <input aria-label={t("Date de début")} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>{t("Date de fin (optionnel)")}</label>
              <input aria-label={t("Date de fin (optionnel)")} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>{t("Flux")}</label>
            <div className="flex gap-1.5">
              {Object.entries(FLOW_LABELS).map(([key, l]) => (
                <button
                  key={key}
                  onClick={() => setFlow(flow === key ? "" : key)}
                  className={`flex-1 text-xs font-semibold uppercase tracking-widest px-2 py-2 rounded-lg border transition-colors ${
                    flow === key ? "bg-(--ep-accent)/15 border-(--ep-accent)/50 text-(--ep-strong)" : "border-(--ep-line)/25 text-(--ep-muted)"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelClass}>{t("Symptômes")}</label>
            <div className="flex flex-wrap gap-1.5">
              {SYMPTOM_OPTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => toggleSymptom(s)}
                  className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                    symptoms.has(s) ? "bg-(--ep-accent) border-(--ep-accent) text-(--ep-on-accent)" : "border-(--ep-line)/25 text-(--ep-muted)"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelClass}>{t("Notes")}</label>
            <textarea aria-label={t("Notes")} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${inputClass} resize-none`} />
          </div>
          {error && <p className="text-xs text-red-400">{t(error)}</p>}
          <div className="flex gap-2">
            <button onClick={() => setShowForm(false)} className="flex-1 text-xs font-semibold uppercase tracking-widest text-(--ep-muted) border border-(--ep-line)/25 rounded-lg py-2.5">
              {t("Annuler")}
            </button>
            <button
              onClick={handleAdd}
              disabled={saving}
              className="flex-1 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest rounded-lg py-2.5 transition-colors"
            >
              {t("Enregistrer")}
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {logs.map((log) => (
          <div key={log.id} className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl p-3 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Droplet size={13} className="text-(--ep-accent) mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-(--ep-strong)">
                  {new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(log.start_date))}
                  {log.end_date && ` → ${new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(log.end_date))}`}
                </p>
                {(log.flow || log.symptoms.length > 0) && (
                  <p className="text-[11px] text-(--ep-muted) mt-0.5">
                    {log.flow ? FLOW_LABELS[log.flow] : ""}
                    {log.flow && log.symptoms.length > 0 ? " · " : ""}
                    {log.symptoms.join(", ")}
                  </p>
                )}
                {log.notes && <p className="text-[11px] text-(--ep-muted) mt-0.5">{log.notes}</p>}
              </div>
            </div>
            <button onClick={() => handleDelete(log.id)} aria-label={t("Supprimer ce cycle")} className="text-(--ep-muted) hover:text-red-400 flex-shrink-0">
              <Trash2 size={13} />
            </button>
          </div>
        ))}
        {logs.length === 0 && (
          <p className="text-xs text-(--ep-muted) text-center py-6">{t("Aucun cycle loggé pour l'instant.")}</p>
        )}
      </div>
    </div>
  );
}
