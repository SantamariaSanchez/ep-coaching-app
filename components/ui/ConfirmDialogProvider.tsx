"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { confirmWording } from "@/lib/confirm-label";

// Remplace confirm() natif du navigateur (2026-09-08) : plus de 15 endroits
// dans l'appli (supprimer une photo, un post, un plan, annuler une séance,
// supprimer une section de formation...) affichaient une popup système grise,
// bloquante, qui casse totalement l'identité visuelle rouge sombre de
// l'appli — précisément pour les actions les plus destructrices, celles où
// une confirmation soignée compte le plus. Même API que confirm() natif
// (une promesse qui résout à true/false) pour que chaque appelant n'ait
// qu'à passer par useConfirm() + await plutôt que réécrire sa propre
// logique de dialogue.

export interface ConfirmOptions {
  /** Bouton de confirmation en rouge. Par défaut, déduit du verbe de la question (lib/confirm-label.ts). */
  danger?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
}

type ConfirmFn = (message: string, options?: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/** À appeler à la place de confirm() natif : mêmes await/booléen en retour. */
export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    // Filet de secours plutôt qu'un crash si jamais un composant est rendu
    // hors de RootLayout (tests, storybook futur...) : mieux vaut retomber
    // sur le comportement natif que casser l'action pour de bon.
    return async (message: string) => (typeof window !== "undefined" ? window.confirm(message) : false);
  }
  return ctx;
}

// Petit message en bas de l'écran (23/12/2026) : dit ce qui vient de se passer
// sans bloquer, avec une action pour revenir en arrière (« Annuler »). Sert
// aux gestes réversibles, là où une question avant chaque clic fatigue.
export interface ToastOptions {
  actionLabel?: string;
  onAction?: () => void;
  /** Message d'erreur : liseré rouge, lu tout de suite par un lecteur d'écran. */
  error?: boolean;
  /** Reste jusqu'au toucher : la personne est partie dans une autre appli et revient. */
  stay?: boolean;
}
type ToastFn = (message: string, options?: ToastOptions) => void;
const ToastContext = createContext<ToastFn>(() => {});
export const useToast = (): ToastFn => useContext(ToastContext);

const TOAST_MS = 8000;

interface PendingConfirm {
  message: string;
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

export default function ConfirmDialogProvider({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const [toast, setToast] = useState<{ id: number; message: string; options: ToastOptions } | null>(null);
  const toastId = useRef(0);
  const showToast = useCallback<ToastFn>((message, options = {}) => {
    toastId.current += 1;
    setToast({ id: toastId.current, message, options });
  }, []);
  useEffect(() => {
    if (!toast || toast.options.stay) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const confirm = useCallback<ConfirmFn>((message, options = {}) => {
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setPending({ message, options, resolve });
    });
  }, []);

  function settle(value: boolean) {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setPending(null);
  }

  useEffect(() => {
    if (!pending) return;
    // Seulement Escape ici, jamais Enter : le bouton Annuler reçoit le focus
    // à l'ouverture (autoFocus plus bas), donc Enter agit déjà nativement
    // dessus (annule). Intercepter Enter globalement pour confirmer
    // court-circuiterait ce focus et confirmerait l'action destructrice
    // même quand Annuler est visuellement et sémantiquement le bouton actif
    // — l'exact inverse de ce qu'un clavier attend ici.
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") settle(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pending]);

  const wording = pending ? confirmWording(pending.message) : null;

  return (
    <ConfirmContext.Provider value={confirm}>
      <ToastContext.Provider value={showToast}>{children}</ToastContext.Provider>
      {toast && (
        <div className="ep-toast fixed inset-x-0 z-[998] flex justify-center px-4 pointer-events-none bottom-[calc(88px+env(safe-area-inset-bottom,0px))] md:bottom-6">
          <div
            key={toast.id}
            role={toast.options.error ? "alert" : "status"}
            className="ep-sheet-in pointer-events-auto flex items-center gap-2 w-full max-w-md rounded-2xl bg-(--ep-s2) pl-4 pr-1.5 py-1.5 shadow-2xl"
            style={{ border: `1px solid ${toast.options.error ? "var(--ep-bad)" : "rgba(var(--ep-ink-rgb),0.16)"}` }}
          >
            <p className="flex-1 min-w-0 text-[13.5px] font-semibold leading-snug text-(--ep-ink) py-2">{toast.message}</p>
            {toast.options.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.options.onAction?.();
                  setToast(null);
                }}
                className="flex-shrink-0 min-h-11 px-3.5 rounded-xl text-[13.5px] font-semibold text-(--ep-accent-hi2)"
              >
                {toast.options.actionLabel ?? t("Annuler")}
              </button>
            )}
            {(!toast.options.onAction || toast.options.stay) && (
              <button type="button" onClick={() => setToast(null)} aria-label={t("Fermer")} className="flex-shrink-0 w-11 h-11 inline-flex items-center justify-center text-(--ep-muted)">
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      )}
      {pending && wording && (
        <div className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-(--ep-shade)/70 ep-fade-in" onClick={() => settle(false)} />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-describedby="ep-confirm-message"
            className="relative w-full sm:max-w-sm bg-(--ep-s2) rounded-t-[22px] sm:rounded-[20px] z-10 px-5 pt-6 ep-sheet-in"
            style={{ border: "1px solid rgba(var(--ep-ink-rgb),0.1)", paddingBottom: "calc(16px + env(safe-area-inset-bottom,0px))" }}
          >
            <p id="ep-confirm-message" className="m-0 mb-6 text-[16px] font-semibold text-(--ep-ink) leading-snug whitespace-pre-line">
              {pending.message}
            </p>
            {/* L'action d'abord, « Annuler » dessous et à l'écart : le pouce ne
                tombe pas sur la suppression en visant la sortie. */}
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => settle(true)}
                className="w-full min-h-12 px-4 rounded-full text-[15px] font-semibold"
                style={
                  !(pending.options.danger ?? wording.danger)
                    ? { background: "var(--ep-accent)", color: "var(--ep-on-accent)" }
                    : { background: "var(--ep-bad)", color: "var(--ep-page)" }
                }
              >
                {pending.options.confirmLabel ?? t(wording.confirm)}
              </button>
              <button
                type="button"
                onClick={() => settle(false)}
                autoFocus
                className="w-full min-h-12 px-4 rounded-full text-[15px] font-semibold text-(--ep-ink)"
                style={{ background: "rgba(var(--ep-ink-rgb),0.07)" }}
              >
                {pending.options.cancelLabel ?? t(wording.cancel)}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
