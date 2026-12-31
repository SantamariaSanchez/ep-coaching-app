"use client";

import { useState, useTransition } from "react";
import Sheet from "@/components/ui/Sheet";
import DateField from "@/components/ui/DateField";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { safeAction } from "@/lib/safe-action";
import { categoriesFor } from "@/lib/coach-finance-categories";
import { autoCategory } from "@/lib/finance-pro";
import { parseEuros } from "@/lib/finance-format";
import type { FinanceEntry } from "@/lib/coach-finance";
import { createFinanceEntry, updateFinanceEntry } from "@/app/dashboard/coach/compta/actions";

type Kind = "revenu" | "depense";

/** Une ligne de compta : le montant, à quoi il correspond, le jour. La catégorie se devine au libellé. */
export default function EntrySheet({ entry, today, onClose, onSaved, onDelete }: {
  /** Absente : nouvelle ligne. */
  entry: FinanceEntry | null;
  today: string;
  onClose: () => void;
  onSaved: (entry: FinanceEntry) => void;
  onDelete: (entry: FinanceEntry) => void;
}) {
  const t = useT();
  const toast = useToast();
  const [kind, setKind] = useState<Kind>(entry?.kind ?? "depense");
  const [amount, setAmount] = useState(entry ? String(entry.amount).replace(".", ",") : "");
  const [label, setLabel] = useState(entry?.label ?? "");
  const [picked, setPicked] = useState<string | null>(entry?.category ?? null);
  const [date, setDate] = useState(entry?.entry_date ?? today);
  const [busy, start] = useTransition();
  const category = picked ?? autoCategory(label, kind);
  const value = parseEuros(amount);

  function save() {
    const name = label.trim();
    if (value === null || !name) return;
    start(async () => {
      if (entry) {
        const r = await safeAction(() => updateFinanceEntry(entry.id, { kind, category, label: name, amount: value, entryDate: date }));
        if (r.error) { toast(t(r.error), { error: true }); return; }
        onSaved({ ...entry, kind, category, label: name, amount: value, entry_date: date });
      } else {
        const r = await safeAction(() => createFinanceEntry({ kind, category, label: name, amount: value, entryDate: date }));
        if (r.error || !r.id) { toast(t(r.error ?? "Ça n'a pas marché, réessaie."), { error: true }); return; }
        onSaved({ id: r.id, coach_id: "", kind, category, label: name, amount: value, entry_date: date, note: null, created_at: new Date().toISOString(), source: "manual" });
      }
      onClose();
    });
  }

  return (
    <Sheet
      label={entry ? entry.label : t("Nouvelle ligne")}
      onClose={onClose}
      footer={<button type="button" className="ep-btn-primary" disabled={busy || value === null || !label.trim()} onClick={save}>{t("Enregistrer")}</button>}
    >
      <div className="ep-form">
        <div className="ep-seg" style={{ marginRight: 48 }}>
          {(["depense", "revenu"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => { if (k !== kind) { setKind(k); setPicked(null); } }}>{t(k === "revenu" ? "Revenu" : "Dépense")}</button>
          ))}
        </div>
        <label className="ep-amount">
          <input data-big value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="0" aria-label={t("Montant en €")} autoFocus={!entry} />
          <span>€</span>
        </label>
        <input className="ep-input" value={label} maxLength={200} onChange={(e) => setLabel(e.target.value)} placeholder={t("C'est quoi ?")} aria-label={t("C'est quoi ?")} />
        <div className="ep-chips" data-wrap>
          {categoriesFor(kind).map((c) => (
            <button key={c} type="button" className="ep-chip ep-chip-field" aria-pressed={category === c} onClick={() => setPicked(c)}>{t(c)}</button>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <DateField value={date} onChange={setDate} label={t("Date")} />
          {entry && <button type="button" className="ep-link-danger" style={{ alignSelf: "center" }} onClick={() => { onDelete(entry); onClose(); }}>{t("Supprimer")}</button>}
        </div>
      </div>
    </Sheet>
  );
}
