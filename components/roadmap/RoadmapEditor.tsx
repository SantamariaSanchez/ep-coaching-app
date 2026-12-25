"use client";

import { useMemo, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import QuickRoadmapForm, { type ObjectiveRow, type PhaseRow } from "@/components/roadmap/QuickRoadmapForm";
import { validateRoadmapInput } from "@/lib/roadmap-validation";
import { todayInParis } from "@/lib/dates";

export interface RoadmapDraft { startDate: string; endDate: string; phases: PhaseRow[]; objectives: ObjectiveRow[] }

/** Le même formulaire pour la personne et pour son coach. Rien ne part avant « Enregistrer ». */
export default function RoadmapEditor({ clientId, initial, busy, onSaved, onCancel }: {
  clientId: string;
  initial: RoadmapDraft;
  /** Enregistrée, la page se relit. */
  busy: boolean;
  onSaved: () => void;
  /** Absent tant qu'il n'y a pas de road map : il n'y a rien derrière. Reçoit ce qui n'est pas enregistré. */
  onCancel?: (unsaved: RoadmapDraft | null) => void;
}) {
  const t = useT();
  const toast = useToast();
  const [draft, setDraft] = useState(initial);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  // Les mêmes règles que la route : une phase qui en cache une autre se voit avant d'enregistrer.
  const input = useMemo(() => ({
    start_date: draft.startDate, end_date: draft.endDate,
    phases: draft.phases.map(({ localId: _l, ...p }) => p),
    objectives: draft.objectives.map(({ localId: _l, ...o }) => o),
  }), [draft]);
  const issues = useMemo(() => validateRoadmapInput(input), [input]);
  const shown = tried ? [...issues.errors, ...issues.warnings] : issues.warnings;
  const empty = draft.phases.length === 0 && draft.objectives.length === 0;

  async function save() {
    setTried(true);
    if (issues.errors.length) return;
    setSaving(true);
    const res = await fetch(`/api/roadmap/${clientId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setSaving(false);
    if (res?.ok && data?.ok) return onSaved();
    toast(t(data?.error ?? "Connexion perdue, réessaie."), { error: true });
  }

  return (
    <div className="ep-stack">
      <QuickRoadmapForm
        startDate={draft.startDate}
        phases={draft.phases}
        objectives={draft.objectives}
        today={todayInParis()}
        onChange={(next) => { setDraft(next); setTouched(true); }}
      />
      {!empty && shown.length > 0 && (
        <ul className="ep-lifts ep-tile" role={tried && issues.errors.length ? "alert" : undefined}>
          {shown.map((m) => <li key={m}>{t(m)}</li>)}
        </ul>
      )}
      {(!empty || onCancel) && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <button type="button" onClick={save} disabled={saving || busy || !touched} className="ep-btn-primary w-full">{t(saving || busy ? "Enregistrement…" : "Enregistrer")}</button>
          {onCancel && <button type="button" onClick={() => onCancel(touched ? draft : null)} disabled={saving || busy} className="ep-btn-secondary w-full">{t("Annuler")}</button>}
        </div>
      )}
    </div>
  );
}
