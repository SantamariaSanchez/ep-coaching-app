"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";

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
  /** Bouton de confirmation en rouge (par défaut, la quasi-totalité des cas sont des suppressions). */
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
    if (!toast) return;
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

  return (
    <ConfirmContext.Provider value={confirm}>
      <ToastContext.Provider value={showToast}>{children}</ToastContext.Provider>
      {toast && (
        <div className="fixed inset-x-0 z-[998] flex justify-center px-4 pointer-events-none bottom-[calc(88px+env(safe-area-inset-bottom,0px))] md:bottom-6">
          <div
            key={toast.id}
            role={toast.options.error ? "alert" : "status"}
            className="pointer-events-auto flex items-center gap-2 w-full max-w-md rounded-2xl bg-(--ep-s2) pl-4 pr-1.5 py-1.5 shadow-2xl"
            style={{ border: `1px solid ${toast.options.error ? "var(--ep-bad)" : "rgba(var(--ep-ink-rgb),0.16)"}` }}
          >
            <p className="flex-1 min-w-0 text-[13.5px] font-semibold leading-snug text-(--ep-ink) py-2">{toast.message}</p>
            {toast.options.onAction ? (
              <button
                type="button"
                onClick={() => {
                  toast.options.onAction?.();
                  setToast(null);
                }}
                className="flex-shrink-0 min-h-11 px-3.5 rounded-xl text-[13.5px] font-extrabold text-(--ep-accent-hi2)"
              >
                {toast.options.actionLabel ?? t("Annuler")}
              </button>
            ) : (
              <button type="button" onClick={() => setToast(null)} aria-label={t("Fermer")} className="flex-shrink-0 w-11 h-11 inline-flex items-center justify-center text-(--ep-ink)/50">
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      )}
      {pending && (
        <div className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-(--ep-shade)/75 backdrop-blur-sm" onClick={() => settle(false)} />
          <div className="relative w-full sm:max-w-sm bg-(--ep-s2) border border-(--ep-line)/40 rounded-t-2xl sm:rounded-2xl z-10 p-5">
            <div className="flex items-start gap-3 mb-5">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                style={{
                  background: pending.options.danger === false ? "rgba(var(--ep-accent-rgb),0.08)" : "rgba(var(--ep-accent-rgb),0.12)",
                  border: "1px solid rgba(var(--ep-accent-rgb),0.3)",
                }}
              >
                <AlertTriangle size={16} className="text-(--ep-accent)" />
              </div>
              <p className="text-[13.5px] text-(--ep-strong) leading-relaxed pt-1.5">{pending.message}</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => settle(false)}
                autoFocus
                className="flex-1 py-3 text-xs font-black uppercase tracking-widest text-(--ep-ink)/50 hover:text-(--ep-strong) transition-colors"
              >
                {pending.options.cancelLabel ?? t("Annuler")}
              </button>
              <button
                onClick={() => settle(true)}
                className="flex-1 py-3 text-xs font-black uppercase tracking-widest bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent) rounded-xl transition-colors"
              >
                {pending.options.confirmLabel ?? t("Confirmer")}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
