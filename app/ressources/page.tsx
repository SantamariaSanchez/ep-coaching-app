import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getT } from "@/lib/i18n-server";
import { INSTAGRAM_URL } from "@/lib/brand-links";
import { SOURCES, trackedAuditUrl } from "@/lib/source-links";
import SatinPage from "@/components/public/SatinPage";

// Aucun guide ne s'ouvre ici, aucun n'est nommé (règle d'Emmanuel, 25/12/2026) :
// un guide s'ouvre avec le lien envoyé en DM après un commentaire. Cette page
// reçoit les vieux liens (Google, LinkedIn, YouTube) et n'est pas indexée.
export const metadata: Metadata = {
  title: "Les guides | EP Coaching",
  robots: { index: false, follow: false },
};

export default async function PublicRessourcesPage({ searchParams }: { searchParams: Promise<{ src?: string }> }) {
  const t = await getT();
  const { src } = await searchParams;
  const known = typeof src === "string" && SOURCES[src.toLowerCase()] ? src.toLowerCase() : null;
  const tag = known ? `?src=${known}` : "";

  return (
    <SatinPage back title={t("Ce guide s'ouvre avec mon lien")} line={t("Je l'envoie en message quand tu commentes le numéro sous le reel.")}>
      <a href={INSTAGRAM_URL} target="_blank" rel="noopener" className="ep-btn-primary">{t("Voir mes reels")}</a>
      <nav className="gd-links" aria-label={t("La suite")}>
        <Link href={`/auth/client${tag}`}><span>{t("Commencer dans l'appli")}<small>{t("Ton programme et tes repas, 60 jours d'essai")}</small></span><ChevronRight size={18} aria-hidden /></Link>
        <a href={trackedAuditUrl(known ?? "app")}><span>{t("Réserver mon audit")}<small>{t("30 minutes avec moi, tu repars avec ton plan")}</small></span><ChevronRight size={18} aria-hidden /></a>
      </nav>
    </SatinPage>
  );
}
