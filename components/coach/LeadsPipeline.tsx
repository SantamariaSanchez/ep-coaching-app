"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { useMemo, useState } from "react";
import { Mail, Phone, Bot, Search, X, StickyNote, Trash2, CalendarClock, Check, History } from "lucide-react";
import { completeLeadNextAction, deleteLead, updateLeadNextAction } from "@/app/dashboard/coach/admin/leads/actions";
import { isNextActionDue, isOpenLead } from "@/lib/lead-next-action";
import { stageKind, stageLabel, stageSuggestion, type PipelineStage } from "@/lib/lead-pipeline";
import LeadPipelineEditor from "@/components/coach/LeadPipelineEditor";
import LeadSaleEditor from "@/components/coach/LeadSaleEditor";
import { todayInParis } from "@/lib/dates";
import type { Lead, LeadStatus } from "@/utils/leads";
import { leadTimeline, type LeadEvent, type TimelineItem } from "@/lib/lead-timeline";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { firstMessage, followUpMessage, isDueForFirstMessage, isDueForFollowUp, isNonGuideLead, mailtoLink } from "@/lib/lead-followup";
import { trackedAuditUrl } from "@/lib/source-links";

// Pipeline de suivi manuel des leads (20260909b/c) : avant, cet écran
// n'était qu'un journal en lecture seule (email/tel/date), aucune façon de
// savoir qui a déjà été contacté ni de laisser une trace du suivi. Demande
// directe 2026-09-09 : "lead" cité en exemple d'onglet qui ne sert à rien
// d'utile mais que de l'info, doit devenir un vrai outil.

// Couleurs : fixes pour l'entrée et la fin du suivi, tournantes pour les
// étapes choisies par le coach (lib/lead-pipeline.ts).
const OPEN_COLORS = ["var(--ep-yellow)", "var(--ep-info)", "var(--ep-accent)", "#c084fc", "#2dd4bf"];

function stageColor(pipeline: PipelineStage[], key: string): string {
  const kind = stageKind(key);
  if (kind === "entry") return "var(--ep-ink)";
  if (kind === "won") return "var(--ep-ok)";
  if (kind === "lost") return "rgba(var(--ep-ink-rgb),0.4)";
  const i = pipeline.filter((s) => stageKind(s.key) === "open").findIndex((s) => s.key === key);
  return OPEN_COLORS[(i < 0 ? 0 : i) % OPEN_COLORS.length];
}

const EMPTY_EVENTS: LeadEvent[] = [];

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDay(ymd: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(`${ymd}T12:00:00Z`));
}

function LeadRow({
  lead,
  events,
  magnetTitle,
  originLabel,
  updateLeadStatus,
  updateLeadNote,
  coachName,
  pipeline,
}: {
  pipeline: PipelineStage[];
  lead: Lead;
  events: LeadEvent[];
  coachName?: string | null;
  magnetTitle: string;
  originLabel: string | null;
  updateLeadStatus: (leadId: string, status: LeadStatus) => Promise<{ error?: string }>;
  updateLeadNote: (leadId: string, note: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const ask = useConfirm();
  const toast = useToast();
  const [status, setStatus] = useState<LeadStatus>(lead.status);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState(lead.coach_note ?? "");
  const [savingNote, setSavingNote] = useState(false);
  const [gone, setGone] = useState(false);
  const [nextAction, setNextAction] = useState(lead.next_action ?? "");
  const [nextOn, setNextOn] = useState(lead.next_action_on ?? "");
  const [actionOpen, setActionOpen] = useState(false);
  const [saved, setSaved] = useState({ action: lead.next_action ?? "", on: lead.next_action_on ?? "" });
  const [actionError, setActionError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  // Événements ajoutés pendant la session, affichés sans recharger la page.
  const [localEvents, setLocalEvents] = useState<LeadEvent[]>([]);
  const today = todayInParis();
  const suggestion = stageSuggestion(pipeline, status);
  const labels = useMemo(() => Object.fromEntries(pipeline.map((p) => [p.key, p.label])), [pipeline]);

  async function handleSaveAction() {
    setActionError(null);
    const res = await updateLeadNextAction(lead.id, nextAction, nextOn || null);
    if (res.error) {
      setActionError(t(res.error));
      return;
    }
    setSaved({ action: nextAction.trim(), on: nextAction.trim() ? nextOn : "" });
    setActionOpen(false);
    logLocal("action_planned", nextAction.trim() ? (nextOn ? `${nextAction.trim()} (${nextOn})` : nextAction.trim()) : null);
  }

  function logLocal(kind: LeadEvent["kind"], detail: string | null) {
    setLocalEvents((prev) => [...prev, { lead_id: lead.id, kind, detail, created_at: new Date().toISOString() }]);
  }

  async function handleDone() {
    const done = saved.action;
    const prevSaved = saved;
    setSaved({ action: "", on: "" }); // optimiste
    setNextAction("");
    setNextOn("");
    const res = await completeLeadNextAction(lead.id, done);
    if (res.error) {
      setSaved(prevSaved);
      setNextAction(prevSaved.action);
      setNextOn(prevSaved.on);
      setActionError(t(res.error));
      return;
    }
    setActionError(null);
    logLocal("action_done", done);
  }

  async function handleDelete() {
    if (!(await ask(t("Supprimer ce lead définitivement ?"), { confirmLabel: t("Supprimer") }))) return;
    setGone(true);
    const res = await deleteLead(lead.id);
    if (res.error) {
      setGone(false);
      toast(t(res.error), { error: true });
    }
  }

  async function handleStatusChange(next: LeadStatus) {
    const prev = status;
    setStatus(next); // optimiste : ne bloque jamais le select le temps de l'aller-retour serveur
    const res = await updateLeadStatus(lead.id, next);
    if (res.error) {
      setStatus(prev);
      toast(t(res.error), { error: true }); // sinon le menu revient en arrière sans explication
    } else logLocal("status", next);
  }

  async function handleSaveNote() {
    setSavingNote(true);
    const res = await updateLeadNote(lead.id, note);
    setSavingNote(false);
    if (!res.error) {
      setNoteOpen(false);
      logLocal("note", note.trim() || null);
    }
  }

  if (gone) return null;
  return (
    <div className="rounded-xl bg-(--ep-s1) border border-(--ep-line)/20 px-4 py-3.5">
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-(--ep-strong) truncate">{magnetTitle}</p>
            {originLabel && (
              <span
                title={lead.origin_referrer ? `Arrivé depuis ${lead.origin_referrer}` : undefined}
                className="inline-flex items-center text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-(--ep-accent)/10 text-(--ep-ink)/70 border border-(--ep-line)/35 max-w-[220px] truncate"
              >
                {originLabel}
              </span>
            )}
            {lead.newsletter_consent_at && (
              <span
                title={`${t("Newsletter acceptée le")} ${formatDate(lead.newsletter_consent_at)}`}
                className="inline-flex items-center text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-(--ep-ok)/12 text-(--ep-ok) border border-(--ep-ok)/35 flex-shrink-0"
              >
                {t("Newsletter")}
              </span>
            )}
            {lead.qualification_sent_at && (
              <span
                title={`Email de qualification envoyé le ${formatDate(lead.qualification_sent_at)}`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/35 flex-shrink-0"
              >
                <Bot size={9} />{" "}{t("Setter IA")}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
            {lead.email && (
              <span className="flex items-center gap-1 text-[11px] text-(--ep-muted)">
                <Mail size={10} /> {lead.email}
              </span>
            )}
            {lead.email && status === lead.status && isDueForFollowUp(lead, new Date()) && (
              <a
                href={mailtoLink(lead.email, followUpMessage({ coachName, guideTitle: isNonGuideLead(lead.lead_magnet_slug) ? null : magnetTitle, bookingUrl: trackedAuditUrl("mail") }))}
                className="inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-semibold px-3.5 rounded-full bg-(--ep-accent) text-(--ep-on-accent)"
              >
                <Mail size={14} />{" "}{t("Relancer")}
              </a>
            )}
            {lead.email && status === lead.status && isDueForFirstMessage(lead, new Date()) && (
              <a
                href={mailtoLink(lead.email, firstMessage({ coachName, guideTitle: isNonGuideLead(lead.lead_magnet_slug) ? null : magnetTitle }))}
                className="inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-semibold px-3.5 rounded-full bg-(--ep-accent) text-(--ep-on-accent)"
              >
                <Mail size={14} />{" "}{t("Lui écrire")}
              </a>
            )}
            {lead.phone && (
              <span className="flex items-center gap-1 text-[11px] text-(--ep-muted)">
                <Phone size={10} /> {lead.phone}
              </span>
            )}
            {/* Prospect noté depuis la Réponse DM du Studio (26/11) : pas
                d'email, le pseudo et le contexte sont dans la note. */}
            {lead.source === "instagram_dm" && (
              <span className="flex items-center gap-1 text-[11px] text-(--ep-ink)/60">
                <span className="text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-pink-500/15 text-pink-400 border border-pink-500/35">{t("DM Instagram")}</span>
                {(lead.coach_note ?? "").split("\n")[0]}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDelete}
          aria-label={t("Supprimer ce lead")}
          className="flex-shrink-0 flex items-center justify-center w-9 h-9 rounded-lg text-(--ep-muted) hover:text-red-400"
        >
          <Trash2 size={14} />
        </button>
        <Select
          value={status}
          onChange={(e) => handleStatusChange(e.target.value as LeadStatus)}
          aria-label={`Statut de ${lead.email ?? lead.phone ?? (lead.coach_note ?? "").split("\n")[0] ?? "ce lead"}`}
          className="flex-shrink-0"
          style={{
            background: "var(--ep-s2)",
            border: "1px solid rgba(var(--ep-line-rgb),0.3)",
            borderRadius: 8,
            fontSize: 11,
            fontWeight: 600,
            padding: "6px 8px",
            color: stageColor(pipeline, status),
            outline: "none",
          }}
        >
          {/* Étape supprimée entre-temps : on l'affiche pour ne pas la masquer. */}
          {!pipeline.some((p) => p.key === status) && <option value={status}>{stageLabel(pipeline, status)}</option>}
          {pipeline.map((p) => (
            <option key={p.key} value={p.key} style={{ color: "var(--ep-ink)", background: "var(--ep-s2)" }}>
              {p.label}
            </option>
          ))}
        </Select>

        <span className="text-[11px] text-(--ep-muted) flex-shrink-0 hidden sm:block">
          {formatDate(lead.created_at)}
        </span>
      </div>

      {isOpenLead({ status }) && (actionOpen ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <input
            value={nextAction}
            onChange={(e) => setNextAction(e.target.value)}
            placeholder={suggestion ? t(suggestion) : t("Prochaine action")}
            aria-label={t("Prochaine action")}
            maxLength={200}
            className="flex-1 min-w-[160px] bg-(--ep-bg) border border-(--ep-line)/30 rounded-lg px-2.5 py-2 text-xs text-(--ep-strong) outline-none focus:border-(--ep-accent)/60"
          />
          <input
            type="date"
            value={nextOn}
            min={today}
            onChange={(e) => setNextOn(e.target.value)}
            aria-label={t("Date de la prochaine action")}
            className="bg-(--ep-bg) border border-(--ep-line)/30 rounded-lg px-2 py-1.5 text-xs text-(--ep-strong) outline-none"
          />
          <button type="button" onClick={() => { setNextAction(saved.action); setNextOn(saved.on); setActionOpen(false); }} className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) px-2">
            {t("Annuler")}
          </button>
          <button type="button" onClick={handleSaveAction} className="ep-press bg-(--ep-accent) text-(--ep-on-accent) text-[11px] font-semibold uppercase tracking-widest rounded-lg px-3 py-1.5">
            {t("Enregistrer")}
          </button>
          {actionError && <p role="alert" className="w-full text-[11px] text-(--ep-orange)">{actionError}</p>}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            if (!nextAction && suggestion) setNextAction(t(suggestion));
            if (!nextOn) setNextOn(today);
            setActionOpen(true);
          }}
          className="flex items-center gap-1.5 mt-2 text-[11px] font-semibold transition-colors"
          style={{ color: saved.action && isNextActionDue({ status, next_action_on: saved.on || null }, today) ? "var(--ep-orange)" : saved.action ? "rgba(var(--ep-ink-rgb),0.7)" : "var(--ep-muted)" }}
        >
          <CalendarClock size={12} />
          {saved.action
            ? <span className="truncate">{saved.action}{saved.on ? ` · ${saved.on === today ? t("aujourd'hui") : saved.on < today ? `${t("en retard")} (${formatDay(saved.on)})` : formatDay(saved.on)}` : ""}</span>
            : <span>{t("Planifier la prochaine action")}{suggestion ? ` : ${t(suggestion)}` : ""}</span>}
        </button>
      ))}
      {isOpenLead({ status }) && !actionOpen && saved.action && (
        <button
          type="button"
          onClick={handleDone}
          className="ep-press inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-(--ep-ok)/12 text-(--ep-ok) border border-(--ep-ok)/35"
        >
          <Check size={10} />{" "}{t("Fait")}
        </button>
      )}
      {!actionOpen && actionError && <p role="alert" className="mt-1 text-[11px] text-(--ep-orange)">{actionError}</p>}

      {stageKind(status) === "won" && (
        <LeadSaleEditor
          leadId={lead.id}
          sale={{ deal_amount: lead.deal_amount, installments_total: lead.installments_total, installments_paid: lead.installments_paid }}
          onLogged={(kind, detail) => logLocal(kind, detail)}
        />
      )}

      {noteOpen ? (
        <div className="mt-2.5 space-y-1.5">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("Note de suivi (ex. appelé le 12/09, pas de réponse, relancer semaine prochaine)")}
            rows={2}
            aria-label={t("Note de suivi")}
            className="w-full bg-(--ep-bg) border border-(--ep-line)/30 rounded-lg px-2.5 py-2 text-xs text-(--ep-strong) placeholder-(--ep-ink)/20 outline-none focus:border-(--ep-accent)/60 resize-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setNote(lead.coach_note ?? "");
                setNoteOpen(false);
              }}
              className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-strong) px-2"
            >
              {t("Annuler")}
            </button>
            <button
              type="button"
              onClick={handleSaveNote}
              disabled={savingNote}
              className="bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) text-[11px] font-semibold uppercase tracking-widest rounded-lg px-3 py-1.5"
            >
              {savingNote ? t("Enregistrement…") : t("Enregistrer")}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setNoteOpen(true)}
          className="flex items-center gap-1.5 mt-2 text-[11px] text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors"
        >
          <StickyNote size={11} />
          {lead.coach_note ? <span className="text-(--ep-muted) italic truncate">{lead.coach_note}</span> : t("Ajouter une note")}
        </button>
      )}

      <button
        type="button"
        onClick={() => setHistoryOpen((o) => !o)}
        aria-expanded={historyOpen}
        className="flex items-center gap-1.5 mt-2 text-[11px] text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors"
      >
        <History size={11} />
        {historyOpen ? t("Masquer l'historique") : t("Historique")}
      </button>
      {historyOpen && <LeadHistory items={leadTimeline(lead, [...events, ...localEvents], labels)} />}
    </div>
  );
}

function LeadHistory({ items }: { items: TimelineItem[] }) {
  const t = useT();
  return (
    <ol className="mt-2 ml-1.5 border-l border-(--ep-line)/30 pl-3 space-y-1.5">
      {items.map((it, i) => (
        <li key={`${it.at}-${i}`} className="relative text-[11px] leading-snug">
          <span aria-hidden className="absolute -left-[16px] top-[5px] w-[7px] h-[7px] rounded-full bg-(--ep-s1) border border-(--ep-line)/60" />
          <span className="text-(--ep-ink)/75">{t(it.label)}</span>
          <span className="block text-[11px] text-(--ep-muted)">{formatDate(it.at)}</span>
        </li>
      ))}
    </ol>
  );
}

export default function LeadsPipeline({
  leads,
  eventsByLead,
  magnetTitleBySlug,
  originLabelById,
  updateLeadStatus,
  updateLeadNote,
  coachName,
  pipeline: initialPipeline,
  savePipeline,
}: {
  /** Étapes configurées (lib/lead-pipeline.ts). */
  pipeline: PipelineStage[];
  savePipeline: (stages: PipelineStage[]) => Promise<{ error?: string; pipeline?: PipelineStage[] }>;
  leads: Lead[];
  /** Historique enregistré par lead (lead_events) ; vide avant la migration. */
  eventsByLead?: Record<string, LeadEvent[]>;
  coachName?: string | null;
  magnetTitleBySlug: Record<string, string>;
  /** Origine lisible par lead (plateforme, et titre du contenu si lien suivi). */
  originLabelById?: Record<string, string>;
  updateLeadStatus: (leadId: string, status: LeadStatus) => Promise<{ error?: string }>;
  updateLeadNote: (leadId: string, note: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "all">("all");
  const [pipeline, setPipeline] = useState<PipelineStage[]>(initialPipeline);

  const countByStatus = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of leads) counts[l.status] = (counts[l.status] ?? 0) + 1;
    return counts;
  }, [leads]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = leads.filter((l) => {
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = `${l.email ?? ""} ${l.phone ?? ""} ${l.coach_note ?? ""} ${magnetTitleBySlug[l.lead_magnet_slug] ?? ""} ${originLabelById?.[l.id] ?? ""}`.toLowerCase();
      return fuzzyMatchAny([haystack], q);
    });
    // Actions du jour ou en retard en haut (la plus ancienne d'abord), le
    // reste garde l'ordre d'arrivée. Ce que dit le rappel du matin se voit
    // ici sans chercher.
    const day = todayInParis();
    const due = (l: Lead) => (isNextActionDue({ status: l.status, next_action_on: l.next_action_on ?? null }, day) ? l.next_action_on ?? "" : null);
    return filtered
      .map((l, i) => ({ l, i, d: due(l) }))
      .sort((a, b) => (a.d !== null && b.d !== null ? a.d.localeCompare(b.d) || a.i - b.i : a.d !== null ? -1 : b.d !== null ? 1 : a.i - b.i))
      .map((x) => x.l);
  }, [leads, query, statusFilter, magnetTitleBySlug, originLabelById]);

  return (
    <div>
      <div className="flex gap-1.5 flex-wrap mb-3">
        <button
          onClick={() => setStatusFilter("all")}
          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold uppercase tracking-widest border transition-colors"
          style={{
            background: statusFilter === "all" ? "rgba(var(--ep-accent-rgb),0.14)" : "transparent",
            borderColor: statusFilter === "all" ? "rgba(var(--ep-accent-rgb),0.35)" : "rgba(var(--ep-line-rgb),0.25)",
            color: statusFilter === "all" ? "var(--ep-accent)" : "var(--ep-muted)",
          }}
        >
          {t("Tous")}{" "}{leads.length > 0 && <span className="opacity-65">{leads.length}</span>}
        </button>
        {pipeline.map(({ key: s, label }) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold uppercase tracking-widest border transition-colors"
            style={{
              background: statusFilter === s ? "rgba(var(--ep-accent-rgb),0.14)" : "transparent",
              borderColor: statusFilter === s ? "rgba(var(--ep-accent-rgb),0.35)" : "rgba(var(--ep-line-rgb),0.25)",
              color: statusFilter === s ? "var(--ep-accent)" : "var(--ep-muted)",
            }}
          >
            {label} {countByStatus[s] > 0 && <span className="opacity-65">{countByStatus[s]}</span>}
          </button>
        ))}
      </div>

      <LeadPipelineEditor pipeline={pipeline} onSave={async (stages) => {
        const res = await savePipeline(stages);
        if (res.pipeline) setPipeline(res.pipeline);
        return res;
      }} />

      <div className="relative mb-4" style={{ maxWidth: 340 }}>
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-muted)" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Chercher un email, un numéro, un lead magnet")}
          aria-label={t("Chercher un lead")}
          className="w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg pl-9 pr-8 py-2 text-xs text-(--ep-strong) placeholder-(--ep-ink)/20 outline-none focus:border-(--ep-accent)/60"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            aria-label={t("Effacer la recherche")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-(--ep-muted) hover:text-(--ep-strong)"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="bg-(--ep-s1) border border-dashed border-(--ep-line)/25 rounded-xl py-16 text-center">
          <Mail size={26} className="text-(--ep-ink)/15 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-(--ep-muted)">
            {leads.length === 0 ? t("Aucun lead capté pour l'instant.") : t("Aucun lead ne correspond.")}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((lead) => (
            <LeadRow
              key={lead.id}
              lead={lead}
              events={eventsByLead?.[lead.id] ?? EMPTY_EVENTS}
              magnetTitle={magnetTitleBySlug[lead.lead_magnet_slug] ?? lead.lead_magnet_slug}
              originLabel={originLabelById?.[lead.id] ?? null}
              updateLeadStatus={updateLeadStatus}
              coachName={coachName}
              pipeline={pipeline}
              updateLeadNote={updateLeadNote}
            />
          ))}
        </div>
      )}
    </div>
  );
}
