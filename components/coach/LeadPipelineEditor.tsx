"use client";

import { useState } from "react";
import { ArrowUp, Plus, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/ui/Sheet";
import { MAX_STAGES, stageKeyFromLabel, stageKind, type PipelineStage } from "@/lib/lead-pipeline";

/** Les étapes du suivi : on renomme, on remonte, on ajoute, on enlève. */
export default function LeadPipelineEditor({ pipeline, onSave, onClose }: {
  pipeline: PipelineStage[];
  onSave: (stages: PipelineStage[]) => Promise<{ error?: string; pipeline?: PipelineStage[] }>;
  onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [draft, setDraft] = useState(pipeline);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const isOpen = (s: PipelineStage) => stageKind(s.key) === "open";

  function up(key: string) {
    const mid = draft.filter(isOpen);
    const i = mid.findIndex((s) => s.key === key);
    if (i < 1) return;
    [mid[i - 1], mid[i]] = [mid[i], mid[i - 1]];
    setDraft([draft[0], ...mid, ...draft.filter((s) => ["won", "lost"].includes(stageKind(s.key)))]);
  }
  function add() {
    const label = name.trim();
    const key = stageKeyFromLabel(label);
    if (!key || draft.some((s) => s.key === key) || draft.length >= MAX_STAGES) return;
    const end = draft.findIndex((s) => stageKind(s.key) === "won");
    setDraft([...draft.slice(0, end), { key, label }, ...draft.slice(end)]);
    setName("");
  }
  async function save() {
    setBusy(true);
    const res = await onSave(draft);
    setBusy(false);
    if (res.error) toast(t(res.error), { error: true });
    else onClose();
  }

  return (
    <Sheet label={t("Étapes")} onClose={onClose} footer={<button type="button" className="ep-btn-primary w-full" disabled={busy} onClick={() => void save()}>{t("Enregistrer")}</button>}>
      <h2 className="ep-sheet-title" style={{ marginBottom: 14 }}>{t("Étapes")}</h2>
      <div className="ep-form" style={{ gap: 8 }}>
        {draft.map((s) => (
          <div key={s.key} className="ep-next">
            <input className="ep-input" maxLength={40} value={s.label} aria-label={t("Nom de l'étape")} onChange={(e) => setDraft((d) => d.map((x) => (x.key === s.key ? { ...x, label: e.target.value } : x)))} />
            {isOpen(s) && <button type="button" className="ep-round-btn" onClick={() => up(s.key)} aria-label={t("Monter")}><ArrowUp size={18} aria-hidden /></button>}
            {isOpen(s) && <button type="button" className="ep-round-btn" onClick={() => setDraft((d) => d.filter((x) => x.key !== s.key))} aria-label={t("Supprimer l'étape")}><Trash2 size={18} aria-hidden /></button>}
          </div>
        ))}
        {draft.length < MAX_STAGES && (
          <div className="ep-next">
            <input className="ep-input" maxLength={40} value={name} placeholder={t("Nouvelle étape")} aria-label={t("Nouvelle étape")} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
            <button type="button" className="ep-round-btn" onClick={add} aria-label={t("Ajouter")}><Plus size={20} aria-hidden /></button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
