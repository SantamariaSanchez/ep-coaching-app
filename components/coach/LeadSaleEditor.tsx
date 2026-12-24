"use client";

import Select from "@/components/ui/Select";
import { useState } from "react";
import { Euro, Check } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { updateLeadSale } from "@/app/dashboard/coach/admin/leads/actions";
import { amountOf, collectedOf, formatEuros, installmentsOf, SALE_LIMITS, validateSale, type SaleFields } from "@/lib/crm-report";

// Vente d'une cliente gagnée (CRM, 17/12) : montant, paiement en plusieurs
// fois et échéances payées. Un tap sur « + 1 échéance payée » suffit chaque mois.
export default function LeadSaleEditor({ leadId, sale, onLogged }: { leadId: string; sale: SaleFields; onLogged: (kind: "sale" | "payment", detail: string) => void }) {
  const t = useT();
  const [current, setCurrent] = useState<SaleFields>(sale);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(amountOf(sale) ? String(amountOf(sale)) : "");
  const [total, setTotal] = useState(String(installmentsOf(sale).total));
  const [paid, setPaid] = useState(String(installmentsOf(sale).paid));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const has = amountOf(current) > 0;
  const inst = installmentsOf(current);

  async function save(a: number, tot: number, p: number, kind: "sale" | "payment") {
    const invalid = validateSale(a, tot, p);
    if (invalid) return setError(t(invalid));
    setBusy(true);
    const res = await updateLeadSale(leadId, a, tot, p);
    setBusy(false);
    if (res.error) return setError(t(res.error));
    setError(null);
    setCurrent({ deal_amount: a, installments_total: tot, installments_paid: p });
    setOpen(false);
    onLogged(kind, kind === "payment" ? `échéance ${p}/${tot} payée` : `${formatEuros(a)}${tot > 1 ? ` en ${tot} fois` : ""}`);
  }

  if (open) {
    return (
      <div className="mt-2.5 flex flex-wrap items-end gap-1.5">
        <label className="flex flex-col text-[11px] font-semibold text-(--ep-muted)">
          {t("Montant (€)")}
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(",", "."))} className="w-24 bg-(--ep-bg) border border-(--ep-line)/30 rounded-lg px-2 py-1.5 text-xs text-(--ep-strong) outline-none" />
        </label>
        <label className="flex flex-col text-[11px] font-semibold text-(--ep-muted)">
          {t("En combien de fois")}
          <Select value={total} onChange={(e) => { setTotal(e.target.value); if (Number(paid) > Number(e.target.value)) setPaid(e.target.value); }} className="bg-(--ep-bg) border border-(--ep-line)/30 rounded-lg px-2 py-1.5 text-xs text-(--ep-strong)">
            {Array.from({ length: SALE_LIMITS.maxInstallments }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? t("Comptant") : `${n} ${t("fois")}`}</option>)}
          </Select>
        </label>
        <label className="flex flex-col text-[11px] font-semibold text-(--ep-muted)">
          {t("Déjà payées")}
          <Select value={paid} onChange={(e) => setPaid(e.target.value)} className="bg-(--ep-bg) border border-(--ep-line)/30 rounded-lg px-2 py-1.5 text-xs text-(--ep-strong)">
            {Array.from({ length: Number(total) + 1 }, (_, i) => i).map((n) => <option key={n} value={n}>{n}</option>)}
          </Select>
        </label>
        <button type="button" onClick={() => setOpen(false)} className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) px-2 py-2">{t("Annuler")}</button>
        <button type="button" disabled={busy} onClick={() => save(Number(amount), Number(total), Number(paid), "sale")} className="ep-press bg-(--ep-accent) text-(--ep-on-accent) text-[11px] font-semibold uppercase tracking-widest rounded-lg px-3 py-2 disabled:opacity-50">{t("Enregistrer")}</button>
        {error && <p role="alert" className="w-full text-[11px] text-(--ep-orange)">{error}</p>}
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: has ? "var(--ep-ok)" : "var(--ep-orange)" }}>
        <Euro size={12} />
        {has
          ? `${formatEuros(amountOf(current))}${inst.total > 1 ? ` · ${inst.paid}/${inst.total} ${t("échéances payées")}` : inst.paid ? ` · ${t("payé")}` : ` · ${t("à encaisser")}`} · ${t("encaissé")} ${formatEuros(collectedOf(current))}`
          : t("Noter la vente (montant, paiement en plusieurs fois)")}
      </button>
      {has && inst.paid < inst.total && (
        <button type="button" disabled={busy} onClick={() => save(amountOf(current), inst.total, inst.paid + 1, "payment")} className="ep-press inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-(--ep-ok)/12 text-(--ep-ok) border border-(--ep-ok)/35 disabled:opacity-50">
          <Check size={10} /> {inst.total > 1 ? t("+ 1 échéance payée") : t("Payé")}
        </button>
      )}
      {error && <p role="alert" className="w-full text-[11px] text-(--ep-orange)">{error}</p>}
    </div>
  );
}
