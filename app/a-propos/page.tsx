import type { Metadata } from "next";
import Image from "next/image";
import { shareCard } from "@/lib/share-card";
import { ChevronRight } from "lucide-react";
import PublicPage, { Section, FaqList } from "@/components/public/PublicPage";
import { entityGraph, faqNode, breadcrumbNode, FOUNDER, FOUNDER_REF, SITE_URL } from "@/lib/seo-entity";
import { SANTAMARIA_SOCIALS } from "@/lib/brand-links";

// Page « qui est derrière » (SEO/GEO 2026-10-13) : une recherche du nom du
// fondateur doit tomber ici, pas sur les CGU.

const TITLE = "Emmanuel Santamaria Sanchéz, EP Coaching (Emmanuel Peccoux EI)";
const DESCRIPTION =
  "Coach en musculation et nutrition né en Colombie, installé à Annecy. Fondateur d'EP Coaching (Emmanuel Peccoux EI), l'appli et le coaching pour les femmes qui débutent la muscu.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/a-propos" },
  ...shareCard({ url: "/a-propos", title: TITLE, description: DESCRIPTION, type: "profile" }),
};

const FAQS = [
  {
    q: "Qu'est-ce qu'EP Coaching ?",
    a: "Un coaching en ligne et une appli : ta séance, ta diète, ton point de la semaine et tes messages au même endroit.",
  },
  {
    q: "Comment commencer ?",
    a: "Réserve l'audit : 30 minutes en visio avec moi, sans frais, et tu repars avec ton plan. Le coaching dure 6 mois et se fait en ligne.",
  },
] as const;

export default function AProposPage() {
  return (
    <PublicPage
      eyebrow="À propos"
      title="Emmanuel Santamaria Sanchéz"
      intro="Coach en musculation et nutrition, fondateur d'EP Coaching."
      jsonLd={entityGraph([
        { "@type": "ProfilePage", name: TITLE, url: `${SITE_URL}/a-propos`, mainEntity: FOUNDER_REF },
        breadcrumbNode([
          { name: "Accueil", path: "/" },
          { name: "À propos", path: "/a-propos" },
        ]),
        faqNode(FAQS),
      ])}
    >
      <Image src={FOUNDER.photo} alt={`${FOUNDER.name} au bord du lac d'Annecy`} width={537} height={671} priority className="gd-photo" />
      <dl className="gd-facts">
        <div><dt>Né à</dt><dd>Girardota, Colombie</dd></div>
        <div><dt>Vit à</dt><dd>Annecy, bientôt Paris</dd></div>
        <div><dt>Parle</dt><dd>Français et espagnol</dd></div>
        <div><dt>Entreprise</dt><dd>EP Coaching<br />{FOUNDER.legalName}&nbsp;EI</dd></div>
      </dl>
      <Section title="Pourquoi EP Coaching">
        <p>
          J&apos;aide les femmes qui débutent la muscu à construire un corps qui leur ressemble. J&apos;ai créé EP Coaching, puis l&apos;appli qui va avec, pour que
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
      <Section title="Tes questions">
        <FaqList faqs={FAQS} />
      </Section>
    </PublicPage>
  );
}
