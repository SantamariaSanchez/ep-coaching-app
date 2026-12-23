"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { NotebookPen, ArrowUp, Check } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { createNoteAction } from "@/app/actions/notes";

// Note rapide directement sur l'accueil : on tape, on envoie, c'est rangé
// dans Notes (titre et #tags déduits du texte). Zéro écran à ouvrir.
export default function QuickNote({ notesHref }: { notesHref: string }) {
  const t = useT();
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  // Instantané : le champ se vide et « Noté » s'affiche tout de suite ; en
  // cas d'erreur le texte revient avec le message.
  function save() {
    const v = text.trim();
    if (!v) return;
    setText("");
    setError(null);
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
    start(async () => {
      const res = await createNoteAction({ text: v }).catch(() => ({ error: "Connexion perdue, réessaie." }));
      if (res.error) {
        setSaved(false);
        setText((cur) => cur || v);
        setError(t(res.error));
      }
    });
  }

  return (
    <div className="ep-card" style={{ padding: "10px 10px 10px 14px", display: "flex", alignItems: "center", gap: 10 }}>
      <Link href={notesHref} aria-label={t("Mes notes")} style={{ display: "flex", color: "#F06060", flexShrink: 0 }}>
        <NotebookPen size={17} />
      </Link>
      <input
        value={text}
        onChange={(e) => { setText(e.target.value); setSaved(false); }}
        onKeyDown={(e) => { if (e.key === "Enter") save(); }}
        placeholder={saved ? t("Noté ✓") : t("Note rapide, une idée, une tâche...")}
        aria-label={t("Note rapide")}
        style={{ flex: 1, minWidth: 0, background: "none", border: "none", outline: "none", color: "var(--ep-ink)", fontSize: 14.5, height: 36 }}
      />
      <button
        type="button"
        onClick={save}
        disabled={!text.trim()}
        aria-label={t("Enregistrer la note")}
        style={{ width: 34, height: 34, flexShrink: 0, borderRadius: 999, border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", background: text.trim() ? "var(--ep-accent)" : "rgba(var(--ep-ink-rgb),0.06)", color: text.trim() ? "var(--ep-on-accent)" : "var(--ep-muted)", transition: "background 0.15s" }}
      >
        {saved ? <Check size={16} /> : <ArrowUp size={16} />}
      </button>
      {error && <span role="alert" style={{ position: "absolute", fontSize: 11, color: "#fca5a5" }}>{error}</span>}
    </div>
  );
}
