"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ChevronRight, Lock } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { computeNav } from "@/components/ui/DashboardNav";
import BackLink from "@/components/ui/BackLink";

// Cadre de l'aperçu « Voir comme mon client » : bandeau, barre d'onglets
// RÉELLE du client (calculée par la même fonction que sa vraie navigation,
// avec sa personnalisation Mon appli et son statut gratuit/coaché), bande des
// sous-rubriques de l'onglet ouvert, puis le contenu rendu inerte (rien n'est
// cliquable, rien ne part en base).

export type PreviewVue = "accueil" | "programme" | "nutrition" | "agenda" | "coach" | "plus";

const VUE_PATH: Record<PreviewVue, string> = {
  accueil: "/dashboard/client",
  programme: "/dashboard/client/program",
  nutrition: "/dashboard/client/nutrition",
  agenda: "/dashboard/client/agenda",
  coach: "/dashboard/client/messages",
  plus: "/dashboard/client/plus",
};

/** Pages du client qu'on sait montrer dans l'aperçu, par segment. */
const SEGMENT_VUE: Record<string, PreviewVue> = {
  program: "programme",
  nutrition: "nutrition",
  agenda: "agenda",
};

export default function ClientPreviewFrame({
  clientId,
  firstName,
  vue,
  isFreeTier,
  showCycle,
  hidden,
  statusLabel,
  notice,
  children,
}: {
  clientId: string;
  firstName: string;
  vue: PreviewVue;
  isFreeTier: boolean;
  showCycle: boolean;
  hidden: string[];
  statusLabel: string;
  /** Précision affichée au-dessus du contenu (ex. fiche de départ pas encore remplie). */
  notice?: string | null;
  children: React.ReactNode;
}) {
  const t = useT();
  const nav = useMemo(
    () => computeNav(VUE_PATH[vue], isFreeTier, showCycle, false, new Set(hidden)),
    [vue, isFreeTier, showCycle, hidden]
  );
  const base = `/dashboard/coach/clients/${clientId}/apercu`;
  const suiviVue: PreviewVue = hidden.includes("nutrition") ? "agenda" : "nutrition";

  function tabVue(href: string): PreviewVue {
    if (href === "/dashboard/client") return "accueil";
    if (href.endsWith("/program") || href.endsWith("/logbook")) return "programme";
    if (href.endsWith("/messages")) return "coach";
    if (href.endsWith("/plus")) return "plus";
    return suiviVue;
  }

  // Onglets « Coach » et « Profil » : leurs pages sont listées telles que le
  // client les voit (cadenas compris pour un membre gratuit).
  const subItems = nav.mobileSubItems;

  return (
    <div className="page-transition" style={{ padding: "20px 12px 48px", maxWidth: 1100, margin: "0 auto" }}>
      <BackLink fallback={`/dashboard/coach/clients/${clientId}`} label={firstName} />
      <div className="ep-sec-head" style={{ marginBottom: 14 }}>
        <h1 className="ep-h1" style={{ margin: 0 }}>{t("Ce qu'elle voit")}</h1>
        <span>{statusLabel}</span>
      </div>

      {/* Ses vrais onglets, dans son ordre et avec ses réglages. */}
      <nav aria-label={t("Onglets du client")} className="ep-seg" style={{ marginBottom: 12 }}>
        {nav.tabs.map((tab) => {
          const Icon = tab.icon;
          const active = nav.isTabActive(tab);
          return (
            <Link key={tab.href} href={`${base}?vue=${tabVue(tab.href)}`} replace scroll={false} aria-label={t(tab.label)} aria-current={active ? "page" : undefined}>
              <Icon size={19} strokeWidth={active ? 2.1 : 1.7} aria-hidden />
            </Link>
          );
        })}
      </nav>

      {/* Sous-rubriques de l'onglet ouvert, comme la bande de son téléphone. */}
      {vue !== "coach" && vue !== "plus" && subItems.some((i) => SEGMENT_VUE[i.segment]) && (
        <div className="ep-chips" style={{ marginBottom: 12 }}>
          {subItems.filter((i) => SEGMENT_VUE[i.segment]).map((item) => {
            const target = SEGMENT_VUE[item.segment];
            return (
              <Link key={item.segment} href={`${base}?vue=${target}`} replace scroll={false} className="ep-chip" aria-current={target === vue ? "page" : undefined}>
                {t(item.label)}
              </Link>
            );
          })}
        </div>
      )}

      {notice && (
        <p style={{ margin: "0 0 12px", padding: "10px 12px", borderRadius: 10, fontSize: 12, lineHeight: 1.5, background: "rgba(var(--ep-warn-rgb),0.08)", border: "1px solid rgba(var(--ep-warn-rgb),0.3)", color: "var(--ep-ink)" }}>
          {notice}
        </p>
      )}

      {/* Son écran. `inert` : aucun clic, aucun focus, aucune saisie. */}
      {/* Pleine largeur sur téléphone : l'écran du client garde exactement la
          largeur qu'il a chez lui (ses propres marges comprises). */}
      <div
        className="-mx-3 sm:mx-0 rounded-none sm:rounded-[18px] border-y sm:border border-(--ep-line)/30"
        style={{ background: "var(--ep-bg)", overflow: "hidden", position: "relative" }}
      >
        <div inert aria-label={t("Écran du client, lecture seule")} style={{ userSelect: "none" }}>
          {vue === "coach" ? (
            <div className="ep-group">
              {subItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.segment} className="ep-group-row">
                    <Icon size={20} className="ep-group-icon" strokeWidth={1.7} aria-hidden />
                    <span className="ep-group-text"><strong>{t(item.label)}</strong></span>
                    {item.locked ? <Lock size={16} className="ep-tile-chev" aria-hidden /> : <ChevronRight size={18} className="ep-tile-chev" aria-hidden />}
                  </div>
                );
              })}
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  );
}
