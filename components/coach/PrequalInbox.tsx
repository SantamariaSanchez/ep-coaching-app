"use client";

import { useState } from "react";
import { Mail, MessageCircle, Phone, Video } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import CopyLine from "@/components/ui/CopyLine";
import Sheet from "@/components/ui/Sheet";
import { safeAction } from "@/lib/safe-action";
import { updatePrequalStatus } from "@/app/dashboard/coach/admin/leads/actions";
import { PREQUAL_STATUSES, PREQUAL_STATUS_LABELS, firstContactMessage, prequalAnswerLines, waitingDays, whatsappNumber, type PrequalStatus } from "@/lib/prequal-inbox";

export interface PrequalRow {
  id: string;
  form_type: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  email: string | null;
  answers: Record<string, unknown> | null;
  status: PrequalStatus;
  created_at: string;
}
export interface AuditCall {
  id: string;
  name: string;
  when: string;
  joinUrl: string | null;
  email: string | null;
  phone: string | null;
  message: string;
  lines: { label: string; value: string }[];
}

function Contact({ phone, email, message, subject, first }: { phone: string | null; email: string | null; message: string; subject: string; first?: React.ReactNode }) {
  const t = useT();
  const wa = whatsappNumber(phone);
  return (
    <div className="ep-contact">
      {first}
      {phone && <a className="ep-btn-secondary" href={`tel:${phone}`}><Phone size={19} aria-hidden />{t("Appeler")}</a>}
      {wa && <a className="ep-btn-secondary" href={`https://wa.me/${wa}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={19} aria-hidden />WhatsApp</a>}
      {email && <a className="ep-btn-secondary" href={`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`}><Mail size={19} aria-hidden />{t("Mail")}</a>}
    </div>
  );
}

function Answers({ lines }: { lines: { label: string; value: string }[] }) {
  const t = useT();
  return lines.length === 0 ? null : <dl className="ep-answers">{lines.map((l) => <div key={l.label}><dt>{t(l.label)}</dt><dd>{l.value}</dd></div>)}</dl>;
}

/** Les personnes à appeler : audits réservés, puis candidatures reçues. */
export default function PrequalInbox({ rows, audits, coachName }: { rows: PrequalRow[]; audits: AuditCall[]; coachName: string | null }) {
  const t = useT();
  const toast = useToast();
  const [items, setItems] = useState(rows);
  const [openId, setOpenId] = useState<string | null>(null);
  const waiting = items.filter((r) => r.status === "nouveau");
  const audit = audits.find((a) => a.id === openId);
  const row = items.find((r) => r.id === openId);
  const nameOf = (r: PrequalRow) => `${r.first_name ?? ""} ${r.last_name ?? ""}`.trim() || r.email || t("Sans nom");
  const ago = (iso: string) => { const d = waitingDays(iso); return d === 0 ? t("Aujourd'hui") : t("il y a {n} j", { n: d }); };

  async function setStatus(id: string, status: PrequalStatus) {
    const before = items;
    setItems((p) => p.map((r) => (r.id === id ? { ...r, status } : r)));
    const res = await safeAction(() => updatePrequalStatus(id, status));
    if (res.error) { setItems(before); toast(t(res.error), { error: true }); }
  }

  if (audits.length === 0 && waiting.length === 0) return null;
  return (
    <section id="candidatures" className="ep-sec">
      <div className="ep-sec-head"><h2>{t("À appeler")}</h2></div>
      <div className="ep-group">
        {audits.map((a) => (
          <button key={a.id} type="button" className="ep-group-row" onClick={() => setOpenId(a.id)}>
            <span className="ep-initial" data-due><Video size={19} aria-hidden /></span>
            <span className="ep-group-text"><strong>{a.name}</strong><small>{a.when}</small></span>
          </button>
        ))}
        {waiting.map((r) => (
          <button key={r.id} type="button" className="ep-group-row" onClick={() => setOpenId(r.id)}>
            <span className="ep-initial">{nameOf(r).charAt(0).toUpperCase()}</span>
            <span className="ep-group-text"><strong>{nameOf(r)}</strong><small>{ago(r.created_at)}</small></span>
          </button>
        ))}
      </div>
      {audit && (
        <Sheet label={audit.name} onClose={() => setOpenId(null)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{audit.name}</h2>
          <p className="ep-sheet-sub">{audit.when}</p>
          <div className="ep-form" style={{ marginTop: 18, gap: 16 }}>
            <Contact phone={audit.phone} email={audit.email} message={audit.message} subject="Ton audit EP Coaching" first={audit.joinUrl && <a className="ep-btn-primary" href={audit.joinUrl} target="_blank" rel="noopener noreferrer"><Video size={19} aria-hidden />{t("Rejoindre")}</a>} />
            <Answers lines={audit.lines} />
          </div>
        </Sheet>
      )}
      {row && (
        <Sheet label={nameOf(row)} onClose={() => setOpenId(null)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{nameOf(row)}</h2>
          <div className="ep-form" style={{ marginTop: 18, gap: 16 }}>
            <Contact phone={row.phone} email={row.email} message={firstContactMessage(row.first_name, coachName)} subject="Ton formulaire EP Coaching" />
            <CopyLine text={firstContactMessage(row.first_name, coachName)} />
            <div className="ep-chips">
              {PREQUAL_STATUSES.map((s) => <button key={s} type="button" className="ep-chip" aria-pressed={row.status === s} onClick={() => void setStatus(row.id, s)}>{t(PREQUAL_STATUS_LABELS[s])}</button>)}
            </div>
            <Answers lines={prequalAnswerLines(row.answers)} />
          </div>
        </Sheet>
      )}
    </section>
  );
}
