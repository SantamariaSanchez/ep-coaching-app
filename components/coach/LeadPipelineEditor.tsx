"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Settings2, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { MAX_STAGES, stageKeyFromLabel, stageKind, type PipelineStage } from "@/lib/lead-pipeline";

// Éditeur des étapes du pipeline de leads (lib/lead-pipeline.ts). « Nouveau »,
// « Converti » et « Perdu » se renomment mais restent en place ; les étapes du
// milieu s'ajoutent, se renomment, se déplacent et se suppriment (leurs leads
// repartent à « Nouveau », côté serveur).

export default function LeadPipelineEditor({
  pipeline,
  onSave,
}: {
  pipeline: PipelineStage[];
  onSave: (stages: PipelineStage[]) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PipelineStage[]>(pipeline);
  const [newLabel, setNewLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const middle = draft.filter((s) => stageKind(s.key) === "open");
  const fixedStart = draft.filter((s) => stageKind(s.key) === "entry");
  const fixedEnd = draft.filter((s) => stageKind(s.key) === "won" || stageKind(s.key) === "lost");

  function patch(key: string, change: Partial<PipelineStage>) {
    setDraft((d) => d.map((s) => (s.key === key ? { ...s, ...change } : s)));
  }

  function move(key: string, dir: -1 | 1) {
    const m = [...middle];
    const i = m.findIndex((s) => s.key === key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= m.length) return;
    [m[i], m[j]] = [m[j], m[i]];
    setDraft([...fixedStart, ...m, ...fixedEnd]);
  }

  function remove(key: string) {
    setDraft((d) => d.filter((s) => s.key !== key));
  }

  function add() {
    const label = newLabel.trim();
    const key = stageKeyFromLabel(label);
    if (!label || !key || draft.some((s) => s.key === key) || draft.length >= MAX_STAGES) return;
    setDraft([...fixedStart, ...middle, { key, label }, ...fixedEnd]);
    setNewLabel("");
  }

  async function save() {
    setSaving(true);
    setMsg(null);
    const res = await onSave(draft);
    setSaving(false);
    setMsg(res.error ? t(res.error) : t("Étapes enregistrées."));
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft(pipeline);
          setOpen(true);
        }}
        className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold text-(--ep-muted) hover:text-(--ep-strong)"
      >
        <Settings2 size={13} /> {t("Modifier les étapes")}
      </button>
    );
  }

  const input =
    "bg-(--ep-bg) border border-(--ep-line)/30 rounded-lg px-2.5 py-2 text-xs text-(--ep-strong) outline-none focus:border-(--ep-accent)/60";

  const row = (s: PipelineStage, editable: boolean, i?: number) => (
    <li key={s.key} className="flex flex-wrap items-center gap-1.5">
      <input
        value={s.label}
        onChange={(e) => patch(s.key, { label: e.target.value })}
        maxLength={40}
        aria-label={t("Nom de l'étape")}
        className={`${input} w-36`}
      />
      {stageKind(s.key) !== "won" && stageKind(s.key) !== "lost" && (
        <input
          value={s.suggestion ?? ""}
          onChange={(e) => patch(s.key, { suggestion: e.target.value })}
          maxLength={120}
          placeholder={t("Action suggérée")}
          aria-label={t("Action suggérée")}
          className={`${input} flex-1 min-w-[140px]`}
        />
      )}
      {editable && typeof i === "number" && (
        <>
          <button type="button" onClick={() => move(s.key, -1)} disabled={i === 0} aria-label={t("Monter")} className="w-9 h-9 flex items-center justify-center text-(--ep-muted) disabled:opacity-25">
            <ArrowUp size={13} />
          </button>
          <button type="button" onClick={() => move(s.key, 1)} disabled={i === middle.length - 1} aria-label={t("Descendre")} className="w-9 h-9 flex items-center justify-center text-(--ep-muted) disabled:opacity-25">
            <ArrowDown size={13} />
          </button>
          <button type="button" onClick={() => remove(s.key)} aria-label={t("Supprimer l'étape")} className="w-9 h-9 flex items-center justify-center text-(--ep-muted) hover:text-red-400">
            <Trash2 size={13} />
          </button>
        </>
      )}
    </li>
  );

  return (
    <div className="mb-4 bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-3">
      <p className="text-[11px] text-(--ep-muted) mb-2.5">
        {t("Nouveau, Converti et Perdu restent au début et à la fin. Les leads d'une étape supprimée repartent à Nouveau.")}
      </p>
      <ul className="space-y-1.5">
        {fixedStart.map((s) => row(s, false))}
        {middle.map((s, i) => row(s, true, i))}
        {fixedEnd.map((s) => row(s, false))}
      </ul>
      {draft.length < MAX_STAGES && (
        <div className="mt-2.5 flex items-center gap-1.5">
          <input
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
            maxLength={40}
            placeholder={t("Nouvelle étape (ex. Audit réservé)")}
            aria-label={t("Nouvelle étape")}
            className={`${input} w-56`}
          />
          <button type="button" onClick={add} className="flex items-center gap-1 px-2.5 h-9 rounded-lg text-[11px] font-semibold border border-(--ep-line)/30 text-(--ep-ink)/70">
            <Plus size={13} /> {t("Ajouter")}
          </button>
        </div>
      )}
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={save} disabled={saving} className="px-3 h-9 rounded-lg text-xs font-semibold bg-(--ep-accent) text-(--ep-on-accent) disabled:opacity-50">
          {saving ? t("Enregistrement…") : t("Enregistrer")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="px-3 h-9 rounded-lg text-xs text-(--ep-muted)">
          {t("Fermer")}
        </button>
        {msg && <span className="text-[11px] text-(--ep-muted)">{msg}</span>}
      </div>
    </div>
  );
}
