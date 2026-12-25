import type { Metadata } from "next";
import { shareCard } from "@/lib/share-card";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import SatinPage from "@/components/public/SatinPage";
import GuideNumber from "@/components/public/GuideNumber";
import { SOURCES, trackedAuditUrl } from "@/lib/source-links";
import { BRAND_SOCIALS } from "@/lib/brand-links";
import { getPublicVictories } from "@/utils/community";

export const dynamic = "force-dynamic";

const TITLE = "Liens EP Coaching : appli, diagnostic et coaching";
const DESCRIPTION = "Tous les liens EP Coaching d'Emmanuel Santamaria Sanchéz au même endroit : l'appli gratuite, les guides d'entraînement et de nutrition, le coaching.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/bio" },
  ...shareCard({ url: "/bio", title: TITLE, description: DESCRIPTION }),
};

// Page "lien en bio" (demande explicite du 2026-08-16) : le goulot
// d'étranglement business identifié n'est pas la conversion (setting/
// closing déjà maîtrisés) mais la visibilité Insta/TikTok — cette page est
// la destination unique du lien en bio, pensée pour du trafic mobile qui
// arrive avec zéro contexte et doit comprendre où cliquer en 2 secondes.
// Volontairement sans nav ni footer de l'appli : une seule colonne de
// choix, rien d'autre à regarder.
type BioLink = { href: string; title: string; desc: string };

const LINKS: BioLink[] = [
  { href: "/diagnostic", title: "Trouver ce qui te bloque", desc: "6 questions, et le guide qui va avec" },
  { href: "/a-propos", title: "Qui je suis", desc: "Et ce que je te dois si on travaille ensemble" },
];

// Le lien "réussites" n'est ajouté que s'il y a réellement quelque chose à
// montrer : tant qu'aucun membre n'a publié de victoire publique, un lien
// "de vraies transformations" mène vers un écran vide et détruit la
// confiance au lieu de la construire. 0 client payant à ce jour, l'absence
// de preuve sociale est assumée dans la stratégie, pas maquillée.
const VICTORIES_LINK: BioLink = {
  href: "/reussites",
  title: "Voir les résultats",
  desc: "Ce que les membres partagent",
};

export default async function BioPage({ searchParams }: { searchParams: Promise<{ src?: string }> }) {
  const victories = await getPublicVictories(1);
  const base = victories.length > 0 ? [...LINKS, VICTORIES_LINK] : LINKS;
  // Source du lien suivi (/s/instagram/bio) gardée sur la page suivante :
  // sinon le réseau d'origine se perdait au clic sur « Rejoindre ».
  const { src } = await searchParams;
  const tag = typeof src === "string" && /^[a-z0-9_.-]{1,40}$/i.test(src) ? `?src=${src.toLowerCase()}` : "";
  const auditUrl = trackedAuditUrl(typeof src === "string" && SOURCES[src.toLowerCase()] ? src : "instagram");
  const links = base.map((l) => ({ ...l, href: `${l.href}${tag}` }));

  return (
    <SatinPage title="Construis un corps qui te ressemble" line="Je suis Emmanuel, j'aide les femmes qui débutent la muscu.">
      <GuideNumber src={tag.slice(5) || undefined} />
      <Link href={`/auth/client${tag}`} className="ep-btn-primary">Commencer dans l&apos;appli</Link>
      <p className="gd-under">60 jours sans payer, sans carte bancaire</p>
      <nav className="gd-links" aria-label="Mes liens">
        {links.map(({ href, title, desc }) => (
          <Link key={href} href={href}><span>{title}<small>{desc}</small></span><ChevronRight size={18} aria-hidden /></Link>
        ))}
        <a href={auditUrl}><span>Réserver mon audit<small>30 minutes avec moi, tu repars avec ton plan</small></span><ChevronRight size={18} aria-hidden /></a>
        <a href={BRAND_SOCIALS.whatsapp.url} target="_blank" rel="noopener noreferrer"><span>M&apos;écrire sur WhatsApp<small>C&apos;est moi qui réponds</small></span><ChevronRight size={18} aria-hidden /></a>
      </nav>
    </SatinPage>
  );
}
