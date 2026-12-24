"use client";

import { useState } from "react";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import Fab from "@/components/ui/Fab";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { formatIsoFr } from "@/lib/roadmap-weeks";
import { safeAction } from "@/lib/safe-action";
import type { CoachNote, CoachNoteInput, KeyDecision, KeyDecisionInput } from "@/utils/notes";

type Saved = { error?: string; id?: string };
const TYPES: Record<string, string> = { nutrition: "Nutrition", programme: "Programme", "stratégie": "Stratégie", autre: "Autre" };

/**
 * Deux choses à ne jamais mélanger : le mot de la semaine, qu'elle lit sur son
 * accueil, et les notes du coach, qu'il est seul à voir.
 */
export default function CoachNotesView({ clientId, firstName, weekStart, weekNumber, notes, decisions, saveNote, saveDecision, deleteDecision }: {
  clientId: string;
  firstName: string;
  weekStart: string;
  weekNumber: number;
  notes: CoachNote[];
  decisions: KeyDecision[];
  saveNote: (clientId: string, noteId: string | null, data: Partial<CoachNoteInput>) => Promise<Saved>;
  saveDecision: (clientId: string, data: KeyDecisionInput, id?: string) => Promise<Saved>;
  deleteDecision: (clientId: string, decisionId: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const toast = useToast();
  const [words, setWords] = useState(notes);
  const [list, setList] = useState(decisions);
  const [open, setOpen] = useState<"word" | "new" | KeyDecision | null>(null);
  const [past, setPast] = useState<CoachNote | null>(null);
  const now = words.find((n) => n.week_start === weekStart) ?? null;
  const before = words.filter((n) => n.week_start !== weekStart && (n.observations || n.next_actions));

  async function putWord(observations: string, next_actions: string) {
    const data = { week_start: weekStart, week_number: weekNumber, observations: observations || null, next_actions: next_actions || null };
    const r = await safeAction<Saved>(() => saveNote(clientId, now?.id ?? null, data));
    if (r.error || !r.id) { toast(t(r.error ?? "Ça n'a pas marché, réessaie."), { error: true }); return false; }
    const kept = { ...(now ?? {}), ...data, id: r.id } as CoachNote;
    setWords((prev) => [kept, ...prev.filter((n) => n.id !== kept.id)]);
    toast(t("C'est sur son accueil"));
    return true;
  }

  async function putDecision(d: KeyDecisionInput, id?: string) {
    const r = await safeAction<Saved>(() => saveDecision(clientId, d, id));
    if (r.error || !r.id) { toast(t(r.error ?? "Ça n'a pas marché, réessaie."), { error: true }); return false; }
    const kept = { ...d, id: r.id, client_id: clientId } as KeyDecision;
    setList((prev) => [kept, ...prev.filter((x) => x.id !== kept.id)].sort((a, b) => b.decision_date.localeCompare(a.decision_date)));
    return true;
  }

  async function remove(d: KeyDecision) {
    setList((prev) => prev.filter((x) => x.id !== d.id));
    const r = await safeAction(() => deleteDecision(clientId, d.id));
    if (r.error) { setList((prev) => [d, ...prev]); toast(t(r.error), { error: true }); return; }
    toast(t("Note supprimée"), { actionLabel: t("Annuler"), onAction: () => void putDecision(d) });
  }

  const [hold, menu] = useHoldMenu((d: KeyDecision) => ({
    title: d.decision,
    actions: [
      { label: t("Modifier"), icon: Pencil, run: () => setOpen(d) },
      { label: t("Copier"), icon: Copy, run: () => { void navigator.clipboard.writeText([d.decision, d.reason, d.result].filter(Boolean).join("\n")).then(() => toast(t("Copié"))); } },
      { label: t("Supprimer"), icon: Trash2, danger: true, run: () => void remove(d) },
    ],
  }));

  return (
    <>
      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Ce qu'elle lit")}</h2><span>{t("Sur son accueil")}</span></div>
        <button type="button" className="ep-tile" onClick={() => setOpen("word")} style={{ width: "100%", textAlign: "left" }}>
          {now?.observations || now?.next_actions ? (
            <>
              {now.observations && <p className="ep-note">{now.observations}</p>}
              {now.next_actions && <p className="ep-note" data-strong="true">{now.next_actions}</p>}
            </>
          ) : <p className="ep-form-hint">{t("Ton mot de la semaine pour {name}").replace("{name}", firstName)}</p>}
        </button>
        {before.length > 0 && (
          <div className="ep-group" data-plain style={{ marginTop: 8 }}>
            {before.map((n) => (
              <button key={n.id} type="button" className="ep-group-row" onClick={() => setPast(n)}>
                <span className="ep-group-text"><strong>{formatIsoFr(n.week_start, { day: "numeric", month: "long" })}</strong><small className="ep-clamp-2">{n.observations || n.next_actions}</small></span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Pour toi")}</h2><span>{t("Elle ne les voit pas")}</span></div>
        {list.length === 0 ? <div className="ep-empty"><strong>{t("Aucune note")}</strong></div> : (
          <div className="ep-group" data-plain>
            {list.map((d) => (
              <button key={d.id} type="button" className="ep-group-row" {...hold(d)} onClick={() => setOpen(d)}>
                <span className="ep-group-text"><strong className="ep-clamp-2">{d.decision}</strong><small className="ep-clamp-2">{[formatIsoFr(d.decision_date, { day: "numeric", month: "long" }), d.reason].filter(Boolean).join(" · ")}</small></span>
                {d.type && d.type !== "autre" && <span className="ep-group-side">{t(TYPES[d.type] ?? d.type)}</span>}
              </button>
            ))}
          </div>
        )}
      </section>

      {menu}
      {!open && !past && <Fab label={t("Ajouter une note")} onClick={() => setOpen("new")}><Plus size={24} aria-hidden /></Fab>}
      {open === "word" && <WordSheet note={now} name={firstName} onClose={() => setOpen(null)} onSave={putWord} />}
      {open && open !== "word" && <DecisionSheet decision={open === "new" ? null : open} onClose={() => setOpen(null)} onSave={putDecision} />}
      {past && (
        <Sheet label={formatIsoFr(past.week_start, { day: "numeric", month: "long" })} onClose={() => setPast(null)}>
          <h2 className="ep-sheet-title">{formatIsoFr(past.week_start, { day: "numeric", month: "long", year: "numeric" })}</h2>
          {[past.observations, past.nutrition_adjustments, past.program_adjustments, past.next_actions].filter(Boolean).map((text, i) => (
            <p key={i} className="ep-selectable" style={{ marginTop: 14, whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{text}</p>
          ))}
        </Sheet>
      )}
    </>
  );
}

function WordSheet({ note, name, onClose, onSave }: { note: CoachNote | null; name: string; onClose: () => void; onSave: (seen: string, next: string) => Promise<boolean> }) {
  const t = useT();
  const [seen, setSeen] = useState(note?.observations ?? "");
  const [next, setNext] = useState(note?.next_actions ?? "");
  const [busy, setBusy] = useState(false);
  const empty = !seen.trim() && !next.trim();
  const same = seen.trim() === (note?.observations ?? "") && next.trim() === (note?.next_actions ?? "");

  async function save() {
    setBusy(true);
    const ok = await onSave(seen.trim(), next.trim());
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Sheet label={t("Le mot de la semaine")} onClose={onClose}
      footer={<button type="button" className="ep-btn-primary" disabled={busy || same || (empty && !note)} onClick={() => void save()}>{t(note ? "Enregistrer" : "Envoyer")}</button>}>
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Pour {name}").replace("{name}", name)}</h2>
      <div className="ep-form" style={{ paddingTop: 16 }}>
        <textarea className="ep-input ep-autogrow" rows={4} maxLength={10000} value={seen} onChange={(e) => setSeen(e.target.value)} placeholder={t("Ce que t'as vu cette semaine")} aria-label={t("Ce que t'as vu cette semaine")} autoFocus={!note} />
        <textarea className="ep-input ep-autogrow" rows={2} maxLength={10000} value={next} onChange={(e) => setNext(e.target.value)} placeholder={t("La seule chose à faire maintenant")} aria-label={t("La seule chose à faire maintenant")} />
      </div>
    </Sheet>
  );
}

function DecisionSheet({ decision, onClose, onSave }: { decision: KeyDecision | null; onClose: () => void; onSave: (d: KeyDecisionInput, id?: string) => Promise<boolean> }) {
  const t = useT();
  const [text, setText] = useState(decision?.decision ?? "");
  const [reason, setReason] = useState(decision?.reason ?? "");
  const [type, setType] = useState<string>(decision?.type ?? "autre");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const ok = await onSave({
      decision_date: decision?.decision_date ?? new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }),
      type, decision: text.trim(), reason: reason.trim() || null, result: decision?.result ?? null,
    }, decision?.id);
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Sheet label={t("Note pour toi")} onClose={onClose} footer={<button type="button" className="ep-btn-primary" disabled={busy || !text.trim()} onClick={() => void save()}>{t("Enregistrer")}</button>}>
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Note pour toi")}</h2>
      <div className="ep-form" style={{ paddingTop: 16 }}>
        <textarea className="ep-input ep-autogrow" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Ce que tu changes, ou ce que tu veux retenir")} aria-label={t("Ce que tu changes, ou ce que tu veux retenir")} autoFocus={!decision} />
        <textarea className="ep-input ep-autogrow" rows={2} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("Pourquoi")} aria-label={t("Pourquoi")} />
        <div className="ep-chips" data-wrap>
          {Object.entries(TYPES).map(([id, label]) => <button key={id} type="button" className="ep-chip ep-chip-field" aria-pressed={type === id} onClick={() => setType(id)}>{t(label)}</button>)}
        </div>
      </div>
      {decision?.result && <p className="ep-form-hint" style={{ marginTop: 14 }}>{decision.result}</p>}
    </Sheet>
  );
}
