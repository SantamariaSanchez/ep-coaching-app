import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getLeadMagnet, getLeadMagnetSlugs } from "@/lib/lead-magnets";
import LeadMagnetLanding from "@/components/ressources/LeadMagnetLanding";
import { openGuide, submitLead } from "../actions";
import { toTeaser } from "@/lib/guide-access";
import { SANTAMARIA_SOCIALS } from "@/lib/brand-links";
import { FOUNDER, FOUNDER_REF, SITE_URL, breadcrumbNode } from "@/lib/seo-entity";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://ep-coaching.vercel.app";

// À l'échelle visée (jusqu'à ~1000 lead magnets, produits en continu par une
// routine cloud), pré-générer toutes les pages au build ralentirait le build
// pour rien : on ne fige que les plus récentes, le reste se génère à la
// première visite (ISR — dynamicParams reste à true par défaut) et est mis
// en cache ensuite. Voir revalidate ci-dessous.
const MAX_STATIC_PARAMS = 60;

export const revalidate = 3600;

export async function generateStaticParams() {
  const slugs = await getLeadMagnetSlugs();
  return slugs.slice(0, MAX_STATIC_PARAMS).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const magnet = await getLeadMagnet(slug);
  if (!magnet) return {};
  const url = `${APP_URL}/ressources/${slug}`;
  const title = `${magnet.title} : EP Coaching`;
  // Sans ce bloc, chaque partage (WhatsApp, réseaux, SMS) d'un des ~700+
  // lead magnets affichait l'aperçu générique "EP Coaching" du layout
  // racine au lieu du titre/accroche réel du guide : openGraph/twitter ne
  // sont jamais fusionnés champ par champ avec le parent par Next, un enfant
  // qui ne les redéclare pas hérite tel quel de l'objet générique.
  return {
    title,
    description: magnet.hook,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title,
      description: magnet.hook,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: magnet.hook,
    },
  };
}

export default async function LeadMagnetPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const magnet = await getLeadMagnet(slug);
  if (!magnet) notFound();

  // Titre/accroche/catégorie sont déjà affichés sans capture (voir Header
  // dans LeadMagnetLanding, rendu hors du bloc `unlocked`) : reprendre
  // exactement ces mêmes champs ici n'expose rien de plus à un robot qu'à un
  // visiteur humain non converti, donc aucun risque de cloaking.
  // author/E-E-A-T (retour direct 2026-09-18, GEO) : sans auteur identifié,
  // un moteur génératif n'a aucun signal d'expertise à citer derrière ce
  // contenu — juste "EP Coaching" en publisher, jamais une vraie personne.
  // Ajouté sur ~700+ pages d'un coup en touchant ce seul template.
  // Auteur exact : Emmanuel Santamaria Sanchéz seulement pour le catalogue officiel
  // (coach_id vide). Un lead magnet écrit par un coach tiers n'est pas de
  // lui : on crédite alors EP Coaching, jamais une personne qui n'a rien écrit.
  const author = magnet.isOfficial
    ? { "@type": "Person", ...FOUNDER_REF, name: FOUNDER.name, url: `${SITE_URL}/a-propos`, sameAs: SANTAMARIA_SOCIALS }
    : { "@type": "Organization", name: "EP Coaching", url: APP_URL };
  const pageUrl = `${APP_URL}/ressources/${slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${pageUrl}#guide`,
        headline: magnet.title,
        description: magnet.hook,
        articleSection: magnet.category,
        inLanguage: "fr-FR",
        url: pageUrl,
        mainEntityOfPage: pageUrl,
        image: `${APP_URL}/og-image.jpg`,
        ...(magnet.publishedAt ? { datePublished: magnet.publishedAt } : {}),
        ...(magnet.updatedAt ?? magnet.publishedAt ? { dateModified: magnet.updatedAt ?? magnet.publishedAt } : {}),
        author,
        publisher: { "@type": "Organization", "@id": `${SITE_URL}/#entreprise`, name: "EP Coaching", url: APP_URL, logo: `${APP_URL}/icon-512.png` },
      },
      breadcrumbNode([
        { name: "Accueil", path: "/" },
        { name: magnet.title, path: `/ressources/${slug}` },
      ]),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        // JSON.stringify n'échappe pas "<" : un titre ou une accroche
        // contenant "</script><script>..." (titres des lead magnets de coachs
        // tiers, saisis librement et publiés aussitôt) fermait cette balise
        // et exécutait du script sur la page publique. \u003c reste un "<"
        // valide pour tout lecteur JSON-LD, mais ne ferme plus rien.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      {/* Seul l'aperçu part dans la page : le texte entier est renvoyé par
          submitLead, une fois l'email laissé pour CE guide. */}
      <LeadMagnetLanding teaser={toTeaser(magnet)} submitLead={submitLead} openGuide={openGuide} />
    </>
  );
}
