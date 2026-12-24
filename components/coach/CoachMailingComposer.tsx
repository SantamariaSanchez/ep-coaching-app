"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Eye, FileText, FlaskConical, PenLine, RefreshCw, Search, User, Users } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import DateField from "@/components/ui/DateField";
import TimeField from "@/components/ui/TimeField";
import Fab from "@/components/ui/Fab";
import Figures from "@/components/ui/Figures";
import Sheet from "@/components/ui/Sheet";
import {
  getMailingRecipientCount, refreshAllMailingStatsAction, refreshMailingStatsAction, searchMailingContacts,
  sendMailingToClients, sendSingleMailing, sendTestMailing, type MailingContactResult,
} from "@/app/dashboard/coach/mailing/actions";
import type { CoachMailing } from "@/lib/coach-mailings";
import type { BrevoListSummary } from "@/lib/brevo-mailing";
import { audienceToStorageKey, describeAudience, storageKeyToAudience, wrapBrandedEmail, MAX_RECIPIENTS_PER_SEND } from "@/lib/mailing-audience";
import { getMailTemplatesByCategory, type MailTemplate } from "@/lib/mail-templates";
import { mailToHtml, mailToText, NAME_TOKEN, subjectToBrevo, subjectToText } from "@/lib/mail-text";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { safeAction } from "@/lib/safe-action";
import { todayInParis } from "@/lib/dates";
import { addDaysToDate } from "@/lib/weekly-review-helpers";

// Les mails du coach (24/12/2026), comme une boîte mail : la liste des envois,
// un bouton pour écrire. On écrit du texte, jamais du code. Rien ne part vers de
// vraies personnes sans une question avant.

type Draft = { subject: string; text: string; to: string; when: { date: string; time: string } | null };
const EMPTY: Draft = { subject: "", text: "", to: "clients_actifs", when: null };
const OWNER_AUDIENCES = ["tous_les_membres", "coachs"];
const pct = (rate: number) => `${Math.round(rate * 100)} %`;
const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
const people = (n: number) => `${n} personne${n > 1 ? "s" : ""}`;

export default function CoachMailingComposer({ initialHistory, brevoLists, isPlatformOwner }: {
  initialHistory: CoachMailing[];
  brevoLists: BrevoListSummary[];
  isPlatformOwner: boolean;
}) {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const [history, setHistory] = useState(initialHistory);
  const [synced, setSynced] = useState(initialHistory);
  if (synced !== initialHistory) { setSynced(initialHistory); setHistory(initialHistory); }

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [sheet, setSheet] = useState<"write" | "to" | "models" | "preview" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));

  // ── À qui : combien de personnes ──
  const person = storageKeyToAudience(draft.to);
  const single = person.type === "contact_specifique" ? person : null;
  const list = person.type === "liste_existante" ? brevoLists.find((l) => l.id === person.listId) : null;
  const [counts, setCounts] = useState<Record<string, number>>({});
  const segment = !single && person.type !== "liste_existante";
  useEffect(() => {
    if (sheet !== "write" || !segment || counts[draft.to] !== undefined) return;
    let alive = true;
    safeAction(() => getMailingRecipientCount(draft.to)).then((r) => { if (alive && r.count !== undefined) setCounts((c) => ({ ...c, [draft.to]: r.count! })); });
    return () => { alive = false; };
  }, [sheet, draft.to, segment, counts]);
  const count = single ? 1 : list ? list.totalSubscribers : counts[draft.to];
  const tooMany = (count ?? 0) > MAX_RECIPIENTS_PER_SEND;
  const ready = !!draft.subject.trim() && !!draft.text.trim();

  function reuse(m: CoachMailing) {
    setOpen(null);
    setDraft({ subject: subjectToText(m.subject), text: mailToText(m.html_content ?? ""), to: m.audience, when: null });
    setSheet("write");
  }

  async function test() {
    setBusy(true);
    const r = await safeAction(() => sendTestMailing(subjectToBrevo(draft.subject), mailToHtml(draft.text)));
    setBusy(false);
    toast(t(r.error ?? "Test envoyé sur ton email"), r.error ? { error: true } : undefined);
  }

  async function send() {
    const subject = subjectToBrevo(draft.subject.trim());
    const html = mailToHtml(draft.text);
    const at = !single && draft.when ? new Date(`${draft.when.date}T${draft.when.time}`) : null;
    if (at && at.getTime() < Date.now() + 5 * 60000) { toast(t("Choisis une heure plus tard."), { error: true }); return; }
    const who = single ? single.contactName : people(count ?? 0);
    if (!(await confirm(at ? `${t("Programmer ce mail pour")} ${who} ?` : `${t("Envoyer ce mail à")} ${who} ?`, { confirmLabel: at ? t("Programmer") : t("Envoyer"), danger: false }))) return;
    setBusy(true);
    const r: { error?: string; recipientCount?: number; scheduled?: boolean; failedSyncCount?: number } = single
      ? await safeAction(() => sendSingleMailing(subject, html, single.contactId))
      : await safeAction(() => sendMailingToClients(subject, html, draft.to, at?.toISOString()));
    setBusy(false);
    if (r.error) { toast(t(r.error), { error: true }); return; }
    const n = r.recipientCount ?? count ?? 0;
    setHistory((prev) => [{
      id: `tmp-${prev.length}`, subject, html_content: html, audience: draft.to, scheduled_at: at?.toISOString() ?? null, recipient_count: n,
      status: r.scheduled ? "scheduled" : "sent", created_at: new Date().toISOString(), brevo_campaign_id: null, stats: null, stats_fetched_at: null,
    }, ...prev]);
    setDraft(EMPTY);
    setSheet(null);
    toast(`${r.scheduled ? t("Programmé pour") : t("Envoyé à")} ${single ? single.contactName : people(n)}${r.failedSyncCount ? `, ${r.failedSyncCount} ${t("en échec")}` : ""}`);
  }

  // ── Résultats ──
  const [refreshing, setRefreshing] = useState(false);
  async function refreshAll() {
    setRefreshing(true);
    const r = await safeAction(() => refreshAllMailingStatsAction());
    setRefreshing(false);
    if (r.error) toast(t(r.error), { error: true });
  }
  async function refreshOne(m: CoachMailing) {
    const r = await safeAction(() => refreshMailingStatsAction(m.id));
    if (r.error || !r.stats) { toast(t(r.error ?? "Ça n'a pas marché, réessaie."), { error: true }); return; }
    setHistory((prev) => prev.map((x) => (x.id === m.id ? { ...x, stats: r.stats!, stats_fetched_at: r.fetchedAt ?? null } : x)));
  }
  function show(m: CoachMailing) {
    setOpen(m.id);
    if (m.brevo_campaign_id && !m.stats) void refreshOne(m);
  }

  const [hold, menu] = useHoldMenu<CoachMailing>((m) => ({
    title: subjectToText(m.subject),
    actions: [
      !!m.html_content && { label: t("Réutiliser ce mail"), icon: PenLine, run: () => reuse(m) },
      !!m.brevo_campaign_id && { label: t("Mettre à jour les chiffres"), icon: RefreshCw, run: () => { void refreshOne(m); } },
    ],
  }));
  const seen = history.find((m) => m.id === open);

  return (
    <div className="ep-stack">
      {history.length === 0 && <p className="ep-group-empty" style={{ textAlign: "center", padding: "56px 16px" }}>{t("Ton premier mail s'écrit avec le bouton en bas.")}</p>}
      {history.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head">
            <h2>{t("Tes mails")}</h2>
            {history.some((m) => m.brevo_campaign_id) && <button type="button" disabled={refreshing} aria-label={t("Mettre à jour les chiffres")} onClick={refreshAll}><RefreshCw size={19} className={refreshing ? "animate-spin" : undefined} aria-hidden /></button>}
          </div>
          <div className="ep-group ep-plain">
            {history.map((m) => (
              <button key={m.id} type="button" className="ep-group-row" {...hold(m)} onClick={() => show(m)}>
                <span className="ep-group-text"><strong>{subjectToText(m.subject)}</strong><small>{describeAudience(m.audience)}, {day(m.scheduled_at ?? m.created_at)}</small></span>
                <span className="ep-group-side" style={m.status === "failed" ? { color: "var(--ep-bad)" } : undefined}>
                  {m.status === "failed" ? t("Pas parti") : m.status === "scheduled" ? t("Programmé") : m.stats ? `${pct(m.stats.openRate)} ${t("lu")}` : ""}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <Fab onClick={() => setSheet("write")}><PenLine size={20} aria-hidden /> {t("Écrire")}</Fab>
      {menu}

      {seen && (
        <Sheet label={subjectToText(seen.subject)} onClose={() => setOpen(null)} footer={seen.html_content ? <button type="button" className="ep-btn-primary" onClick={() => reuse(seen)}>{t("Réutiliser ce mail")}</button> : undefined}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52, marginBottom: 18 }}>{subjectToText(seen.subject)}</h2>
          {seen.stats && <Figures items={[{ value: pct(seen.stats.openRate), label: t("lu") }, { value: pct(seen.stats.clickRate), label: t("clic") }, { value: String(seen.recipient_count), label: t("envois") }]} />}
          <p className="ep-mail-body ep-selectable">{mailToText(seen.html_content ?? "")}</p>
        </Sheet>
      )}

      {sheet && (
        <Sheet label={t("Nouveau mail")} onClose={() => setSheet(null)} footer={(
          <div className="ep-mail-foot">
            <button type="button" className="ep-round-btn" disabled={busy || !ready} aria-label={t("M'envoyer un test")} title={t("M'envoyer un test")} onClick={test}><FlaskConical size={20} aria-hidden /></button>
            <button type="button" className="ep-btn-primary" disabled={busy || !ready || !count || tooMany} onClick={send}>{!single && draft.when ? t("Programmer") : t("Envoyer")}</button>
          </div>
        )}>
          <div className="ep-mail">
            <button type="button" onClick={() => setSheet("to")}><span>{t("À")}</span><strong>{describeAudience(draft.to).replace(/^À /, "")}</strong><small>{count === undefined ? "" : single ? "" : count}</small></button>
            <label><span>{t("Objet")}</span><input value={draft.subject} maxLength={200} onChange={(e) => patch({ subject: e.target.value })} aria-label={t("Objet")} /></label>
            <textarea value={draft.text} maxLength={18000} rows={10} onChange={(e) => patch({ text: e.target.value })} placeholder={t("Ton message")} aria-label={t("Ton message")} />
          </div>
          {tooMany && <p className="ep-set-note" style={{ color: "var(--ep-warn)" }}>{t("Le maximum est de")} {people(MAX_RECIPIENTS_PER_SEND)} {t("par envoi.")}</p>}
          <div className="ep-chips">
            <button type="button" className="ep-chip ep-chip-field" onClick={() => setSheet("models")}><FileText size={17} aria-hidden /> {t("Modèles")}</button>
            <button type="button" className="ep-chip ep-chip-field" onClick={() => patch({ text: draft.text ? `${draft.text.replace(/ ?$/, " ")}${NAME_TOKEN}` : `Salut ${NAME_TOKEN},\n\n` })}><User size={17} aria-hidden /> {t("Prénom")}</button>
            <button type="button" className="ep-chip ep-chip-field" onClick={() => setSheet("preview")}><Eye size={17} aria-hidden /> {t("Voir")}</button>
            {!single && <button type="button" className="ep-chip ep-chip-field" aria-pressed={!!draft.when} onClick={() => patch({ when: draft.when ? null : { date: addDaysToDate(todayInParis(), 1), time: "08:30" } })}><CalendarClock size={17} aria-hidden /> {t("Plus tard")}</button>}
          </div>
          {!single && draft.when && (
            <div className="ep-mail-when">
              <DateField value={draft.when.date} min={todayInParis()} onChange={(date) => patch({ when: { ...draft.when!, date } })} label={t("Jour de l'envoi")} />
              <TimeField value={draft.when.time} onChange={(time) => patch({ when: { ...draft.when!, time } })} label={t("Heure de l'envoi")} />
            </div>
          )}
        </Sheet>
      )}

      {sheet === "to" && <ToSheet value={draft.to} lists={isPlatformOwner ? brevoLists : []} owner={isPlatformOwner} onClose={() => setSheet("write")} onPick={(to) => { patch({ to }); setSheet("write"); }} />}
      {sheet === "models" && <ModelsSheet onClose={() => setSheet("write")} onPick={(m) => { patch({ subject: subjectToText(m.subject), text: mailToText(m.body) }); setSheet("write"); }} />}
      {sheet === "preview" && (
        <Sheet label={t("Ton mail")} onClose={() => setSheet("write")}>
          <iframe title={t("Ton mail")} srcDoc={wrapBrandedEmail(mailToHtml(draft.text.replace(/\{pr[ée]nom\}/gi, "Léa")) || "<p></p>")} sandbox="" className="ep-mail-preview" />
        </Sheet>
      )}
    </div>
  );
}

/** Un groupe, une liste, ou une seule personne qu'on cherche par son nom. */
function ToSheet({ value, lists, owner, onPick, onClose }: { value: string; lists: BrevoListSummary[]; owner: boolean; onPick: (key: string) => void; onClose: () => void }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<MailingContactResult[] | null>(null);
  const query = q.trim();
  useEffect(() => {
    if (query.length < 2) return;
    let alive = true;
    const id = setTimeout(() => { safeAction(() => searchMailingContacts(query)).then((r) => { if (alive) setFound(Array.isArray(r) ? r : []); }); }, 250);
    return () => { alive = false; clearTimeout(id); };
  }, [query]);
  const groups = [
    ...["clients_actifs", ...(owner ? OWNER_AUDIENCES : [])].map((key) => ({ key, label: describeAudience(key), side: "" })),
    ...lists.map((l) => ({ key: audienceToStorageKey({ type: "liste_existante", listId: l.id, listName: l.name }), label: l.name, side: String(l.totalSubscribers) })),
  ];
  return (
    <Sheet label={t("À qui ?")} onClose={onClose} top={<label className="ep-searchbar" style={{ marginRight: 52 }}><Search size={18} aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Une personne, par son nom")} aria-label={t("Une personne, par son nom")} /></label>}>
      <div className="ep-group ep-settings">
        {query.length >= 2
          ? found === null ? null : found.length === 0
            ? <p className="ep-group-empty">{t("Personne à ce nom.")}</p>
            : found.map((c) => <button key={c.id} type="button" className="ep-group-row" onClick={() => onPick(audienceToStorageKey({ type: "contact_specifique", contactId: c.id, contactName: c.name }))}><User size={21} strokeWidth={1.8} aria-hidden /><span className="ep-group-text"><strong>{c.name}</strong><small>{c.email}</small></span></button>)
          : groups.map((g) => <button key={g.key} type="button" className="ep-group-row" aria-pressed={g.key === value} onClick={() => onPick(g.key)}><Users size={21} strokeWidth={1.8} aria-hidden /><span className="ep-group-text"><strong>{t(g.label)}</strong></span>{g.side && <span className="ep-group-side">{g.side}</span>}</button>)}
      </div>
    </Sheet>
  );
}

function ModelsSheet({ onPick, onClose }: { onPick: (m: MailTemplate) => void; onClose: () => void }) {
  const t = useT();
  const [q, setQ] = useState("");
  const all = useMemo(() => getMailTemplatesByCategory(), []);
  const [cat, setCat] = useState(all[0]?.category ?? "");
  const shown = q.trim() ? all.flatMap((g) => g.templates).filter((m) => fuzzyMatchAny([m.name, m.subject], q.trim().toLowerCase())) : all.find((g) => g.category === cat)?.templates ?? [];
  return (
    <Sheet label={t("Modèles")} onClose={onClose} top={(
      <>
        <label className="ep-searchbar" style={{ marginRight: 52 }}><Search size={18} aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Chercher")} aria-label={t("Chercher")} /></label>
        {!q.trim() && <div className="ep-chips" style={{ marginTop: 12 }}>{all.map((g) => <button key={g.category} type="button" className="ep-chip ep-chip-field" aria-pressed={g.category === cat} onClick={() => setCat(g.category)}>{t(g.label)}</button>)}</div>}
      </>
    )}>
      <div className="ep-group ep-plain">
        {shown.map((m) => <button key={m.key} type="button" className="ep-group-row" onClick={() => onPick(m)}><span className="ep-group-text"><strong>{m.name}</strong><small>{subjectToText(m.subject)}</small></span></button>)}
        {shown.length === 0 && <p className="ep-group-empty">{t("Rien à ce nom.")}</p>}
      </div>
    </Sheet>
  );
}
