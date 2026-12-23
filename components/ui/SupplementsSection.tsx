"use client";

import Glyph from "@/components/ui/Glyph";
import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { Plus, Pill, X, RotateCcw, Trash2 } from "lucide-react";
import type { ClientSupplement } from "@/utils/supplements";

const inputCls =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/60 transition-colors";

const TIMING_SUGGESTIONS = [
  "Matin",
  "Midi",
  "Soir",
  "Avant entraînement",
  "Après entraînement",
  "Au coucher",
  "Avec repas",
];

export default function SupplementsSection({
  supplements,
  isCoachView = false,
  onAdd,
  onSetStatus,
  onDelete,
}: {
  supplements: ClientSupplement[];
  isCoachView?: boolean;
  onAdd: (input: { name: string; dosage?: string; timing?: string; notes?: string }) => Promise<{ error?: string }>;
  onSetStatus: (id: string, status: "active" | "stopped") => Promise<{ error?: string }>;
  onDelete: (id: string) => Promise<{ error?: string }>;
}) {
  const tr = useT();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [timing, setTiming] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const active = supplements.filter((s) => s.status === "active");
  const stopped = supplements.filter((s) => s.status === "stopped");

  async function handleAdd() {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(null);
    const result = await onAdd({
      name,
      dosage: dosage || undefined,
      timing: timing || undefined,
      notes: notes || undefined,
    });
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setName("");
    setDosage("");
    setTiming("");
    setNotes("");
    setShowForm(false);
  }

  async function handleToggle(s: ClientSupplement) {
    setBusyId(s.id);
    await onSetStatus(s.id, s.status === "active" ? "stopped" : "active");
    setBusyId(null);
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    await onDelete(id);
    setBusyId(null);
  }

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <Pill size={14} className="text-(--ep-accent)" />
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
            {tr("Compléments alimentaires")}
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) transition-colors"
        >
          {showForm ? <X size={12} /> : <Plus size={12} />}
          {showForm ? tr("Fermer") : isCoachView ? tr("Suggérer") : tr("Ajouter")}
        </button>
      </div>
      <p className="text-[11px] text-(--ep-muted) mb-4">
        {isCoachView
          ? tr("Liste des compléments de ce client. Ajoute une suggestion, il la verra dans son espace nutrition.")
          : tr("Ta liste de compléments : nom, dosage, moment de prise. Ton coach peut aussi t'en suggérer.")}
      </p>

      {showForm && (
        <div className="bg-(--ep-s2) border border-(--ep-line)/25 rounded-xl p-4 mb-4 space-y-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={tr("Nom (ex. Créatine monohydrate)")} aria-label={tr("Nom (ex. Créatine monohydrate)")}
            className={inputCls}
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              placeholder={tr("Dosage (ex. 5g)")} aria-label={tr("Dosage (ex. 5g)")}
              className={inputCls}
            />
            <input
              value={timing}
              onChange={(e) => setTiming(e.target.value)}
              placeholder={tr("Moment de prise")} aria-label={tr("Moment de prise")}
              list="supplement-timing-options"
              className={inputCls}
            />
            <datalist id="supplement-timing-options">
              {TIMING_SUGGESTIONS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={tr("Notes (optionnel)")} aria-label={tr("Notes (optionnel)")}
            rows={2}
            className={inputCls + " resize-none"}
          />
          {error && <p className="text-[11px] text-red-400 font-semibold"><Glyph value="⚠" /> {tr(error)}</p>}
          <div className="flex justify-end">
            <button
              onClick={handleAdd}
              disabled={!name.trim() || saving}
              className="bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-40 text-(--ep-on-accent) text-xs font-bold uppercase tracking-widest px-4 py-2 rounded-lg transition-colors"
            >
              {saving ? tr("Ajout…") : isCoachView ? tr("Suggérer") : tr("Ajouter")}
            </button>
          </div>
        </div>
      )}

      {supplements.length === 0 && !showForm ? (
        <p className="text-xs text-(--ep-muted) text-center py-4">
          {isCoachView ? tr("Aucun complément renseigné pour ce client.") : tr("Aucun complément renseigné pour l'instant.")}
        </p>
      ) : (
        <div className="space-y-2">
          {[...active, ...stopped].map((s) => (
            <div
              key={s.id}
              className={`flex items-start justify-between gap-3 rounded-lg px-3 py-2.5 border ${
                s.status === "stopped"
                  ? "border-(--ep-line)/10 bg-(--ep-s2)/40 opacity-50"
                  : "border-(--ep-line)/20 bg-(--ep-s2)"
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-(--ep-strong) truncate">
                  {s.name}
                  {s.dosage && <span className="text-(--ep-muted) font-normal"> · {s.dosage}</span>}
                </p>
                <p className="text-[11px] text-(--ep-muted) mt-0.5">
                  {s.timing && <span>{s.timing}</span>}
                  {s.suggested_by && (
                    <span className="text-amber-400">
                      {s.timing ? " · " : ""}{tr("Suggéré par")}{" "}{s.suggested_by_name ?? tr("ton coach")}
                    </span>
                  )}
                </p>
                {s.notes && <p className="text-[11px] text-(--ep-muted) mt-1">{s.notes}</p>}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => handleToggle(s)}
                  disabled={busyId === s.id}
                  title={s.status === "active" ? tr("Arrêter") : tr("Reprendre")} aria-label={s.status === "active" ? tr("Arrêter") : tr("Reprendre")}
                  className={`text-[11px] font-bold uppercase tracking-widest transition-colors disabled:opacity-30 ${
                    s.status === "active"
                      ? "text-(--ep-muted) hover:text-amber-400"
                      : "text-(--ep-muted) hover:text-green-400"
                  }`}
                >
                  {s.status === "active" ? tr("Arrêter") : <RotateCcw size={12} />}
                </button>
                <button
                  onClick={() => handleDelete(s.id)}
                  disabled={busyId === s.id}
                  aria-label={`Supprimer ${s.name}`}
                  className="text-(--ep-muted) hover:text-red-400 transition-colors disabled:opacity-30"
                >
                  <Trash2 size={12} strokeWidth={1.8} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
