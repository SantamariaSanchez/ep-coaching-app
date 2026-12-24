"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useState } from "react";
import { Smartphone, X, MoreVertical, Share, Download } from "lucide-react";

const DISMISS_KEY = "ep-install-hint-dismissed";

type Platform = "ios" | "android" | "desktop" | null;

// Chrome/Edge exposent cet évènement pour déclencher le VRAI prompt
// d'installation natif du navigateur — pas de type officiel dans le DOM lib.
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function detectPlatform(): Platform {
  if (typeof window === "undefined") return null;
  const ua = window.navigator.userAgent;
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (isStandalone) return null;
  // Déjà dans l'appli native (App Store / Play Store) : rien à installer.
  if ((window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()) return null;
  if (!/Mobi|Android|iPhone|iPad|iPod/.test(ua)) return null;
  if (/iPad|iPhone|iPod/.test(ua)) return "ios";
  return "android";
}

// Mini tuto discret pour installer la PWA — beaucoup de visiteurs n'ont
// qu'un lien dans le navigateur et ne savent pas qu'ils peuvent l'ajouter
// à l'écran d'accueil. Sur Android/Chrome, on déclenche maintenant le vrai
// prompt natif du navigateur (un tap, pas de manip) via beforeinstallprompt ;
// iOS Safari n'expose pas cette API (limite de la plateforme, pas de
// l'appli), donc les 3 étapes manuelles restent le seul chemin possible là-bas.
export default function InstallAppHint() {
  const t = useT();
  const [platform, setPlatform] = useState<Platform>(null);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlatform(detectPlatform());
    setDismissed(localStorage.getItem(DISMISS_KEY) === "1");

    function onBeforeInstallPrompt(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Ordinateur (Chrome, Edge) : le navigateur propose l'installation, on la
      // rend disponible discrètement sans toucher aux appareils déjà gérés.
      setPlatform((p) => p ?? (window.matchMedia("(display-mode: standalone)").matches ? null : "desktop"));
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  }, []);

  // MASTERCLASS.md Axe C (suite) : le fond se fermait déjà au clic, rien
  // au clavier avant ça.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!platform || dismissed) return null;

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  }

  async function handleClick() {
    if (!deferredPrompt) {
      setOpen((v) => !v);
      return;
    }
    // Prompt natif disponible : un tap suffit, pas besoin des 3 étapes
    // manuelles. Le navigateur ne réémettra beforeinstallprompt qu'après un
    // nouveau refus, donc on nettoie l'état dans tous les cas.
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (outcome === "accepted") dismiss();
  }

  return (
    <div className="flex justify-center">
      <button
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-(--ep-muted) hover:text-(--ep-ink)/80 transition-colors min-h-11"
      >
        {deferredPrompt ? <Download size={11} strokeWidth={1.8} /> : <Smartphone size={11} strokeWidth={1.8} />}
        {platform === "desktop" ? t("Installer l'appli sur ton ordinateur") : t("Installer l'appli sur ton téléphone")}
      </button>

      {open && (
        <div className="ep-modal-overlay fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-(--ep-shade)/60 p-4" onClick={() => setOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="ep-modal-panel bg-(--ep-s1) border border-(--ep-line)/25 rounded-2xl p-5 max-w-xs w-full relative"
          >
            <button
              onClick={() => setOpen(false)}
              aria-label={t("Fermer")}
              className="absolute top-3 right-3 text-(--ep-muted) hover:text-(--ep-ink)/60"
            >
              <X size={14} />
            </button>
            <p className="text-sm font-semibold text-(--ep-ink) mb-3 pr-6">
              {t("Installer EP Coaching")}
            </p>

            {platform === "android" ? (
              <ol className="space-y-2.5 text-xs text-(--ep-ink)/65">
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-(--ep-accent)">1.</span>
                  {t("Ouvre ce lien dans Chrome (colle l'adresse si besoin)")}
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-(--ep-accent)">2.</span>
                  {t("Touche les")}{" "}<MoreVertical size={12} className="inline -mt-0.5" />{" "}{t("trois petits points en haut à droite")}
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-(--ep-accent)">3.</span>
                  {t("Touche")}{" "}<span className="font-semibold text-(--ep-ink)">{t("« Installer l'application »")}</span>{" "}{t("(ou « Ajouter à l'écran d'accueil »)")}
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-(--ep-ink)/65">
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-(--ep-accent)">1.</span>
                  {t("Ouvre ce lien dans Safari")}
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-(--ep-accent)">2.</span>
                  {t("Touche")}{" "}<Share size={12} className="inline -mt-0.5" />{" "}{t("le bouton Partager en bas")}
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-(--ep-accent)">3.</span>
                  {t("Touche")}{" "}<span className="font-semibold text-(--ep-ink)">{t("« Sur l'écran d'accueil »")}</span>
                </li>
              </ol>
            )}

            <button
              onClick={dismiss}
              className="mt-4 text-[11px] font-semibold text-(--ep-muted) hover:text-(--ep-ink)/50"
            >
              {t("Ne plus afficher")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
