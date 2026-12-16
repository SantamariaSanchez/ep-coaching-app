"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useMemo, useState } from "react";
import { Mail, Phone, Bot, Search, X, StickyNote, Trash2, CalendarClock } from "lucide-react";
import { deleteLead, updateLeadNextAction } from "@/app/dashboard/coach/admin/leads/actions";
import { isNextActionDue, isOpenLead, suggestedNextAction } from "@/lib/lead-next-action";
import { todayInParis } from "@/lib/dates";
import type { Lead, LeadStatus } from "@/utils/leads";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { followUpMessage, isDueForFollowUp, isNonGuideLead, mailtoLink } from "@/lib/lead-followup";
import { trackedAuditUrl } from "@/lib/source-links";

// Pipeline de suivi manuel des leads (20260909b/c) : avant, cet écran
// n'était qu'un journal en lecture seule (email/tel/date), aucune façon de
// savoir qui a déjà été contacté ni de laisser une trace du suivi. Demande
// directe 2026-09-09 : "lead" cité en exemple d'onglet qui ne sert à rien
// d'utile mais que de l'info, doit devenir un vrai outil.

const STATUS_LABELS: Record<LeadStatus, string> = {
  nouveau: "Nouveau",
  contacte: "Contacté",
  interesse: "Intéressé",
  converti: "Converti",
  perdu: "Perdu",
};

const STATUS_COLORS: Record<LeadStatus, string> = {
  nouveau: "var(--ep-ink)",
  contacte: "var(--ep-yellow)",
  interesse: "var(--ep-info)",
  converti: "var(--ep-ok)",
  perdu: "rgba(var(--ep-ink-rgb),0.4)",
};

const STATUS_ORDER: LeadStatus[] = ["nouveau", "contacte", "interesse", "converti", "perdu"];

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
  magnetTitle,
  originLabel,
  updateLeadStatus,
  updateLeadNote,
  coachName,
}: {
  lead: Lead;
  coachName?: string | null;
  magnetTitle: string;
  originLabel: string | null;
  updateLeadStatus: (leadId: string, status: LeadStatus) => Promise<{ error?: string }>;
  updateLeadNote: (leadId: string, note: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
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
  const today = todayInParis();
  const suggestion = suggestedNextAction(status);

  async function handleSaveAction() {
    setActionError(null);
    const res = await updateLeadNextAction(lead.id, nextAction, nextOn || null);
    if (res.error) {
      setActionError(t(res.error));
      return;
    }
    setSaved({ action: nextAction.trim(), on: nextAction.trim() ? nextOn : "" });
    setActionOpen(false);
  }

  async function handleDelete() {
    if (!window.confirm(t("Supprimer ce lead définitivement ?"))) return;
    setGone(true);
    const res = await deleteLead(lead.id);
    if (res.error) {
      setGone(false);
      window.alert(t(res.error));
    }
  }

  async function handleStatusChange(next: LeadStatus) {
    const prev = status;
    setStatus(next); // optimiste : ne bloque jamais le select le temps de l'aller-retour serveur
    const res = await updateLeadStatus(lead.id, next);
    if (res.error) setStatus(prev);
  }

  async function handleSaveNote() {
    setSavingNote(true);
    const res = await updateLeadNote(lead.id, note);
    setSavingNote(false);
    if (!res.error) setNoteOpen(false);
  }

  if (gone) return null;
  return (
    <div className="rounded-xl bg-(--ep-s1) border border-(--ep-line)/20 px-4 py-3.5">
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-bold text-(--ep-strong) truncate">{magnetTitle}</p>
            {originLabel && (
              <span
                title={lead.origin_referrer ? `Arrivé depuis ${lead.origin_referrer}` : undefined}
                className="inline-flex items-center text-[8.5px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-(--ep-accent)/10 text-(--ep-ink)/70 border border-(--ep-line)/35 max-w-[220px] truncate"
              >
                {originLabel}
              </span>
            )}
            {lead.qualification_sent_at && (
              <span
                title={`Email de qualification envoyé le ${formatDate(lead.qualification_sent_at)}`}
                className="inline-flex items-center gap-1 text-[8.5px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/35 flex-shrink-0"
              >
                <Bot size={9} />{" "}{t("Setter IA")}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
            {lead.email && (
              <span className="flex items-center gap-1 text-[11px] text-(--ep-ink)/50">
                <Mail size={10} /> {lead.email}
              </span>
            )}
            {lead.email && status === lead.status && isDueForFollowUp(lead, new Date()) && (
              <a
                href={mailtoLink(lead.email, followUpMessage({ coachName, guideTitle: isNonGuideLead(lead.lead_magnet_slug) ? null : magnetTitle, bookingUrl: trackedAuditUrl("mail") }))}
                className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-(--ep-orange)/15 text-(--ep-orange) border border-(--ep-orange)/35"
              >
                <Mail size={10} />{" "}{t("Relancer")}
              </a>
            )}
            {lead.phone && (
              <span className="flex items-center gap-1 text-[11px] text-(--ep-ink)/50">
                <Phone size={10} /> {lead.phone}
              </span>
            )}
            {/* Prospect noté depuis la Réponse DM du Studio (26/11) : pas
                d'email, le pseudo et le contexte sont dans la note. */}
            {lead.source === "instagram_dm" && (
              <span className="flex items-center gap-1 text-[11px] text-(--ep-ink)/60">
                <span className="text-[8.5px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-pink-500/15 text-pink-400 border border-pink-500/35">{t("DM Instagram")}</span>
                {(lead.coach_note ?? "").split("\n")[0]}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDelete}
          aria-label={t("Supprimer ce lead")}
          className="flex-shrink-0 flex items-center justify-center w-9 h-9 rounded-lg text-(--ep-ink)/35 hover:text-red-400"
        >
          <Trash2 size={14} />
        </button>
        <select
          value={status}
          onChange={(e) => handleStatusChange(e.target.value as LeadStatus)}
          aria-label={`Statut de ${lead.email ?? lead.phone ?? (lead.coach_note ?? "").split("\n")[0] ?? "ce lead"}`}
          className="flex-shrink-0"
          style={{
            background: "var(--ep-s2)",
            border: "1px solid rgba(var(--ep-line-rgb),0.3)",
            borderRadius: 8,
            fontSize: 10.5,
            fontWeight: 700,
            padding: "6px 8px",
            color: STATUS_COLORS[status],
            outline: "none",
          }}
        >
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s} style={{ color: "var(--ep-ink)", background: "var(--ep-s2)" }}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>

        <span className="text-[10px] text-(--ep-ink)/25 flex-shrink-0 hidden sm:block">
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
          <button type="button" onClick={() => { setNextAction(saved.action); setNextOn(saved.on); setActionOpen(false); }} className="text-[10px] font-bold uppercase tracking-widest text-(--ep-ink)/40 px-2">
            {t("Annuler")}
          </button>
          <button type="button" onClick={handleSaveAction} className="ep-press bg-(--ep-accent) text-(--ep-on-accent) text-[10px] font-bold uppercase tracking-widest rounded-lg px-3 py-1.5">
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
          style={{ color: saved.action && isNextActionDue({ status, next_action_on: saved.on || null }, today) ? "var(--ep-orange)" : saved.action ? "rgba(var(--ep-ink-rgb),0.7)" : "rgba(var(--ep-ink-rgb),0.4)" }}
        >
          <CalendarClock size={12} />
          {saved.action
            ? <span className="truncate">{saved.action}{saved.on ? ` · ${saved.on === today ? t("aujourd'hui") : saved.on < today ? `${t("en retard")} (${formatDay(saved.on)})` : formatDay(saved.on)}` : ""}</span>
            : <span>{t("Planifier la prochaine action")}{suggestion ? ` : ${t(suggestion)}` : ""}</span>}
        </button>
      ))}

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
              className="text-[10px] font-bold uppercase tracking-widest text-(--ep-ink)/40 hover:text-(--ep-strong) px-2"
            >
              {t("Annuler")}
            </button>
            <button
              type="button"
              onClick={handleSaveNote}
              disabled={savingNote}
              className="bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) text-[10px] font-bold uppercase tracking-widest rounded-lg px-3 py-1.5"
            >
              {savingNote ? t("Enregistrement…") : t("Enregistrer")}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setNoteOpen(true)}
          className="flex items-center gap-1.5 mt-2 text-[10.5px] text-(--ep-ink)/35 hover:text-(--ep-ink)/70 transition-colors"
        >
          <StickyNote size={11} />
          {lead.coach_note ? <span className="text-(--ep-ink)/55 italic truncate">{lead.coach_note}</span> : t("Ajouter une note")}
        </button>
      )}
    </div>
  );
}

export default function LeadsPipeline({
  leads,
  magnetTitleBySlug,
  originLabelById,
  updateLeadStatus,
  updateLeadNote,
  coachName,
}: {
  leads: Lead[];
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

  const countByStatus = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of leads) counts[l.status] = (counts[l.status] ?? 0) + 1;
    return counts;
  }, [leads]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((l) => {
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = `${l.email ?? ""} ${l.phone ?? ""} ${l.coach_note ?? ""} ${magnetTitleBySlug[l.lead_magnet_slug] ?? ""} ${originLabelById?.[l.id] ?? ""}`.toLowerCase();
      return fuzzyMatchAny([haystack], q);
    });
  }, [leads, query, statusFilter, magnetTitleBySlug, originLabelById]);

  return (
    <div>
      <div className="flex gap-1.5 flex-wrap mb-3">
        <button
          onClick={() => setStatusFilter("all")}
          className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest border transition-colors"
          style={{
            background: statusFilter === "all" ? "rgba(var(--ep-accent-rgb),0.14)" : "transparent",
            borderColor: statusFilter === "all" ? "rgba(var(--ep-accent-rgb),0.35)" : "rgba(var(--ep-line-rgb),0.25)",
            color: statusFilter === "all" ? "var(--ep-accent)" : "rgba(var(--ep-ink-rgb),0.45)",
          }}
        >
          {t("Tous")}{" "}{leads.length > 0 && <span className="opacity-65">{leads.length}</span>}
        </button>
        {STATUS_ORDER.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest border transition-colors"
            style={{
              background: statusFilter === s ? "rgba(var(--ep-accent-rgb),0.14)" : "transparent",
              borderColor: statusFilter === s ? "rgba(var(--ep-accent-rgb),0.35)" : "rgba(var(--ep-line-rgb),0.25)",
              color: statusFilter === s ? "var(--ep-accent)" : "rgba(var(--ep-ink-rgb),0.45)",
            }}
          >
            {STATUS_LABELS[s]} {countByStatus[s] > 0 && <span className="opacity-65">{countByStatus[s]}</span>}
          </button>
        ))}
      </div>

      <div className="relative mb-4" style={{ maxWidth: 340 }}>
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-ink)/25" />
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
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-(--ep-ink)/35 hover:text-(--ep-strong)"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="bg-(--ep-s1) border border-dashed border-(--ep-line)/25 rounded-xl py-16 text-center">
          <Mail size={26} className="text-(--ep-ink)/15 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-(--ep-ink)/35">
            {leads.length === 0 ? t("Aucun lead capté pour l'instant.") : t("Aucun lead ne correspond.")}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((lead) => (
            <LeadRow
              key={lead.id}
              lead={lead}
              magnetTitle={magnetTitleBySlug[lead.lead_magnet_slug] ?? lead.lead_magnet_slug}
              originLabel={originLabelById?.[lead.id] ?? null}
              updateLeadStatus={updateLeadStatus}
              coachName={coachName}
              updateLeadNote={updateLeadNote}
            />
          ))}
        </div>
      )}
    </div>
  );
}
