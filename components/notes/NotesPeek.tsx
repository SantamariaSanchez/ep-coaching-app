"use client";

// Mes notes pendant que je crée (24/12) : la fiche, les réglages de machines
// et les notes, à lire sans quitter l'espace. On peut en ajouter une.

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { createNoteAction } from "@/app/actions/notes";
import { readData } from "@/lib/read-client";
import type { NotesPeekData } from "@/lib/notes-peek";

export default function NotesPeek({ topic, self, onClose }: { topic: "programme" | "diete"; self: boolean; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const [data, setData] = useState<NotesPeekData | null>(null);
  const [text, setText] = useState("");
  useEffect(() => {
    readData<NotesPeekData>("notes", { topic, self: self ? "1" : "" }).then(setData).catch(() => setData({ facts: [], machines: [], notes: [] }));
  }, [topic, self]);

  async function add() {
    const v = text.trim();
    if (!v) return;
    setText("");
    const [title, ...rest] = v.split("\n");
    setData((d) => d && { ...d, notes: [{ id: `new-${Date.now()}`, title, body: rest.join("\n") }, ...d.notes] });
    const res = await createNoteAction({ text: v }).catch(() => ({ error: t("Connexion perdue, réessaie.") }));
    if (res.error) { toast(res.error, { error: true }); setText(v); }
  }

  const pairs = (list: { k: string; v: string }[]) => <dl className="ep-peek ep-selectable">{list.map((f) => <div key={f.k}><dt>{t(f.k)}</dt><dd>{f.v}</dd></div>)}</dl>;
  return (
    <Sheet
      label={t("Mes notes")}
      onClose={onClose}
      footer={
        <form className="ep-peek-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Noter quelque chose")} aria-label={t("Noter quelque chose")} className="ep-build-input" />
          <button type="submit" className="ep-round-btn" data-on={text.trim() ? "" : undefined} aria-label={t("Ajouter")}><ArrowUp size={20} aria-hidden /></button>
        </form>
      }
    >
      <h2 className="ep-sheet-title">{t("Mes notes")}</h2>
      {data && data.facts.length + data.machines.length + data.notes.length === 0 && <div className="ep-empty" style={{ marginTop: 20 }}><Pic name="logbook" size={110} /></div>}
      {data && data.facts.length > 0 && pairs(data.facts)}
      {data && data.machines.length > 0 && <><h3 className="ep-peek-h">{t("Réglages")}</h3>{pairs(data.machines)}</>}
      {data && data.notes.length > 0 && (
        <>
          <h3 className="ep-peek-h">{t("Notes")}</h3>
          <div className="ep-peek-notes">
            {data.notes.map((n) => n.body.trim()
              ? <details key={n.id}><summary>{n.title}</summary><p className="ep-selectable">{n.body}</p></details>
              : <p key={n.id} className="ep-selectable">{n.title}</p>)}
          </div>
        </>
      )}
    </Sheet>
  );
}
