"use client";

import { useMemo, useState } from "react";
import { GUIDE_BOUGHT_SOURCE, GUIDE_PENDING_SOURCE } from "@/lib/guide-price";
import { Check, ChevronRight, Mail, Phone, Search, SlidersHorizontal, Trash2, UserRound, Copy } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import DateField from "@/components/ui/DateField";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import LeadPipelineEditor from "@/components/coach/LeadPipelineEditor";
import LeadSaleEditor from "@/components/coach/LeadSaleEditor";
import { completeLeadNextAction, deleteLead, updateLeadNextAction } from "@/app/dashboard/coach/admin/leads/actions";
import { isNextActionDue, isOpenLead } from "@/lib/lead-next-action";
import { stageKind, stageLabel, stageSuggestion, type PipelineStage } from "@/lib/lead-pipeline";
import { todayInParis } from "@/lib/dates";
import type { Lead, LeadStatus } from "@/utils/leads";
import { leadTimeline, type LeadEvent } from "@/lib/lead-timeline";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { firstMessage, followUpMessage, isDueForFollowUp, isNonGuideLead, mailtoLink } from "@/lib/lead-followup";
import { answerFromNote } from "@/lib/guide-answer";
import { trackedAuditUrl } from "@/lib/source-links";
import { safeAction } from "@/lib/safe-action";

// Une ligne par personne : qui, où elle en est. On la touche pour lui écrire,
// changer l'étape, prévoir la suite. Rien d'autre à l'écran.
const nameOf = (l: Lead) => l.email?.split("@")[0] ?? l.phone ?? ((l.coach_note ?? "").split("\n")[0] || "DM");
const short = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso));

type Actions = {
  updateLeadStatus: (leadId: string, status: LeadStatus) => Promise<{ error?: string }>;
  updateLeadNote: (leadId: string, note: string) => Promise<{ error?: string }>;
};

function LeadSheet({ lead, events, from, guide, coachName, pipeline, onChange, onDelete, onClose, updateLeadStatus, updateLeadNote }: Actions & {
  lead: Lead; events: LeadEvent[]; from: string; guide: string | null; coachName?: string | null; pipeline: PipelineStage[];
  onChange: (p: Partial<Lead>) => void; onDelete: () => void; onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [note, setNote] = useState(lead.coach_note ?? "");
  const [action, setAction] = useState(lead.next_action ?? "");
  const [local, setLocal] = useState<LeadEvent[]>([]);
  const labels = Object.fromEntries(pipeline.map((p) => [p.key, p.label]));
  const suggestion = stageSuggestion(pipeline, lead.status);
  const log = (kind: LeadEvent["kind"], detail: string | null) => setLocal((l) => [...l, { lead_id: lead.id, kind, detail, created_at: new Date().toISOString() }]);
  const message = isDueForFollowUp(lead, new Date())
    ? followUpMessage({ coachName, guideTitle: guide, bookingUrl: trackedAuditUrl("mail") })
    : firstMessage({ coachName, guideTitle: guide, note: lead.coach_note });

  async function run(p: Partial<Lead>, call: () => Promise<{ error?: string }>): Promise<boolean> {
    const before = Object.fromEntries(Object.keys(p).map((k) => [k, lead[k as keyof Lead]])) as Partial<Lead>;
    onChange(p);
    const res = await safeAction(call);
    if (res.error) { onChange(before); toast(t(res.error), { error: true }); return false; }
    return true;
  }
  const plan = (text: string, on: string | null) => {
    const clean = text.trim();
    void run({ next_action: clean || null, next_action_on: clean ? on : null }, () => updateLeadNextAction(lead.id, clean, on)).then((ok) => { if (ok) log("action_planned", clean || null); });
  };

  return (
    <Sheet label={nameOf(lead)} onClose={onClose}>
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{nameOf(lead)}</h2>
      <p className="ep-sheet-sub">{from}</p>
      <div className="ep-form" style={{ marginTop: 18, gap: 14 }}>
        {(lead.email || lead.phone) && (
          <div className="ep-contact">
            {lead.email && <a className="ep-btn-primary" href={mailtoLink(lead.email, message)} title={lead.email}><Mail size={19} aria-hidden />{t("Écrire")}</a>}
            {lead.phone && <a className={lead.email ? "ep-btn-secondary" : "ep-btn-primary"} href={`tel:${lead.phone}`}><Phone size={19} aria-hidden />{t("Appeler")}</a>}
          </div>
        )}
        <div className="ep-chips">
          {pipeline.map((p) => (
            <button key={p.key} type="button" className="ep-chip" aria-pressed={p.key === lead.status} onClick={() => p.key !== lead.status && void run({ status: p.key }, () => updateLeadStatus(lead.id, p.key)).then((ok) => { if (ok) log("status", p.key); })}>{t(p.label)}</button>
          ))}
        </div>
        {isOpenLead(lead) && (
          <div className="ep-next">
            <input className="ep-input" maxLength={200} value={action} placeholder={t(suggestion ?? "Prochaine action")} aria-label={t("Prochaine action")} onChange={(e) => setAction(e.target.value)} onBlur={() => action.trim() !== (lead.next_action ?? "") && plan(action, lead.next_action_on ?? todayInParis())} />
            <DateField value={lead.next_action_on ?? ""} min={todayInParis()} label={t("Date de la prochaine action")} placeholder={t("Quand")} onChange={(on) => { const text = action.trim() || t(suggestion ?? "Prochaine action"); setAction(text); plan(text, on); }} />
            {lead.next_action && (
              <button type="button" className="ep-round-btn" aria-label={t("Fait")} title={t("Fait")} onClick={() => { const done = lead.next_action!; setAction(""); void run({ next_action: null, next_action_on: null }, () => completeLeadNextAction(lead.id, done)).then((ok) => { if (ok) log("action_done", done); }); }}><Check size={20} aria-hidden /></button>
            )}
          </div>
        )}
        {stageKind(lead.status) === "won" && (
          <LeadSaleEditor leadId={lead.id} sale={{ deal_amount: lead.deal_amount, installments_total: lead.installments_total, installments_paid: lead.installments_paid }} onLogged={(k, d) => log(k, d)} />
        )}
        <textarea className="ep-input" rows={3} placeholder={t("Note")} aria-label={t("Note")} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== (lead.coach_note ?? "") && void run({ coach_note: note }, () => updateLeadNote(lead.id, note)).then((ok) => { if (ok) log("note", note.trim() || null); })} />
        <ol className="ep-trail">
          {leadTimeline(lead, [...events, ...local], labels).map((it, i) => <li key={`${it.at}-${i}`}><span>{t(it.label)}</span><small>{short(it.at)}</small></li>)}
        </ol>
        <button type="button" className="ep-link-danger" onClick={onDelete}><Trash2 size={18} aria-hidden />{t("Supprimer")}</button>
      </div>
    </Sheet>
  );
}

export default function LeadsPipeline({ leads, eventsByLead, magnetTitleBySlug, originLabelById, coachName, pipeline: initialPipeline, savePipeline, ...actions }: Actions & {
  pipeline: PipelineStage[];
  savePipeline: (stages: PipelineStage[]) => Promise<{ error?: string; pipeline?: PipelineStage[] }>;
  leads: Lead[];
  eventsByLead?: Record<string, LeadEvent[]>;
  coachName?: string | null;
  magnetTitleBySlug: Record<string, string>;
  originLabelById?: Record<string, string>;
}) {
  const t = useT();
  const ask = useConfirm();
  const toast = useToast();
  const [list, setList] = useState(leads);
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("all");
  const [editing, setEditing] = useState(false);
  const [pipeline, setPipeline] = useState(initialPipeline);
  const today = todayInParis();
  // Guide à 10 € : l'email arrive avant le paiement (lib/guide-sale.ts).
  const paidOf = (l: Lead) => (l.source === GUIDE_PENDING_SOURCE ? t("pas encore payé") : l.source === GUIDE_BOUGHT_SOURCE ? t("guide payé") : null);
  const fromOf = (l: Lead) => [originLabelById?.[l.id], magnetTitleBySlug[l.lead_magnet_slug] ?? l.lead_magnet_slug, paidOf(l)].filter(Boolean).join(" · ");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const due = (l: Lead) => (isNextActionDue({ status: l.status, next_action_on: l.next_action_on ?? null }, today) ? l.next_action_on! : null);
    return list
      .filter((l) => (stage === "all" || l.status === stage) && (!q || fuzzyMatchAny([`${l.email ?? ""} ${l.phone ?? ""} ${l.coach_note ?? ""} ${magnetTitleBySlug[l.lead_magnet_slug] ?? ""}`.toLowerCase()], q)))
      .sort((a, b) => { const x = due(a), y = due(b); return x && y ? x.localeCompare(y) : x ? -1 : y ? 1 : 0; });
  }, [list, query, stage, today, magnetTitleBySlug]);
  const used = pipeline.filter((p) => list.some((l) => l.status === p.key));
  const open = list.find((l) => l.id === openId);

  async function remove(l: Lead) {
    if (!(await ask(t("Supprimer ce lead définitivement ?"), { confirmLabel: t("Supprimer") }))) return;
    setOpenId(null);
    setList((x) => x.filter((y) => y.id !== l.id));
    const res = await safeAction(() => deleteLead(l.id));
    if (res.error) { setList((x) => [l, ...x]); toast(t(res.error), { error: true }); }
  }

  const [hold, holdMenu] = useHoldMenu<Lead>((l) => ({
    title: nameOf(l),
    actions: [
      { label: "Ouvrir", icon: UserRound, run: () => setOpenId(l.id) },
      !!l.email && { label: "Copier l'email", icon: Copy, run: () => void navigator.clipboard.writeText(l.email ?? "").then(() => toast(t("Copié"))).catch(() => toast(t("Impossible de copier."), { error: true })) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => void remove(l) },
    ],
  }));

  if (list.length === 0) return <div className="ep-empty"><Pic name="enveloppe" size={120} /><strong>{t("Pas encore de lead")}</strong></div>;
  return (
    <div className="ep-stack">
      {list.length > 8 && (
        <label className="ep-searchbar"><Search size={19} aria-hidden /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Rechercher")} aria-label={t("Chercher un lead")} /></label>
      )}
      <div className="ep-chips">
        {used.length > 1 && list.length > 8 && [{ key: "all", label: "Tous" }, ...used].map((p) => <button key={p.key} type="button" className="ep-chip" aria-pressed={p.key === stage} onClick={() => setStage(p.key)}>{t(p.label)}</button>)}
        <button type="button" className="ep-chip" onClick={() => setEditing(true)} aria-label={t("Modifier les étapes")} title={t("Modifier les étapes")}><SlidersHorizontal size={17} aria-hidden /></button>
      </div>
      <div className="ep-group">
        {shown.map((l) => {
          const isDue = l.status === "nouveau" || isNextActionDue({ status: l.status, next_action_on: l.next_action_on ?? null }, today);
          return (
            <button key={l.id} type="button" className="ep-group-row" {...hold(l)} onClick={() => setOpenId(l.id)}>
              <span className="ep-initial" data-due={isDue || undefined}>{nameOf(l).charAt(0).toUpperCase()}</span>
              <span className="ep-group-text"><strong>{nameOf(l)}</strong><small>{l.next_action ? `${l.next_action}${l.next_action_on ? ` · ${short(l.next_action_on)}` : ""}` : `${t(answerFromNote(l.coach_note)?.note ?? stageLabel(pipeline, l.status))} · ${short(l.created_at)}`}</small></span>
              <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
            </button>
          );
        })}
      </div>
      {holdMenu}
      {open && (
        <LeadSheet key={open.id} {...actions} lead={open} events={eventsByLead?.[open.id] ?? []} from={fromOf(open)} guide={isNonGuideLead(open.lead_magnet_slug) ? null : magnetTitleBySlug[open.lead_magnet_slug] ?? null} coachName={coachName} pipeline={pipeline}
          onChange={(p) => setList((x) => x.map((y) => (y.id === open.id ? { ...y, ...p } : y)))} onDelete={() => void remove(open)} onClose={() => setOpenId(null)} />
      )}
      {editing && <LeadPipelineEditor pipeline={pipeline} onClose={() => setEditing(false)} onSave={async (stages) => { const res = await savePipeline(stages); if (res.pipeline) setPipeline(res.pipeline); return res; }} />}
    </div>
  );
}
