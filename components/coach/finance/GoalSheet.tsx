"use client";

import { useState, useTransition } from "react";
import Sheet from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { safeAction } from "@/lib/safe-action";
import { parseEuros } from "@/lib/finance-format";
import type { FinanceSettings } from "@/lib/coach-finance";
import { saveFinanceSettings } from "@/app/dashboard/coach/compta/actions";

/** L'objectif du mois, le prix de l'offre et la part à garder pour les cotisations. */
export default function GoalSheet({ settings, onClose, onSaved }: { settings: FinanceSettings; onClose: () => void; onSaved: (s: FinanceSettings) => void }) {
  const t = useT();
  const toast = useToast();
  const [goal, setGoal] = useState(settings.monthly_goal?.toString() ?? "");
  const [price, setPrice] = useState(settings.offer_price?.toString() ?? "");
  const [rate, setRate] = useState(settings.contribution_rate?.toString() ?? "");
  const [busy, start] = useTransition();

  function save() {
    const next = { monthlyGoal: parseEuros(goal), contributionRate: parseEuros(rate), offerPrice: parseEuros(price) };
    start(async () => {
      const r = await safeAction(() => saveFinanceSettings(next));
      if (r.error) { toast(t(r.error), { error: true }); return; }
      onSaved({ monthly_goal: next.monthlyGoal, contribution_rate: next.contributionRate, offer_price: next.offerPrice });
      onClose();
    });
  }

  const rows = [
    { label: "Objectif du mois", unit: "€", value: goal, set: setGoal, example: "3000" },
    { label: "Prix de ton offre", unit: "€", value: price, set: setPrice, example: "150" },
    { label: "Cotisations et impôts", unit: "%", value: rate, set: setRate, example: "25" },
  ];

  return (
    <Sheet label={t("Objectif du mois")} onClose={onClose} footer={<button type="button" className="ep-btn-primary" disabled={busy} onClick={save}>{t("Enregistrer")}</button>}>
      <h2 className="ep-sheet-title">{t("Objectif du mois")}</h2>
      <div className="ep-group ep-fin-settings">
        {rows.map((r) => (
          <label key={r.label} className="ep-group-row">
            <span className="ep-group-text"><strong>{t(r.label)}</strong></span>
            <input value={r.value} onChange={(e) => r.set(e.target.value)} inputMode="decimal" placeholder={r.example} aria-label={t(r.label)} />
            <span className="ep-group-side">{r.unit}</span>
          </label>
        ))}
      </div>
      <p className="ep-form-hint">{t("Ton taux est sur ton dernier avis de cotisations.")}</p>
    </Sheet>
  );
}
