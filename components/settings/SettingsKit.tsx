"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, type LucideIcon } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";

// Les réglages, comme sur un téléphone (24/12/2026) : une ligne par réglage,
// sa valeur à droite. On touche, on choisit, c'est enregistré.

type Row = { icon: LucideIcon; title: string; hint?: string };

export function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <>
      {title && <div className="ep-sec-head"><h2>{title}</h2></div>}
      <div className="ep-group ep-settings">{children}</div>
    </>
  );
}

export const Note = ({ children }: { children: React.ReactNode }) => <p className="ep-set-note">{children}</p>;

function Body({ icon: Icon, title, hint }: Row) {
  return (
    <>
      <Icon size={21} strokeWidth={1.8} aria-hidden />
      <span className="ep-group-text"><strong>{title}</strong>{hint && <small>{hint}</small>}</span>
    </>
  );
}

/** Oui ou non : toute la ligne se touche. */
export function SwitchRow({ on, onChange, disabled, ...row }: Row & { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={row.title} disabled={disabled} onClick={() => { navigator.vibrate?.(6); onChange(!on); }} className="ep-group-row">
      <Body {...row} />
      <span className="ep-switch" data-on={on || undefined} aria-hidden><i /></span>
    </button>
  );
}

export function ActionRow({ onClick, side, danger, disabled, ...row }: Row & { onClick: () => void; side?: React.ReactNode; danger?: boolean; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="ep-group-row" data-danger={danger || undefined}>
      <Body {...row} />
      {side && <span className="ep-group-side">{side}</span>}
    </button>
  );
}

export function LinkRow({ href, side, download, ...row }: Row & { href: string; side?: string; download?: boolean }) {
  const inner = <><Body {...row} />{side && <span className="ep-group-side">{side}</span>}<ChevronRight size={18} className="ep-tile-chev" aria-hidden /></>;
  return download ? <a href={href} className="ep-group-row">{inner}</a> : <Link href={href} className="ep-group-row">{inner}</Link>;
}

/** La valeur à droite. On touche, la liste monte. `multi` : plusieurs réponses. */
export function PickRow<T extends string | number>({ options, value, values, onChange, side, ...row }: Row & {
  options: { value: T; label: string }[];
  value?: T;
  values?: T[];
  onChange: (v: T) => void;
  side?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const picked = values ?? (value === undefined ? [] : [value]);
  const on = options.filter((o) => picked.includes(o.value));
  return (
    <>
      <ActionRow {...row} onClick={() => setOpen(true)} side={side ?? (on.length > 1 ? String(on.length) : on[0] ? t(on[0].label) : "")} />
      {open && (
        <Sheet label={row.title} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title" style={{ marginBottom: 14, paddingRight: 52 }}>{row.title}</h2>
          <div className="ep-picks" role={values ? "group" : "radiogroup"} aria-label={row.title}>
            {options.map((o) => {
              const yes = picked.includes(o.value);
              return (
                <button key={String(o.value)} type="button" role={values ? "checkbox" : "radio"} aria-checked={yes} onClick={() => { navigator.vibrate?.(6); onChange(o.value); if (!values) setOpen(false); }}>
                  <span>{t(o.label)}</span>
                  {yes && <Check size={20} strokeWidth={2.6} aria-hidden />}
                </button>
              );
            })}
          </div>
        </Sheet>
      )}
    </>
  );
}

/** Un texte à saisir (lien, code) : la fiche s'ouvre avec le champ prêt. */
export function TextRow({ value, placeholder, onSave, side, action = "Enregistrer", type = "text", ...row }: Row & {
  value: string;
  placeholder: string;
  /** Renvoie un message d'erreur, ou rien quand c'est enregistré. */
  onSave: (v: string) => Promise<string | undefined>;
  side?: string;
  action?: string;
  type?: "text" | "url" | "email" | "tel";
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(value);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const problem = await onSave(text.trim());
    setBusy(false);
    setError(problem);
    if (!problem) setOpen(false);
  }
  return (
    <>
      <ActionRow {...row} hint={undefined} side={side ?? value} onClick={() => { setText(value); setError(undefined); setOpen(true); }} />
      {open && (
        <Sheet label={row.title} onClose={() => setOpen(false)}>
          <form onSubmit={(e) => void save(e)} className="ep-form" style={{ gap: 14 }}>
            <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{row.title}</h2>
            {row.hint && <p className="ep-sheet-sub" style={{ margin: 0 }}>{row.hint}</p>}
            <input className="ep-input" type={type} autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={row.title} />
            {error && <p role="alert" className="ep-set-note" data-tone="bad" style={{ padding: 0 }}>{t(error)}</p>}
            <button type="submit" className="ep-btn-primary" disabled={busy}>{t(action)}</button>
          </form>
        </Sheet>
      )}
    </>
  );
}
