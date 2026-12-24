"use client";

import { useState, useTransition } from "react";
import Sheet from "@/components/ui/Sheet";
import DateField from "@/components/ui/DateField";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { safeAction } from "@/lib/safe-action";
import { parseEuros } from "@/lib/finance-format";
import type { BusinessGoal, GoalMetricType } from "@/lib/coach-business-goals";
import { saveBusinessGoal } from "@/app/dashboard/coach/business/goals-actions";

export const METRICS: { key: GoalMetricType; label: string; unit: string }[] = [
  { key: "clients_actifs", label: "Clientes", unit: "clientes" },
  { key: "revenu_mois", label: "Bénéfice du mois", unit: "€" },
  { key: "custom", label: "Autre", unit: "" },
];

/** Un objectif chiffré. Les clientes et le bénéfice avancent tout seuls, « Autre » se note à la main. */
export default function GoalSheet({ goal, onClose, onSaved, onDelete }: {
  goal: BusinessGoal | null;
  onClose: () => void;
  onSaved: (goal: BusinessGoal) => void;
  onDelete: (goal: BusinessGoal) => void;
}) {
  const t = useT();
  const toast = useToast();
  const [metric, setMetric] = useState<GoalMetricType>(goal?.metric_type ?? "clients_actifs");
  const [target, setTarget] = useState(goal ? String(goal.target_value).replace(".", ",") : "");
  const [title, setTitle] = useState(goal?.metric_type === "custom" ? goal.title : "");
  const [current, setCurrent] = useState(goal?.metric_type === "custom" ? String(goal.manual_current_value).replace(".", ",") : "");
  const [date, setDate] = useState(goal?.target_date ?? "");
  const [busy, start] = useTransition();
  const m = METRICS.find((x) => x.key === metric)!;
  const custom = metric === "custom";
  const value = parseEuros(target);
  const ready = !!value && (!custom || !!title.trim());

  function save() {
    if (!ready) return;
    const next = {
      title: custom ? title.trim() : m.label,
      metric_type: metric,
      unit: null,
      target_value: value,
      target_date: date || null,
      current: custom ? parseEuros(current) ?? 0 : 0,
    };
    start(async () => {
      const r = await safeAction(() => saveBusinessGoal({ id: goal?.id, ...next }));
      if (r.error || !r.id) { toast(t(r.error ?? "Ça n'a pas marché, réessaie."), { error: true }); return; }
      onSaved({
        id: r.id, coach_id: goal?.coach_id ?? "", title: next.title, metric_type: metric, unit: null, target_value: value,
        manual_current_value: next.current, target_date: next.target_date, status: goal?.status ?? "active",
        created_at: goal?.created_at ?? new Date().toISOString(), completed_at: goal?.completed_at ?? null,
      });
      onClose();
    });
  }

  return (
    <Sheet label={t("Objectif")} onClose={onClose} footer={<button type="button" className="ep-btn-primary" disabled={busy || !ready} onClick={save}>{t("Enregistrer")}</button>}>
      <div className="ep-form">
        <div className="ep-chips" data-wrap style={{ marginRight: 48 }}>
          {METRICS.map((x) => <button key={x.key} type="button" className="ep-chip ep-chip-field" aria-pressed={metric === x.key} onClick={() => setMetric(x.key)}>{t(x.label)}</button>)}
        </div>
        <label className="ep-amount">
          <input data-big value={target} onChange={(e) => setTarget(e.target.value)} inputMode="decimal" placeholder={metric === "revenu_mois" ? "3000" : "10"} aria-label={t("Ton objectif")} autoFocus={!goal} />
          {m.unit && <span>{t(m.unit)}</span>}
        </label>
        {custom && (
          <>
            <input className="ep-input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder={t("De quoi ? (abonnés YouTube, avis…)")} aria-label={t("De quoi ? (abonnés YouTube, avis…)")} />
            <label className="ep-field">
              <span>{t("Aujourd'hui, t'en es à")}</span>
              <input className="ep-input" value={current} onChange={(e) => setCurrent(e.target.value)} inputMode="decimal" placeholder="0" />
            </label>
          </>
        )}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <DateField value={date} onChange={setDate} label={t("Pour quand")} placeholder={t("Pour quand ?")} />
          {goal && <button type="button" className="ep-link-danger" style={{ alignSelf: "center" }} onClick={() => { onDelete(goal); onClose(); }}>{t("Supprimer")}</button>}
        </div>
      </div>
    </Sheet>
  );
}
