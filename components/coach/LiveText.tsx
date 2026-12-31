"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";

const WAIT = 900;

/**
 * Un texte qu'on modifie en écrivant dedans, comme une page Notion : ni crayon,
 * ni « Enregistrer ». Il part tout seul quand on s'arrête ou quand on sort.
 */
export default function LiveText({ value, onSave, onDone, label, className = "", autoFocus }: {
  value: string;
  onSave: (text: string) => Promise<string | null>;
  onDone?: () => void;
  label: string;
  className?: string;
  autoFocus?: boolean;
}) {
  const t = useT();
  const [text, setText] = useState(value);
  const [state, setState] = useState<"calme" | "attente" | "ok" | string>("calme");
  const box = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const live = useRef({ text: value, saved: value, onSave });
  useEffect(() => { live.current.onSave = onSave; });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  async function flush() {
    clearTimeout(timer.current);
    const now = live.current.text;
    if (now === live.current.saved) return;
    const before = live.current.saved;
    live.current.saved = now;
    const error = await live.current.onSave(now);
    if (error) live.current.saved = before;
    setState(error ?? "ok");
  }
  const last = useRef(flush);
  useEffect(() => { last.current = flush; });
  // La fiche se ferme pendant qu'on écrit : rien ne se perd.
  useEffect(() => () => { void last.current(); }, []);

  return (
    <div className="ep-live" data-kind={className || undefined}>
      <textarea
        ref={box}
        value={text}
        autoFocus={autoFocus}
        aria-label={label}
        rows={3}
        onChange={(e) => {
          setText(e.target.value);
          live.current.text = e.target.value;
          setState("attente");
          clearTimeout(timer.current);
          timer.current = setTimeout(() => void flush(), WAIT);
        }}
        onBlur={() => { void flush(); onDone?.(); }}
      />
      <small role="status">{state === "ok" ? t("Enregistré") : state === "calme" || state === "attente" ? "" : t(state)}</small>
    </div>
  );
}
