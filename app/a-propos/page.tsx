import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import PublicPage, { Section, FaqList } from "@/components/public/PublicPage";
import { entityGraph, faqNode, breadcrumbNode, FOUNDER, SITE_URL } from "@/lib/seo-entity";
import { SANTAMARIA_SOCIALS } from "@/lib/brand-links";

// Page « qui est derrière » (SEO/GEO 2026-10-13) : une recherche du nom du
// fondateur doit tomber ici, pas sur les CGU.

const TITLE = "Emmanuel Santamaria Sanchéz, coach sportif et fondateur d'EP Coaching";
const DESCRIPTION =
  "Coach sportif né à Girardota en Colombie, basé à Annecy et bientôt à Paris, fondateur d'EP Coaching et de son appli.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/a-propos" },
  openGraph: { url: "/a-propos", title: TITLE, description: DESCRIPTION, type: "profile" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const FAQS = [
  {
    q: "Qui est Emmanuel Santamaria Sanchéz ?",
    a: `Le fondateur d'EP Coaching. ${FOUNDER.bio}`,
  },
  {
    q: "D'où vient-il ?",
    a: "Il est né à Girardota, dans la région d'Antioquia, en Colombie. Il vit à Annecy, en Haute-Savoie, et s'installe bientôt à Paris.",
  },
  {
    q: "Qu'est-ce qu'EP Coaching ?",
    a: "Un coaching en ligne et une appli : ta séance, ta diète, ton point de la semaine et tes messages au même endroit.",
  },
  {
    q: "Comment commencer ?",
    a: "Réserve l'audit : 30 minutes en visio avec lui, sans frais, et tu repars avec ton plan. Le coaching dure 6 mois et se fait en ligne.",
  },
] as const;

export default function AProposPage() {
  return (
    <PublicPage
      eyebrow="À propos"
      title="Emmanuel Santamaria Sanchéz"
      intro="Je suis coach en musculation et en nutrition. J'aide les femmes qui débutent la muscu à construire un corps qui leur ressemble."
      jsonLd={entityGraph([
        { "@type": "AboutPage", name: TITLE, url: `${SITE_URL}/a-propos`, about: { "@id": `${SITE_URL}/a-propos#fondateur` } },
        breadcrumbNode([
          { name: "Accueil", path: "/" },
          { name: "À propos", path: "/a-propos" },
        ]),
        faqNode(FAQS),
      ])}
    >
      <Section title="Pourquoi EP Coaching">
        <p>
          Je suis né à Girardota, en Colombie, et j&apos;habite à Annecy. J&apos;ai créé EP Coaching, puis l&apos;appli qui va avec, pour que
          chaque cliente ait son plan et ses réponses au même endroit.
        </p>
        <p>
          De mon côté je m&apos;entraîne pour monter sur scène en 2028, en Classic Physique. C&apos;est long, et ça m&apos;apprend tous
          les jours ce que je demande à mes clientes : avancer sans se punir.
        </p>
      </Section>
      <Section title="Où j'en suis">
        <p>
          Je démarre, tu serais une de mes premières. C&apos;est moi qui lis ton point chaque semaine et c&apos;est moi qui te réponds, personne
          d&apos;autre.
        </p>
      </Section>
      <Section title="Ce que je te dois">
        <p>
          Je ne peux pas te promettre un résultat, ça dépend aussi de ta vie et de ton corps. Je peux te promettre mon travail : si le plan ne
          tient pas dans ta semaine, c&apos;est le plan qu&apos;on change. Et si tu changes d&apos;avis dans les 14 jours, je te rembourse.
        </p>
      </Section>
      <Section title="Me suivre">
        <div className="gd-links">
          {SANTAMARIA_SOCIALS.map((url) => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer me">
              <span>{url.includes("instagram") ? "Instagram" : url.includes("threads") ? "Threads" : url.includes("tiktok") ? "TikTok" : "YouTube"}</span>
              <ChevronRight size={18} aria-hidden />
            </a>
          ))}
        </div>
      </Section>
      <Section title="Questions fréquentes">
        <FaqList faqs={FAQS} />
      </Section>
    </PublicPage>
  );
}
