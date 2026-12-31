"use client";

import { useState } from "react";
import { ArrowRight, Check, MoreHorizontal, Plus } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { callSteps } from "@/lib/script-book";
import type { ScriptBookApi } from "@/components/coach/useScriptBook";
import type { CallScript as Script } from "@/lib/call-scripts";

/**
 * Un script d'appel : une étape à la fois au téléphone, tout le script sous les
 * yeux sur ordinateur. Le rond coche ce qui est posé, le
 * texte ouvre à quoi sert la question. À garder sous les yeux pendant l'appel.
 */
export default function CallScript({ script, book }: { script: Script; book: ScriptBookApi }) {
  const t = useT();
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const steps = callSteps(book.book, script);
  const next = steps[at + 1];

  const toggle = (id: string) => setDone((d) => { const n = new Set(d); if (!n.delete(id)) n.add(id); return n; });
  return (
    <div className="ep-call">
      <p className="ep-call-goal"><b>{script.minutes} min</b>{t(script.goal)}</p>
      <div className="ep-call-steps" role="tablist">
        {steps.map((s, i) => {
          const n = s.lines.filter((q) => done.has(q.id + s.id)).length;
          return (
            <button key={s.id} type="button" role="tab" aria-selected={i === at} onClick={() => { setAt(i); setOpen(null); }}>
              {t(s.label)}{n > 0 && n === s.lines.length && <Check size={14} strokeWidth={2.6} aria-hidden />}
            </button>
          );
        })}
      </div>
      <div className="ep-call-cols">
        {steps.map((s, i) => {
          const key = `${script.id}:${s.id}`;
          return (
            <section key={s.id} data-now={i === at || undefined}>
              <h3>{t(s.label)}</h3>
              <ul>
                {s.lines.map((q) => {
                  const id = q.id + s.id;
                  const on = done.has(id), why = q.why && open === id;
                  const { onContextMenu, ...hold } = book.holdLine({ key, lines: s.lines, line: q });
                  return (
                    <li key={q.id} data-on={on || undefined} {...hold} onContextMenu={onContextMenu}>
                      <button type="button" className="ep-call-tick" role="checkbox" aria-checked={on} aria-label={t("Posée")} onClick={() => toggle(id)}><Check size={16} strokeWidth={2.6} aria-hidden /></button>
                      <button type="button" className="ep-call-q" aria-expanded={q.why ? !!why : undefined} onClick={() => setOpen(open === id ? null : id)}>
                        {q.says && <em>« {q.says} »</em>}
                        <span>{q.text}</span>
                        {why && <small>{q.why}</small>}
                      </button>
                      {!book.readOnly && <button type="button" className="ep-line-more" onClick={onContextMenu} aria-label={t("Modifier, déplacer, supprimer")} title={t("Modifier, déplacer, supprimer")}><MoreHorizontal size={19} aria-hidden /></button>}
                    </li>
                  );
                })}
              </ul>
              {!book.readOnly && (
                <div className="ep-chips">
                  <button type="button" className="ep-chip" onClick={() => book.add(key, s.lines)}><Plus size={16} aria-hidden /> {t("Ajouter")}</button>
                  {book.reset(key)}
                </div>
              )}
            </section>
          );
        })}
      </div>
      {next && <button type="button" className="ep-call-next" onClick={() => { setAt(at + 1); setOpen(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{t(next.label)}<ArrowRight size={18} aria-hidden /></button>}
    </div>
  );
}
