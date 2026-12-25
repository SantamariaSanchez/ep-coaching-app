import type { Metadata } from "next";
import { shareCard } from "@/lib/share-card";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { INSTAGRAM_URL } from "@/lib/brand-links";
import { getPublicVictories } from "@/utils/community";
import SatinPage from "@/components/public/SatinPage";
import GuideNumber from "@/components/public/GuideNumber";
import NewsletterSignupForm from "@/components/newsletter/NewsletterSignupForm";

// Aucune liste de guides ici (règle d'Emmanuel, 23/12/2026) : un guide s'ouvre
// par son numéro, donné dans un reel, puis avec un email.
const TITLE = "Ouvrir un guide | EP Coaching";
const DESCRIPTION = "Chaque guide a un numéro, donné dans un reel. Tu l'écris ici, ou tu le commentes et tu reçois le lien en message privé.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/ressources" },
  ...shareCard({ url: "/ressources", title: TITLE, description: DESCRIPTION }),
};

export default async function PublicRessourcesPage({ searchParams }: { searchParams: Promise<{ numero?: string; src?: string }> }) {
  const [victories, { numero, src }] = await Promise.all([getPublicVictories(1), searchParams]);
  const missing = typeof numero === "string" ? numero.trim().slice(0, 12) : "";
  const links = [
    { href: "/diagnostic", title: "Trouver ce qui te bloque", desc: "6 questions, et le guide qui va avec" },
    { href: "/outils", title: "Calculer tes calories", desc: "Calories, protéines, charge maximale" },
    ...(victories.length > 0 ? [{ href: "/reussites", title: "Voir les résultats", desc: "Ce que les membres partagent" }] : []),
  ];

  return (
    <SatinPage back title="Chaque guide a son numéro" line="Il est dit à la fin du reel, et écrit dans sa description.">
      <GuideNumber src={typeof src === "string" ? src : undefined} missing={missing || undefined} label="Ouvre le tien" />
      <nav className="gd-links" aria-label="Autres pages">
        {links.map(({ href, title, desc }) => (
          <Link key={href} href={href}><span>{title}<small>{desc}</small></span><ChevronRight size={18} aria-hidden /></Link>
        ))}
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener"><span>Voir les reels sur Instagram</span><ChevronRight size={18} aria-hidden /></a>
      </nav>
      <div className="gd-up"><NewsletterSignupForm source="ressources" /></div>
    </SatinPage>
  );
}
