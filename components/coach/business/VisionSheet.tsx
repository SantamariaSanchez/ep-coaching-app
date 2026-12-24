"use client";

import { useState } from "react";
import { Check, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { safeAction } from "@/lib/safe-action";
import { ROADMAP_HORIZONS, ROADMAP_HORIZON_INFO, type RoadmapHorizon } from "@/lib/coach-roadmap";
import { addRoadmapMilestone, deleteRoadmapMilestone, renameRoadmapMilestone, saveRoadmapVision, toggleRoadmapMilestone } from "@/app/dashboard/coach/business/roadmap-actions";
import AutoText from "./AutoText";

export interface RoadmapMilestone { id: string; horizon: RoadmapHorizon; label: string; done: boolean }
export type Visions = Partial<Record<RoadmapHorizon, string>>;

/** Où il veut aller dans 1, 3, 10 et 20 ans, et les étapes pour y arriver. */
export default function VisionSheet({ visions, onVisions, milestones, onMilestones, onClose }: {
  visions: Visions;
  onVisions: (next: Visions) => void;
  milestones: RoadmapMilestone[];
  onMilestones: (change: (prev: RoadmapMilestone[]) => RoadmapMilestone[]) => void;
  onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [horizon, setHorizon] = useState<RoadmapHorizon>("1_an");
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<RoadmapMilestone | null>(null);
  const info = ROADMAP_HORIZON_INFO[horizon];
  const steps = milestones.filter((m) => m.horizon === horizon);
  const fail = (error?: string) => toast(t(error ?? "Ça n'a pas marché, réessaie."), { error: true });

  async function add(label: string, done = false) {
    const r = await safeAction(() => addRoadmapMilestone(horizon, label));
    if (r.error || !r.id) { fail(r.error); return false; }
    const step = { id: r.id, horizon, label, done };
    onMilestones((prev) => [...prev, step]);
    if (done) void safeAction(() => toggleRoadmapMilestone(step.id, true));
    return true;
  }

  async function submit() {
    const label = draft.trim();
    if (!label) return;
    const target = editing;
    setDraft("");
    setEditing(null);
    if (!target) { if (!(await add(label))) setDraft(label); return; }
    onMilestones((prev) => prev.map((m) => (m.id === target.id ? { ...m, label } : m)));
    const r = await safeAction(() => renameRoadmapMilestone(target.id, label));
    if (r.error) { onMilestones((prev) => prev.map((m) => (m.id === target.id ? target : m))); fail(r.error); }
  }

  async function toggle(m: RoadmapMilestone) {
    onMilestones((prev) => prev.map((x) => (x.id === m.id ? { ...x, done: !m.done } : x)));
    const r = await safeAction(() => toggleRoadmapMilestone(m.id, !m.done));
    if (r.error) { onMilestones((prev) => prev.map((x) => (x.id === m.id ? m : x))); fail(r.error); }
  }

  async function remove(m: RoadmapMilestone) {
    onMilestones((prev) => prev.filter((x) => x.id !== m.id));
    const r = await safeAction(() => deleteRoadmapMilestone(m.id));
    if (r.error) { onMilestones((prev) => [...prev, m]); fail(r.error); return; }
    toast(t("Étape supprimée"), { actionLabel: t("Annuler"), onAction: () => void add(m.label, m.done) });
  }

  const [hold, menu] = useHoldMenu((m: RoadmapMilestone) => ({
    title: m.label,
    actions: [
      { label: t("Modifier"), icon: Pencil, run: () => { setEditing(m); setDraft(m.label); } },
      { label: t("Copier"), icon: Copy, run: () => { void navigator.clipboard.writeText(m.label).then(() => toast(t("Copié"))); } },
      { label: t("Supprimer"), icon: Trash2, danger: true, run: () => void remove(m) },
    ],
  }));

  return (
    <Sheet label={t("Vision")} onClose={onClose}>
      <h2 className="ep-sheet-title">{t("Vision")}</h2>
      <div className="ep-form" style={{ marginTop: 18 }}>
        <div className="ep-seg" role="tablist">
          {ROADMAP_HORIZONS.map((h) => (
            <button key={h} type="button" role="tab" aria-selected={h === horizon} onClick={() => { setHorizon(h); setEditing(null); setDraft(""); }}>{t(ROADMAP_HORIZON_INFO[h].label)}</button>
          ))}
        </div>
        <div className="ep-field">
          <span>{t(info.prompt)}</span>
          <AutoText key={horizon} value={visions[horizon] ?? ""} label={t(info.prompt)} placeholder={t(info.placeholder)} rows={4}
            onSave={(text) => { onVisions({ ...visions, [horizon]: text }); return saveRoadmapVision(horizon, text); }} />
        </div>
        <div className="ep-field">
          <span>{t("Les étapes")}</span>
          {steps.length > 0 && (
            <div className="ep-group ep-biz-steps">
              {steps.map((m) => (
                <button key={m.id} type="button" className="ep-check-row" aria-pressed={m.done} {...hold(m)} onClick={() => void toggle(m)}>
                  <strong>{m.label}</strong><i>{m.done && <Check size={16} strokeWidth={2.6} aria-hidden />}</i>
                </button>
              ))}
            </div>
          )}
          <form className="ep-biz-add" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <input className="ep-input" value={draft} maxLength={300} onChange={(e) => setDraft(e.target.value)} placeholder={t(info.examples[0])} aria-label={t("Nouvelle étape")} />
            <button type="submit" className="ep-round-btn" disabled={!draft.trim()} aria-label={t(editing ? "Enregistrer" : "Ajouter")}>{editing ? <Check size={20} aria-hidden /> : <Plus size={20} aria-hidden />}</button>
          </form>
        </div>
      </div>
      {menu}
    </Sheet>
  );
}
