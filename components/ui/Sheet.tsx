"use client";

import { lockScroll } from "@/lib/scroll-lock";
import { useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useDragToClose } from "@/components/ui/glass";
import { useT } from "@/components/i18n/I18nProvider";

// Fiche qui monte du bas (téléphone) ou s'ouvre au centre (ordinateur) : une
// recette, un exercice. Un glissé vers le bas, Échap, le fond ou la croix la ferment, et le focus
// revient là où il était.
export default function Sheet({ label, onClose, children, footer, top }: {
  label: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Recherche et filtres : restent en haut, la liste défile dessous. */
  top?: React.ReactNode;
  /** Bouton principal, toujours visible en bas de la fiche. */
  footer?: React.ReactNode;
}) {
  const t = useT();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useDragToClose(panel, useCallback(() => close.current(), []));

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const unlock = lockScroll();
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { close.current(); return; }
      if (e.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), textarea, video[controls], [tabindex="0"]')];
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      unlock();
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div className="ep-sheet ep-fade-in" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} data-no-swipe>
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className="ep-sheet-panel ep-sheet-in" data-tall={top ? "" : undefined}>
        <button type="button" onClick={onClose} aria-label={t("Fermer")} className="ep-sheet-close"><X size={20} aria-hidden /></button>
        <span className="ep-sheet-grip" aria-hidden />
        {top && <div className="ep-sheet-top">{top}</div>}
        <div className="ep-sheet-body" data-under={top ? "" : undefined}>{children}</div>
        {footer && <div className="ep-sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
