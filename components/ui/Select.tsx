"use client";

import { Children, Fragment, isValidElement, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";

// Menu de choix de l'appli (23/12/2026). Un <select> natif ouvre la liste
// grise du téléphone, plein écran, avec des ronds radio : hors de l'appli.
// Celui-ci s'écrit pareil (<Select value onChange><option/></Select>) et ouvre
// une feuille en bas sur mobile, une fenêtre courte sur ordinateur.
// Reste natif : la grille de SessionSheet, pilotée au clavier.

type ChangeLike = { target: { value: string }; currentTarget: { value: string } };

export interface SelectProps {
  value?: string | number | null;
  defaultValue?: string | number;
  onChange?: (e: ChangeLike) => void;
  children?: React.ReactNode;
  /** Envoyé avec le formulaire, comme un select natif. */
  name?: string;
  id?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

export interface SelectOption {
  value: string;
  label: string;
  disabled: boolean;
  group: string | null;
}

function textOf(node: React.ReactNode): string {
  return Children.toArray(node)
    .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : isValidElement<{ children?: React.ReactNode }>(c) ? textOf(c.props.children) : ""))
    .join("");
}

/** Lit les <option>, <optgroup> et fragments passés en enfants. */
export function readOptions(children: React.ReactNode, group: string | null = null, groupDisabled = false): SelectOption[] {
  return Children.toArray(children).flatMap((c): SelectOption[] => {
    if (!isValidElement<{ value?: string | number; label?: string; disabled?: boolean; hidden?: boolean; children?: React.ReactNode }>(c)) return [];
    if (c.type === Fragment) return readOptions(c.props.children, group, groupDisabled);
    if (c.type === "optgroup") return readOptions(c.props.children, c.props.label ?? null, !!c.props.disabled);
    if (c.type !== "option" || c.props.hidden) return [];
    const label = textOf(c.props.children) || (c.props.label ?? "");
    return [{ value: String(c.props.value ?? label), label, disabled: groupDisabled || !!c.props.disabled, group }];
  });
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const SEARCH_FROM = 12;

export default function Select({ value, defaultValue, onChange, children, name, id, disabled, autoFocus, className, style, title, ...aria }: SelectProps) {
  const t = useT();
  const options = readOptions(children);
  const [inner, setInner] = useState(defaultValue != null ? String(defaultValue) : undefined);
  // Comme un select natif : sans valeur connue, la première option est affichée.
  const wanted = value !== undefined ? String(value ?? "") : inner;
  const current = options.find((o) => o.value === wanted) ?? options[0];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const listId = useId();
  const heading = title ?? aria["aria-label"] ?? t("Choisir");
  const shown = query.trim() ? options.filter((o) => plain(o.label).includes(plain(query.trim()))) : options;

  function close() {
    setOpen(false);
    setQuery("");
    trigger.current?.focus({ preventScroll: true });
  }

  function pick(next: string) {
    close();
    if (next === current?.value) return;
    if (value === undefined) setInner(next);
    onChange?.({ target: { value: next }, currentTarget: { value: next } });
  }

  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const chosen = panel.current?.querySelector<HTMLElement>('[aria-selected="true"]') ?? panel.current?.querySelector<HTMLElement>('[role="option"]');
    chosen?.scrollIntoView({ block: "center" });
    chosen?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = before;
    };
  }, [open]);

  function onKey(e: React.KeyboardEvent) {
    // Une fenêtre parente écoute aussi Échap : ici on ne ferme que le menu.
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      return close();
    }
    if (e.key === "Tab") {
      e.preventDefault();
      return close();
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const rows = [...(panel.current?.querySelectorAll<HTMLElement>('[role="option"]:not(:disabled)') ?? [])];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const to = e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : Math.min(rows.length - 1, Math.max(0, at + (e.key === "ArrowDown" ? 1 : -1)));
    rows[to]?.focus();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        id={id}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={aria["aria-label"] ? `${aria["aria-label"]} : ${current?.label ?? ""}` : undefined}
        aria-labelledby={aria["aria-labelledby"]}
        onClick={(e) => {
          // Dans un <label>, le clic remonterait et rouvrirait le menu.
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        className={className}
        style={{ ...style, display: "inline-flex", alignItems: "center", justifyContent: "space-between", gap: 6, textAlign: "left", cursor: disabled ? "default" : "pointer" }}
      >
        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{current?.label || "\u00a0"}</span>
        <ChevronDown size={14} aria-hidden style={{ flexShrink: 0, opacity: 0.55 }} />
      </button>
      {name && <input type="hidden" name={name} value={current?.value ?? ""} disabled={disabled} />}
      {open &&
        createPortal(
          // React fait remonter les clics du portail au parent (carte, label,
          // fenêtre qui se ferme au clic dehors) : on les arrête ici.
          <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center sm:p-4" onClick={(e) => e.stopPropagation()} onKeyDown={onKey}>
            <div className="absolute inset-0 bg-(--ep-shade)/70 ep-fade-in" onClick={close} />
            <div
              ref={panel}
              className="relative w-full sm:max-w-sm flex flex-col bg-(--ep-s2) rounded-t-[22px] sm:rounded-[20px] shadow-2xl ep-sheet-in"
              style={{ maxHeight: "min(72dvh, 560px)", border: "1px solid rgba(var(--ep-ink-rgb),0.1)", paddingBottom: "env(safe-area-inset-bottom,0px)" }}
            >
              <div className="flex items-center gap-2 pl-5 pr-2 pt-2 pb-1 flex-shrink-0">
                <p className="flex-1 min-w-0 m-0 text-[15px] font-extrabold text-(--ep-ink) truncate">{heading}</p>
                <button type="button" onClick={close} aria-label={t("Fermer")} className="w-11 h-11 inline-flex items-center justify-center text-(--ep-ink)/50">
                  <X size={18} />
                </button>
              </div>
              {options.length >= SEARCH_FROM && (
                <div className="relative mx-4 mb-2 flex-shrink-0">
                  <Search size={15} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-ink)/40" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t("Rechercher")}
                    aria-label={t("Rechercher")}
                    className="w-full h-11 rounded-xl pl-9 pr-3 text-[16px] text-(--ep-ink) outline-none"
                    style={{ background: "rgba(var(--ep-ink-rgb),0.06)", border: "none" }}
                  />
                </div>
              )}
              <div id={listId} role="listbox" aria-label={heading} className="overflow-y-auto overscroll-contain px-2 pb-3">
                {shown.map((o, i) => {
                  const on = o.value === current?.value;
                  return (
                    <Fragment key={`${o.value}-${i}`}>
                      {o.group && o.group !== shown[i - 1]?.group && <p className="m-0 px-3 pt-3 pb-1 text-[12px] font-bold text-(--ep-ink)/50">{o.group}</p>}
                      <button
                        type="button"
                        role="option"
                        aria-selected={on}
                        disabled={o.disabled}
                        onClick={() => pick(o.value)}
                        className="w-full min-h-12 px-3 py-2.5 rounded-xl flex items-center gap-3 text-left text-[15px] leading-snug text-(--ep-ink) disabled:opacity-40 hover:bg-(--ep-ink)/5 focus-visible:outline-none focus-visible:bg-(--ep-ink)/8"
                        style={{ fontWeight: on ? 800 : 500, background: on ? "rgba(var(--ep-ink-rgb),0.07)" : undefined }}
                      >
                        <span className="flex-1 min-w-0">{o.label || "\u00a0"}</span>
                        {on && <Check size={18} strokeWidth={2.6} className="flex-shrink-0 text-(--ep-accent-hi2)" aria-hidden />}
                      </button>
                    </Fragment>
                  );
                })}
                {shown.length === 0 && <p className="m-0 px-3 py-6 text-center text-[14px] text-(--ep-ink)/50">{t("Rien ne correspond.")}</p>}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
