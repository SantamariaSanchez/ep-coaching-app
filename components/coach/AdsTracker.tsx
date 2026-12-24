"use client";

import { useState } from "react";
import { Plus, Trash2, Pencil } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import Figures from "@/components/ui/Figures";
import Pic from "@/components/ui/Pic";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import { createAdCampaign, updateAdCampaign, deleteAdCampaign } from "@/app/dashboard/coach/business/ads/actions";
import { AD_PLATFORMS, AD_STATUSES, PLATFORM_LABELS, STATUS_LABELS, aggregateCampaignTotals, campaignDecision, computeCampaignMetrics, type AdCampaign, type AdDecision } from "@/lib/ad-campaigns-shared";
import { todayInParis } from "@/lib/dates";
import { safeAction } from "@/lib/safe-action";

// La pub en une phrase : combien ça coûte, combien de leads, quoi couper.
// Les chiffres sont recopiés des régies ; les règles de décision vivent dans
// lib/ad-campaigns-shared.ts.
type Patch = Parameters<typeof updateAdCampaign>[1];
type NumKey = "spendTotal" | "leads" | "clicks" | "impressions" | "revenueGenerated" | "budgetDaily";
const FIELDS: { key: NumKey; col: keyof AdCampaign; label: string; unit?: string }[] = [
  { key: "spendTotal", col: "spend_total", label: "Dépensé", unit: "€" },
  { key: "leads", col: "leads", label: "Leads" },
  { key: "revenueGenerated", col: "revenue_generated", label: "Encaissé", unit: "€" },
  { key: "clicks", col: "clicks", label: "Clics" },
  { key: "impressions", col: "impressions", label: "Vues" },
  { key: "budgetDaily", col: "budget_daily", label: "Budget par jour", unit: "€" },
];
const DECISION: Record<AdDecision["kind"], { label: string; tone?: "good" | "bad" }> = {
  scaler: { label: "Augmenter", tone: "good" },
  garder: { label: "Garder" },
  couper: { label: "Couper", tone: "bad" },
  attendre: { label: "Trop tôt" },
};
const eur = (n: number, d = 0) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: d })} €`;

function CampaignSheet({ campaign: c, onPatch, onDelete, onClose }: { campaign: AdCampaign; onPatch: (p: Patch, local: Partial<AdCampaign>) => void; onDelete: () => void; onClose: () => void }) {
  const t = useT();
  const m = computeCampaignMetrics(c);
  const [vals, setVals] = useState(() => Object.fromEntries(FIELDS.map((f) => [f.key, c[f.col] ? String(c[f.col]) : ""])) as Record<NumKey, string>);
  const [notes, setNotes] = useState(c.notes ?? "");

  function commit(f: (typeof FIELDS)[number]) {
    const raw = vals[f.key].trim().replace(",", ".");
    const n = raw ? Number(raw) : 0;
    if (!Number.isFinite(n) || n < 0 || n === (Number(c[f.col]) || 0)) return;
    onPatch({ [f.key]: n } as Patch, { [f.col]: n } as Partial<AdCampaign>);
  }

  return (
    <Sheet label={c.name} onClose={onClose}>
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{c.name}</h2>
      <p className="ep-sheet-sub">{PLATFORM_LABELS[c.platform] ?? c.platform}</p>
      <div className="ep-form" style={{ marginTop: 20, gap: 18 }}>
        <div className="ep-seg">
          {AD_STATUSES.map((s) => <button key={s} type="button" aria-pressed={c.status === s} onClick={() => onPatch({ status: s }, { status: s })}>{t(STATUS_LABELS[s])}</button>)}
        </div>
        <Figures items={[
          { value: m.costPerLead !== null ? eur(m.costPerLead, 2) : "-", label: t("par lead") },
          { value: m.cpc !== null ? eur(m.cpc, 2) : "-", label: t("par clic") },
          { value: m.ctr !== null ? `${m.ctr.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %` : "-", label: t("cliquent") },
          { value: m.roas !== null ? `×${m.roas.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}` : "-", label: t("rapporté") },
        ]} />
        <div className="ep-numlist">
          {FIELDS.map((f) => (
            <label key={f.key}>
              <span>{t(f.label)}</span>
              <input inputMode="decimal" placeholder="0" value={vals[f.key]} onChange={(e) => setVals((v) => ({ ...v, [f.key]: e.target.value }))} onBlur={() => commit(f)} onFocus={(e) => e.target.select()} />
              <i>{f.unit ?? ""}</i>
            </label>
          ))}
        </div>
        <textarea className="ep-input" rows={2} placeholder={t("Note")} aria-label={t("Note")} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (c.notes ?? "") && onPatch({ notes }, { notes })} />
        <button type="button" className="ep-link-danger" onClick={onDelete}><Trash2 size={18} aria-hidden />{t("Supprimer")}</button>
      </div>
    </Sheet>
  );
}

export default function AdsTracker({ initialCampaigns }: { initialCampaigns: AdCampaign[] }) {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const [list, setList] = useState(initialCampaigns);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState<string>("meta");
  const [busy, setBusy] = useState(false);

  const total = aggregateCampaignTotals(list);
  const open = list.find((c) => c.id === openId);
  const order = { active: 0, pausee: 1, terminee: 2 };
  const shown = [...list].sort((a, b) => order[a.status] - order[b.status]);

  async function patch(c: AdCampaign, p: Patch, local: Partial<AdCampaign>) {
    setList((l) => l.map((x) => (x.id === c.id ? { ...x, ...local } : x)));
    const res = await safeAction(() => updateAdCampaign(c.id, p));
    if (res.error) { setList((l) => l.map((x) => (x.id === c.id ? c : x))); toast(t(res.error), { error: true }); }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const res = await safeAction(() => createAdCampaign({ name, platform, objective: "leads", startDate: todayInParis() }));
    setBusy(false);
    if (res.error || !res.id) { toast(t(res.error ?? "Enregistrement impossible, réessaie."), { error: true }); return; }
    const now = new Date().toISOString();
    setList((l) => [{ id: res.id!, coach_id: "", name: name.trim(), platform, objective: "leads", status: "active", budget_daily: null, budget_total: null, spend_total: 0, impressions: 0, clicks: 0, leads: 0, revenue_generated: null, start_date: todayInParis(), end_date: null, notes: null, stopped_reason: null, created_at: now, updated_at: now }, ...l]);
    setName(""); setAdding(false); setOpenId(res.id);
  }

  async function remove(c: AdCampaign) {
    if (!(await confirm(t("Supprimer cette campagne ?"), { confirmLabel: t("Supprimer") }))) return;
    setOpenId(null);
    setList((l) => l.filter((x) => x.id !== c.id));
    const res = await safeAction(() => deleteAdCampaign(c.id));
    if (res.error) { setList((l) => [c, ...l]); toast(t(res.error), { error: true }); }
  }

  const [hold, holdMenu] = useHoldMenu<AdCampaign>((c) => ({
    title: c.name,
    actions: [
      { label: "Modifier", icon: Pencil, run: () => setOpenId(c.id) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => void remove(c) },
    ],
  }));

  return (
    <div className="ep-stack">
      {list.length === 0 ? (
        <div className="ep-empty">
          <Pic name="megaphone" size={120} />
          <button type="button" className="ep-btn-primary" onClick={() => setAdding(true)}>{t("Ajouter une campagne")}</button>
        </div>
      ) : (
        <>
          <Figures items={[
            { value: eur(total.spend), label: t("dépensé") },
            { value: total.leads.toLocaleString("fr-FR"), label: t(total.leads > 1 ? "leads" : "lead") },
            { value: total.avgCostPerLead !== null ? eur(total.avgCostPerLead, 2) : "-", label: t("par lead") },
          ]} />
          <div className="ep-group">
            {shown.map((c) => {
              const d = campaignDecision(c, total.avgCostPerLead);
              const cpl = computeCampaignMetrics(c).costPerLead;
              const side = d ? DECISION[d.kind] : { label: STATUS_LABELS[c.status], tone: undefined };
              return (
                <button key={c.id} type="button" className="ep-group-row" {...hold(c)} onClick={() => setOpenId(c.id)}>
                  <span className="ep-initial">{(PLATFORM_LABELS[c.platform] ?? c.platform).charAt(0)}</span>
                  <span className="ep-group-text"><strong>{c.name}</strong><small>{eur(c.spend_total)}{cpl !== null && ` · ${eur(cpl, 2)} ${t("par lead")}`}</small></span>
                  <span className="ep-group-side" data-tone={side.tone} title={d ? t(d.reason) : undefined}>{t(side.label)}</span>
                </button>
              );
            })}
            <button type="button" className="ep-group-row" onClick={() => setAdding(true)}>
              <span className="ep-initial"><Plus size={20} aria-hidden /></span>
              <span className="ep-group-text"><strong>{t("Ajouter une campagne")}</strong></span>
            </button>
          </div>
        </>
      )}
      {holdMenu}
      {open && <CampaignSheet key={open.id} campaign={open} onClose={() => setOpenId(null)} onPatch={(p, l) => void patch(open, p, l)} onDelete={() => void remove(open)} />}
      {adding && (
        <Sheet label={t("Ajouter une campagne")} onClose={() => setAdding(false)} footer={<button type="submit" form="campagne" disabled={busy || !name.trim()} className="ep-btn-primary w-full">{t("Ajouter")}</button>}>
          <form id="campagne" onSubmit={(e) => void add(e)} className="ep-form" style={{ gap: 12, paddingTop: 40 }}>
            <input className="ep-input" autoFocus maxLength={200} placeholder={t("Nom")} aria-label={t("Nom")} value={name} onChange={(e) => setName(e.target.value)} />
            <Select aria-label={t("Plateforme")} className="ep-input" value={platform} onChange={(e) => setPlatform(e.target.value)}>
              {AD_PLATFORMS.map((p) => <option key={p} value={p}>{PLATFORM_LABELS[p]}</option>)}
            </Select>
          </form>
        </Sheet>
      )}
    </div>
  );
}
