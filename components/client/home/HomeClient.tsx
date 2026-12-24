"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NotebookPen, Search } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useStartSession } from "@/hooks/useStartSession";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { isAtGym } from "@/lib/gym";
import type { HomeSession } from "@/lib/client-home";

// Petits morceaux interactifs de l'accueil « Aujourd'hui » (le reste est
// rendu côté serveur, components/client/home/HomeToday.tsx).

/**
 * Note rapide et recherche, dans la ligne du titre de l'accueil : la nav ne
 * pose plus sa petite ligne d'icônes au-dessus (DashboardNav,
 * PAGES_WITH_OWN_TOOLS), plus de 46 px perdus en haut de l'écran.
 */
export function HomeHeaderTools({ base = "/dashboard/client", children }: { base?: string; children?: React.ReactNode }) {
  const t = useT();
  const style: React.CSSProperties = { width: 44, height: 44, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" };
  return (
    <div className="flex items-center" style={{ gap: 2, flexShrink: 0 }}>
      {children}
      <Link prefetch={false} href={`${base}/notes?capture=1`} aria-label={t("Note rapide")} title={t("Note rapide")} className="ep-btn-icon md:!hidden" style={style}>
        <NotebookPen size={23} strokeWidth={1.8} style={{ color: "var(--ep-ink)" }} />
      </Link>
      <button type="button" onClick={() => window.dispatchEvent(new Event("ep:open-search"))} aria-label={t("Rechercher")} title={t("Rechercher")} className="ep-btn-icon md:!hidden" style={style}>
        <Search size={23} strokeWidth={1.8} style={{ color: "var(--ep-ink)" }} />
      </button>
    </div>
  );
}

/** Démarrer ou reprendre la séance du jour du programme. */
export function HomeStartSession({ session, base = "/dashboard/client/logbook" }: { session: HomeSession; base?: string }) {
  const t = useT();
  const { start, loading, error } = useStartSession(base);
  const resume = session.state === "resume";
  const toast = useToast();
  const begin = () => start({ dayLabel: session.dayLabel, programId: session.programId, muscleGroups: session.muscleGroups });
  const go = useRef(begin);
  useEffect(() => { go.current = begin; });

  // À la salle (position gardée sur le téléphone, lib/gym.ts) : la séance se
  // propose d'elle-même, une fois par ouverture de l'appli.
  useEffect(() => {
    let gone = false;
    if (sessionStorage.getItem("ep-salle-vu")) return;
    isAtGym().then((here) => {
      if (!here || gone) return;
      sessionStorage.setItem("ep-salle-vu", "1");
      toast(t("T'es à la salle"), { actionLabel: t(resume ? "Reprendre" : "Démarrer"), onAction: () => go.current() });
    });
    return () => { gone = true; };
  }, [toast, t, resume]);

  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <button
        type="button"
        disabled={loading}
        onClick={begin}
        className="ep-hero-btn"
      >
        {loading && <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />}
        {loading ? t("Ouverture…") : resume ? t("Reprendre") : t("Démarrer")}
      </button>
      {error && <p role="alert" style={{ margin: "8px 0 0", fontSize: 13, fontWeight: 600 }}>{t(error)}</p>}
    </div>
  );
}

/**
 * L'accueil dépend de l'heure (bloc en cours, prochain repas) : quand
 * l'appli revient au premier plan après un moment, il se recalcule.
 */
export function HomeAutoRefresh({ afterMinutes = 5 }: { afterMinutes?: number }) {
  const router = useRouter();
  const hiddenAt = useRef<number | null>(null);
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") hiddenAt.current = Date.now();
      else if (hiddenAt.current && Date.now() - hiddenAt.current > afterMinutes * 60000) router.refresh();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [router, afterMinutes]);
  return null;
}
