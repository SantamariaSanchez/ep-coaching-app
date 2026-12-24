"use client";

import { useState } from "react";
import { ArrowRight, Check, Copy, RotateCcw } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import type { CallQuestion, CallScript as Script } from "@/lib/call-scripts";

/**
 * Un script d'appel : une étape à la fois au téléphone, tout le script sous les
 * yeux sur ordinateur. Le rond coche ce qui est posé, le
 * texte ouvre à quoi sert la question. À garder sous les yeux pendant l'appel.
 */
export default function CallScript({ script }: { script: Script }) {
  const t = useT();
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const next = script.steps[at + 1];

  const toggle = (id: string) => setDone((d) => { const n = new Set(d); if (!n.delete(id)) n.add(id); return n; });
  const [hold, holdMenu] = useHoldMenu<CallQuestion>((q) => ({
    title: q.says ?? t(script.label),
    actions: [
      { label: "Copier", icon: Copy, run: () => void navigator.clipboard?.writeText(q.text).catch(() => {}) },
      { label: "Tout décocher", icon: RotateCcw, run: () => setDone(new Set()) },
    ],
  }));

  return (
    <div className="ep-call">
      <p className="ep-call-goal"><b>{script.minutes} min</b>{t(script.goal)}</p>
      <div className="ep-call-steps" role="tablist">
        {script.steps.map((s, i) => {
          const n = s.questions.filter((q) => done.has(q.text)).length;
          return (
            <button key={s.id} type="button" role="tab" aria-selected={i === at} onClick={() => { setAt(i); setOpen(null); }}>
              {t(s.label)}{n > 0 && n === s.questions.length && <Check size={14} strokeWidth={2.6} aria-hidden />}
            </button>
          );
        })}
      </div>
      <div className="ep-call-cols">
        {script.steps.map((s, i) => (
          <section key={s.id} data-now={i === at || undefined}>
            <h3>{t(s.label)}</h3>
            <ul>
              {s.questions.map((q) => {
                const on = done.has(q.text), why = q.why && open === q.text;
                return (
                  <li key={q.text} data-on={on || undefined} {...hold(q)}>
                    <button type="button" className="ep-call-tick" role="checkbox" aria-checked={on} aria-label={t("Posée")} onClick={() => toggle(q.text)}><Check size={16} strokeWidth={2.6} aria-hidden /></button>
                    <button type="button" className="ep-call-q" aria-expanded={q.why ? !!why : undefined} onClick={() => setOpen(open === q.text ? null : q.text)}>
                      {q.says && <em>« {q.says} »</em>}
                      <span>{q.text}</span>
                      {why && <small>{q.why}</small>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {next && <button type="button" className="ep-call-next" onClick={() => { setAt(at + 1); setOpen(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{t(next.label)}<ArrowRight size={18} aria-hidden /></button>}
      {holdMenu}
    </div>
  );
}
