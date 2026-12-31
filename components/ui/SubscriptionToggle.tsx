"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Crown } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import DateField from "@/components/ui/DateField";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import { setClientSubscriptionStatus, getSubscriptionHistory, startCoachingTrial } from "@/app/dashboard/coach/clients/actions";
import { SUBSCRIPTION_PLANS } from "@/lib/subscription-plans";
import { safeAction } from "@/lib/safe-action";

interface HistoryEntry {
  id: string;
  status: string;
  plan: string | null;
  next_billing_date: string | null;
  note: string | null;
  created_at: string;
}

const planLabel = (id: string | null) => (id ? SUBSCRIPTION_PLANS.find((p) => p.id === id)?.label ?? id : null);
const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

/** Coachée ou gratuite : une ligne (à poser dans un .ep-settings), tout le
 *  reste dans la fiche. */
export default function SubscriptionToggle({ clientId, currentStatus, currentPlan, currentNextBillingDate }: {
  clientId: string;
  currentStatus: "free" | "active" | "canceled";
  currentPlan?: string | null;
  currentNextBillingDate?: string | null;
}) {
  const t = useT();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState(currentPlan ?? "");
  const [date, setDate] = useState(currentNextBillingDate ?? "");
  const [note, setNote] = useState("");
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  // La fiche client lit une vingtaine de sources : on garde l'état ici plutôt
  // que de tout relire pour une bascule, et on suit la page si elle se relit.
  const [now, setNow] = useState({ status: currentStatus, plan: currentPlan ?? null, date: currentNextBillingDate ?? null });
  const from = `${currentStatus}|${currentPlan}|${currentNextBillingDate}`;
  const [synced, setSynced] = useState(from);
  if (synced !== from) { setSynced(from); setNow({ status: currentStatus, plan: currentPlan ?? null, date: currentNextBillingDate ?? null }); }
  useEffect(() => { if (open && !history) void getSubscriptionHistory(clientId).then(setHistory); }, [open, history, clientId]);

  const active = now.status === "active";

  async function save(status: "free" | "active", message: string) {
    setBusy(true);
    const res = await safeAction(() => setClientSubscriptionStatus(clientId, status, { plan: plan || null, nextBillingDate: date || null, note: note || null }));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    setNow({ status, plan: plan || null, date: date || null });
    setNote("");
    setHistory(null);
    setOpen(false);
    toast(t(message));
  }
  async function trial(days: number) {
    setBusy(true);
    const res = await safeAction(() => startCoachingTrial(clientId, days));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    setNow((n) => ({ ...n, status: "active" }));
    setHistory(null);
    setOpen(false);
    toast(`${t("Essai lancé pour")} ${days} ${t("jours")}`);
  }

  return (
    <>
      <button type="button" className="ep-group-row" onClick={() => setOpen(true)}>
        <Crown size={21} strokeWidth={1.8} className="ep-group-icon" style={active ? { color: "var(--ep-accent)" } : undefined} aria-hidden />
        <span className="ep-group-text">
          <strong>{active ? t("Coachée") : t("Membre gratuit")}</strong>
          {active && planLabel(now.plan) && <small>{t(planLabel(now.plan)!)}</small>}
        </span>
        {active && now.date && <span className="ep-group-side">{day(now.date)}</span>}
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </button>
      {open && (
        <Sheet
          label={t("Coaching")}
          onClose={() => setOpen(false)}
          footer={
            <button type="button" className="ep-btn-primary" style={{ width: "100%" }} disabled={busy} onClick={() => void save("active", active ? "Enregistré" : "Coaching activé")}>
              {active ? t("Enregistrer") : t("Activer le coaching")}
            </button>
          }
        >
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{active ? t("Coachée") : t("Passer au coaching")}</h2>
          <div className="ep-form" style={{ marginTop: 16 }}>
            <label className="ep-field"><span>{t("Offre")}</span>
              <Select aria-label={t("Offre")} value={plan} onChange={(e) => setPlan(e.target.value)}>
                <option value="">{t("Aucune")}</option>
                {SUBSCRIPTION_PLANS.filter((p) => !p.retired || p.id === plan).map((p) => <option key={p.id} value={p.id}>{t(p.label)}</option>)}
              </Select>
            </label>
            <div className="ep-field"><span>{t("Prochain paiement")}</span><DateField label={t("Prochain paiement")} value={date} onChange={setDate} placeholder={t("Choisir")} /></div>
            <label className="ep-field"><span>{t("Note")}</span><input className="ep-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Payé par virement")} /></label>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 16 }}>
            {active
              ? <button type="button" className="ep-link-danger" disabled={busy} onClick={() => void save("free", "Repassée en gratuit")}>{t("Repasser en gratuit")}</button>
              : [7, 14, 30].map((d) => <button key={d} type="button" className="ep-btn-secondary" style={{ flex: 1 }} disabled={busy} onClick={() => void trial(d)}>{t("Essai")} {d} {t("jours")}</button>)}
          </div>
          {history && history.length > 0 && (
            <ul className="ep-group" data-inset style={{ marginTop: 18 }}>
              {history.map((h) => (
                <li key={h.id} className="ep-group-row">
                  <span className="ep-group-text">
                    <strong>{h.status === "active" ? t("Activé") : h.status === "canceled" ? t("Arrêté") : t("Gratuit")}</strong>
                    {h.note && <small>{h.note}</small>}
                  </span>
                  <span className="ep-group-side">{day(h.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Sheet>
      )}
    </>
  );
}
