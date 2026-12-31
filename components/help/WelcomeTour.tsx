"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Sheet from "@/components/ui/Sheet";
import { useT } from "@/components/i18n/I18nProvider";
import { tourFor, type HelpSpace } from "@/lib/help-content";

// Visite d'accueil : quelques fiches au premier lancement, puis plus jamais
// (sauf « Revoir la visite » dans Aide). Mémorisé sur l'appareil.

const KEY_BASE = "ep-tour-done-v1";

export function restartTour() {
  window.dispatchEvent(new Event("ep:open-tour"));
}

export default function WelcomeTour() {
  const t = useT();
  const pathname = usePathname();
  const space: HelpSpace = pathname.startsWith("/equipe") ? "staff" : pathname.startsWith("/dashboard/coach") ? "coach" : "client";
  const [at, setAt] = useState<number | null>(null);

  useEffect(() => {
    let seen = true;
    try { seen = localStorage.getItem(`${KEY_BASE}-${space}`) === "1"; } catch { /* stockage bloqué : on ne la montre pas toute seule */ }
    const show = () => setAt(0);
    // Pas pendant un parcours d'accueil ou un questionnaire déjà ouvert.
    const timer = !seen && !/onboarding|mon-appli|contrat|verifier/.test(window.location.pathname) ? setTimeout(show, 1200) : null;
    window.addEventListener("ep:open-tour", show);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("ep:open-tour", show);
    };
  }, [space]);

  if (at === null) return null;
  const steps = tourFor(space);
  const step = steps[Math.min(at, steps.length - 1)];
  const last = at >= steps.length - 1;

  function close() {
    try { localStorage.setItem(`${KEY_BASE}-${space}`, "1"); } catch { /* navigation privée */ }
    setAt(null);
  }

  return (
    <Sheet
      label={t("Découvrir l'appli")}
      onClose={close}
      footer={
        <div className="ep-tour-foot">
          {step.href && <Link href={step.href} onClick={close} className="ep-btn-secondary">{t(step.cta ?? "Voir")}</Link>}
          <button type="button" className="ep-btn-primary" onClick={() => (last ? close() : setAt(at + 1))}>{t(last ? "J'ai compris" : "Suivant")}</button>
        </div>
      }
    >
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t(step.title)}</h2>
      <p className="ep-tour-text">{t(step.body)}</p>
      <div className="ep-tour-dots" role="img" aria-label={`${at + 1} / ${steps.length}`}>{steps.map((s, i) => <i key={s.title} data-on={i === at || undefined} />)}</div>
    </Sheet>
  );
}
