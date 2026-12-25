"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import QuickRoadmapForm, { type ObjectiveRow, type PhaseRow } from "@/components/roadmap/QuickRoadmapForm";
import { datesToPhase, dateToWeek, phaseToDates, weekToDate } from "@/lib/roadmap-template-weeks";
import { safeAction } from "@/lib/safe-action";
import type { RoadmapTemplateInput, RoadmapTemplateWithDetails } from "@/utils/roadmap-templates";

// Le même écran que le parcours d'une cliente, sans les dates : un modèle se
// compte en semaines. Le départ est fictif, il ne sort jamais d'ici.
const START = "2024-01-01";

export default function RoadmapTemplateEditor({
  templateId,
  template,
  saveRoadmapTemplate,
}: {
  templateId: string | null;
  template: RoadmapTemplateWithDetails | null;
  saveRoadmapTemplate: (templateId: string | null, input: RoadmapTemplateInput) => Promise<{ id?: string; error?: string }>;
}) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(template?.name ?? "");
  const [notes, setNotes] = useState(template?.notes ?? "");
  const [phases, setPhases] = useState<PhaseRow[]>(() =>
    (template?.phases ?? []).map((p, i) => ({ localId: p.id, type: p.type, label: p.label, notes: p.notes, position: i, ...phaseToDates(START, p) }))
  );
  const [objectives, setObjectives] = useState<ObjectiveRow[]>(() =>
    (template?.milestones ?? []).map((m) => ({
      localId: m.id, type: m.type, term: m.term, label: m.label, target_date: weekToDate(START, m.week_offset),
      target_value: m.target_value, target_unit: m.target_unit, description: m.description, is_achieved: false, achieved_at: null,
    }))
  );

  const weeks = phases.length ? dateToWeek(START, phases[phases.length - 1].end_date) : 0;
  // Sans nom, le modèle prend celui de sa première phase et sa durée.
  const auto = phases.length ? `${phases[0].label}, ${weeks} ${t(weeks > 1 ? "semaines" : "semaine")}` : "";

  async function save() {
    setSaving(true);
    const r = await safeAction(() =>
      saveRoadmapTemplate(templateId, {
        name: name.trim() || auto,
        objective: template?.objective ?? null,
        duration_weeks: weeks || null,
        notes: notes.trim() || null,
        phases: phases.map((p) => ({ type: p.type, label: p.label.trim() || t("Phase"), notes: p.notes?.trim() || null, ...datesToPhase(START, p) })),
        milestones: objectives
          .filter((o) => o.label.trim())
          .map((o) => ({
            type: o.type, term: o.term, label: o.label.trim(), week_offset: dateToWeek(START, o.target_date),
            target_value: o.target_value, target_unit: o.target_unit, description: o.description,
          })),
      })
    );
    setSaving(false);
    if (r.error) return toast(t(r.error), { error: true });
    toast(t("Modèle enregistré."));
    router.push("/dashboard/coach/programmation?onglet=roadmap");
    router.refresh();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      {phases.length > 0 && (
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={auto} aria-label={t("Nom du modèle")} className="ep-input" />
      )}
      <QuickRoadmapForm
        relative
        startDate={START}
        today={START}
        phases={phases}
        objectives={objectives}
        onChange={(next) => { setPhases(next.phases); setObjectives(next.objectives); }}
      />
      {phases.length > 0 && (
        <>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("Une note pour toi (tes clientes ne la voient pas)")} aria-label={t("Note")} className="ep-input" />
          <button type="button" onClick={save} disabled={saving} className="ep-btn-primary" style={{ width: "100%" }}>
            {saving ? t("Enregistrement…") : t("Enregistrer le modèle")}
          </button>
        </>
      )}
    </div>
  );
}
