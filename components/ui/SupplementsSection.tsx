"use client";

import { useEffect, useRef, useState } from "react";
import { MoreHorizontal, Pause, Play, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import type { ClientSupplement } from "@/utils/supplements";

const MOMENTS = ["Matin", "Midi", "Soir", "Avant la séance", "Après la séance", "Avec un repas", "Au coucher"];
const EMPTY = { name: "", dosage: "", timing: "", notes: "" };
const UNDO_MS = 8000;

export default function SupplementsSection({ supplements, isCoachView = false, onAdd, onSetStatus, onDelete }: {
  supplements: ClientSupplement[];
  isCoachView?: boolean;
  onAdd: (input: { name: string; dosage?: string; timing?: string; notes?: string }) => Promise<{ error?: string }>;
  onSetStatus: (id: string, status: "active" | "stopped") => Promise<{ error?: string }>;
  onDelete: (id: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const toast = useToast();
  const [draft, setDraft] = useState<typeof EMPTY | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Supprimé à l'écran tout de suite, en base après le délai d'« Annuler » (ou en quittant la page).
  const [gone, setGone] = useState<string[]>([]);
  const waiting = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const remove = useRef(onDelete);
  useEffect(() => { remove.current = onDelete; });
  useEffect(() => {
    const list = waiting.current;
    return () => { for (const [id, timer] of list) { clearTimeout(timer); void remove.current(id); } list.clear(); };
  }, []);

  const back = (id: string) => setGone((l) => l.filter((x) => x !== id));
  function drop(s: ClientSupplement) {
    setGone((l) => [...l, s.id]);
    waiting.current.set(s.id, setTimeout(async () => {
      waiting.current.delete(s.id);
      const res = await onDelete(s.id);
      if (res.error) { back(s.id); toast(t(res.error), { error: true }); }
    }, UNDO_MS));
    toast(t("Supprimé"), { actionLabel: t("Annuler"), onAction: () => {
      const timer = waiting.current.get(s.id);
      if (!timer) return;
      clearTimeout(timer);
      waiting.current.delete(s.id);
      back(s.id);
    } });
  }
  async function setStatus(s: ClientSupplement, status: "active" | "stopped") {
    const res = await onSetStatus(s.id, status);
    if (res.error) toast(t(res.error), { error: true });
  }

  const [hold, menu] = useHoldMenu((s: ClientSupplement) => ({
    title: s.name,
    actions: [
      s.status === "active"
        ? { label: "Arrêter", icon: Pause, run: () => void setStatus(s, "stopped") }
        : { label: "Reprendre", icon: Play, run: () => void setStatus(s, "active") },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => drop(s) },
    ],
  }));

  async function add() {
    if (!draft?.name.trim() || saving) return;
    setSaving(true);
    setError(null);
    const res = await onAdd({ name: draft.name, dosage: draft.dosage || undefined, timing: draft.timing || undefined, notes: draft.notes || undefined });
    setSaving(false);
    if (res.error) { setError(res.error); return; }
    setDraft(null);
  }

  const shown = supplements.filter((s) => !gone.includes(s.id)).sort((a, b) => Number(a.status === "stopped") - Number(b.status === "stopped"));

  return (
    <section className="ep-sec">
      <div className="ep-sec-head">
        <h2>{t("Compléments")}</h2>
        <button type="button" onClick={() => { setError(null); setDraft(EMPTY); }}>{t(isCoachView ? "Suggérer" : "Ajouter")}</button>
      </div>

      {shown.length === 0 ? (
        <div className="ep-group"><p className="ep-group-empty">{t("Aucun complément noté")}</p></div>
      ) : (
        <ul className="ep-group">
          {shown.map((s) => {
            const line = [s.status === "stopped" ? t("Arrêté") : s.timing && t(s.timing), s.dosage, s.suggested_by && `${t("Suggéré par")} ${s.suggested_by_name ?? t("ton coach")}`].filter(Boolean).join(", ");
            const { onContextMenu, ...press } = hold(s);
            return (
              <li key={s.id} className="ep-group-row" style={s.status === "stopped" ? { opacity: 0.55 } : undefined} {...press} onContextMenu={onContextMenu}>
                <Pic name="gourde" size={44} />
                <span className="ep-group-text"><strong>{s.name}</strong>{line && <small>{line}</small>}{s.notes && <small>{s.notes}</small>}</span>
                <button type="button" className="ep-round-btn" aria-label={`${t("Options")}, ${s.name}`} onClick={onContextMenu}><MoreHorizontal size={19} aria-hidden /></button>
              </li>
            );
          })}
        </ul>
      )}
      {menu}

      {draft && (
        <Sheet label={t("Ajouter un complément")} onClose={() => setDraft(null)} footer={<button type="button" className="ep-btn-primary w-full" disabled={!draft.name.trim() || saving} onClick={add}>{saving ? t("Un instant…") : t(isCoachView ? "Suggérer" : "Ajouter")}</button>}>
          <div className="ep-form">
            <div className="ep-edit-head"><Pic name="gourde" size={52} /><input data-big value={draft.name} maxLength={120} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder={t("Nom")} aria-label={t("Nom")} /></div>
            <label className="ep-field"><span>{t("Dose")}</span><input className="ep-input" value={draft.dosage} maxLength={60} onChange={(e) => setDraft({ ...draft, dosage: e.target.value })} placeholder="5 g" /></label>
            <section className="ep-quick">
              <h3>{t("Quand ?")}</h3>
              <div className="ep-chips" data-flush>{MOMENTS.map((m) => <button key={m} type="button" className="ep-chip" aria-pressed={draft.timing === m} onClick={() => setDraft({ ...draft, timing: draft.timing === m ? "" : m })}>{t(m)}</button>)}</div>
            </section>
            <label className="ep-field"><span>{t("Note")}</span><input className="ep-input" value={draft.notes} maxLength={300} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} /></label>
            {error && <p role="alert" className="ep-space-error">{t(error)}</p>}
          </div>
        </Sheet>
      )}
    </section>
  );
}
