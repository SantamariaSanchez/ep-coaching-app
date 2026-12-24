"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { NotebookPen, Plus, Trash2, Pencil } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Select from "@/components/ui/Select";
import DateField from "@/components/ui/DateField";
import Figures from "@/components/ui/Figures";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import type { SalesCall } from "@/lib/sales-calls";
import { SALES_CALL_KINDS, SALES_CALL_KIND_LABEL, type SalesCallKind } from "@/lib/sales-call-kinds";
import { addSalesCall, updateSalesCall, deleteSalesCall, saveProspectQuestionsAsNote } from "@/app/dashboard/coach/admin/ventes/actions";
import { safeAction } from "@/lib/safe-action";

type CallPatch = Parameters<typeof updateSalesCall>[1];
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
const day = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(`${iso.slice(0, 10)}T12:00:00`));
const eur = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;

function result(c: SalesCall): { text: string; tone?: "good" | "bad" } {
  if (c.closed) return { text: c.revenue_amount ? eur(c.revenue_amount) : "Signé", tone: "good" };
  if (c.show_up === false) return { text: "Absent", tone: "bad" };
  if (c.closed === false) return { text: "Perdu", tone: "bad" };
  return { text: c.show_up ? "Fait" : day(c.call_date) };
}

/** Deux choix, retouchés pour effacer : rien de coché tant qu'on ne sait pas. */
function YesNo({ value, yes, no, onChange }: { value: boolean | null; yes: string; no: string; onChange: (v: boolean | null) => void }) {
  return (
    <div className="ep-seg">
      <button type="button" aria-pressed={value === true} onClick={() => onChange(value === true ? null : true)}>{yes}</button>
      <button type="button" aria-pressed={value === false} onClick={() => onChange(value === false ? null : false)}>{no}</button>
    </div>
  );
}

function CallSheet({ call, onPatch, onDelete, onClose }: { call: SalesCall; onPatch: (p: CallPatch) => void; onDelete: () => void; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const [f, setF] = useState({
    revenue: call.revenue_amount != null ? String(call.revenue_amount) : "",
    transcript: call.transcript ?? "",
    prospect_questions: call.prospect_questions ?? "",
    notes: call.notes ?? "",
    recording_url: call.recording_url ?? "",
    followup_url: call.followup_url ?? "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const text = (k: "transcript" | "prospect_questions" | "recording_url" | "followup_url") => () => f[k].trim() !== (call[k] ?? "") && onPatch({ [k]: f[k].trim() || null });

  async function keep() {
    await safeAction(() => updateSalesCall(call.id, { prospect_questions: f.prospect_questions }));
    const res = await safeAction(() => saveProspectQuestionsAsNote(call.id));
    toast(res.error ? t(res.error) : t("Dans tes notes"), { error: !!res.error });
  }

  return (
    <Sheet label={call.lead_name} onClose={onClose}>
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{call.lead_name}</h2>
      <p className="ep-sheet-sub">{day(call.call_date)}</p>
      <div className="ep-form" style={{ marginTop: 20, gap: 12 }}>
        <YesNo value={call.show_up} yes={t("Venue")} no={t("Absente")} onChange={(v) => onPatch({ show_up: v })} />
        {call.show_up !== false && <YesNo value={call.closed} yes={t("Signé")} no={t("Perdu")} onChange={(v) => onPatch({ closed: v, ...(v ? { show_up: true } : {}) })} />}
        {call.closed && (
          <label className="ep-amount">
            <input inputMode="decimal" autoFocus={!f.revenue} placeholder="0" aria-label={t("Montant")} value={f.revenue} onChange={set("revenue")} onBlur={() => { const n = Number(f.revenue.replace(",", ".")); onPatch({ revenue_amount: f.revenue.trim() && Number.isFinite(n) ? n : null }); }} />
            <span>€</span>
          </label>
        )}
        <Select aria-label={t("Type d'appel")} className="ep-input" value={call.call_kind} onChange={(e) => onPatch({ call_kind: e.target.value as SalesCallKind })}>
          {SALES_CALL_KINDS.map((k) => <option key={k} value={k}>{t(SALES_CALL_KIND_LABEL[k])}</option>)}
        </Select>
        <textarea className="ep-input" rows={3} placeholder={t("Transcript")} aria-label={t("Transcript")} value={f.transcript} onChange={set("transcript")} onBlur={text("transcript")} />
        <span className="ep-input-act">
          <textarea className="ep-input" rows={3} placeholder={t("Ses questions")} aria-label={t("Ses questions")} value={f.prospect_questions} onChange={set("prospect_questions")} onBlur={text("prospect_questions")} />
          {f.prospect_questions.trim() && <button type="button" className="ep-round-btn" onClick={() => void keep()} aria-label={t("Garder dans mes notes")} title={t("Garder dans mes notes")}><NotebookPen size={18} aria-hidden /></button>}
        </span>
        <textarea className="ep-input" rows={2} placeholder={t("Note")} aria-label={t("Note")} value={f.notes} onChange={set("notes")} onBlur={() => f.notes !== (call.notes ?? "") && onPatch({ notes: f.notes })} />
        <input type="url" className="ep-input" placeholder={t("Lien de l'enregistrement")} aria-label={t("Lien de l'enregistrement")} value={f.recording_url} onChange={set("recording_url")} onBlur={text("recording_url")} />
        {f.recording_url && (
          <button type="button" role="checkbox" aria-checked={call.recording_consent === true} className="ep-chip" aria-pressed={call.recording_consent === true} onClick={() => onPatch({ recording_consent: !call.recording_consent })}>{t("Elle a accepté l'enregistrement")}</button>
        )}
        <input type="url" className="ep-input" placeholder={t("Lien de ta vidéo de retour")} aria-label={t("Lien de ta vidéo de retour")} value={f.followup_url} onChange={set("followup_url")} onBlur={text("followup_url")} />
        <button type="button" className="ep-link-danger" onClick={onDelete}><Trash2 size={18} aria-hidden />{t("Supprimer")}</button>
      </div>
    </Sheet>
  );
}

export default function SalesCallsTable({ calls }: { calls: SalesCall[] }) {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, Partial<SalesCall>>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);

  const list = calls.map((c) => ({ ...c, ...edits[c.id] }));
  const open = list.find((c) => c.id === openId);
  const known = list.filter((c) => c.show_up !== null), came = list.filter((c) => c.show_up), won = list.filter((c) => c.closed);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : "–");

  async function patch(id: string, p: CallPatch) {
    const before = edits[id];
    setEdits((e) => ({ ...e, [id]: { ...e[id], ...(p as Partial<SalesCall>) } }));
    const res = await safeAction(() => updateSalesCall(id, p));
    if (res.error) { setEdits((e) => ({ ...e, [id]: before ?? {} })); toast(t(res.error), { error: true }); return; }
    if ("transcript" in p) router.refresh();
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const res = await safeAction(() => addSalesCall({ leadName: name, callDate: date }));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    setName(""); setDate(today()); setAdding(false);
    router.refresh();
  }

  async function remove(c: SalesCall) {
    if (!(await confirm(t("Supprimer cet appel ?"), { confirmLabel: t("Supprimer") }))) return;
    setOpenId(null);
    const res = await safeAction(() => deleteSalesCall(c.id));
    if (res.error) toast(t(res.error), { error: true });
    router.refresh();
  }

  const [hold, holdMenu] = useHoldMenu<SalesCall>((c) => ({
    title: c.lead_name,
    actions: [
      { label: "Modifier", icon: Pencil, run: () => setOpenId(c.id) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => void remove(c) },
    ],
  }));

  return (
    <div className="ep-stack">
      {list.length > 0 && (
        <Figures items={[
          { value: String(list.length), label: t(list.length > 1 ? "appels" : "appel") },
          { value: pct(came.length, known.length), label: t("venues") },
          { value: pct(won.length, came.length), label: t("signées") },
          { value: eur(list.reduce((s, c) => s + (c.revenue_amount ?? 0), 0)), label: t("encaissé") },
        ]} />
      )}
      {list.length === 0 ? (
        <div className="ep-empty">
          <Pic name="telephone" size={120} />
          <button type="button" className="ep-btn-primary" onClick={() => setAdding(true)}>{t("Noter un appel")}</button>
        </div>
      ) : (
        <div className="ep-group">
          {list.map((c) => {
            const r = result(c);
            return (
              <button key={c.id} type="button" className="ep-group-row" {...hold(c)} onClick={() => setOpenId(c.id)}>
                <span className="ep-initial">{c.lead_name.charAt(0).toUpperCase()}</span>
                <span className="ep-group-text"><strong>{c.lead_name}</strong>{r.text !== day(c.call_date) && <small>{day(c.call_date)}</small>}</span>
                <span className="ep-group-side" data-tone={r.tone}>{t(r.text)}</span>
              </button>
            );
          })}
          <button type="button" className="ep-group-row" onClick={() => setAdding(true)}>
            <span className="ep-initial"><Plus size={20} aria-hidden /></span>
            <span className="ep-group-text"><strong>{t("Noter un appel")}</strong></span>
          </button>
        </div>
      )}
      {holdMenu}
      {open && <CallSheet key={open.id} call={open} onClose={() => setOpenId(null)} onPatch={(p) => void patch(open.id, p)} onDelete={() => void remove(open)} />}
      {adding && (
        <Sheet label={t("Noter un appel")} onClose={() => setAdding(false)} footer={<button type="submit" form="appel" disabled={busy || !name.trim()} className="ep-btn-primary w-full">{t("Ajouter")}</button>}>
          <form id="appel" onSubmit={(e) => void add(e)} className="ep-form" style={{ gap: 12, paddingTop: 40 }}>
            <input className="ep-input" autoFocus placeholder={t("Prénom")} aria-label={t("Prénom")} value={name} onChange={(e) => setName(e.target.value)} />
            <DateField value={date} onChange={setDate} label={t("Date de l'appel")} />
          </form>
        </Sheet>
      )}
    </div>
  );
}
