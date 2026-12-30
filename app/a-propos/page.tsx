import { ACCOUNT_PHRASE } from "@/lib/account-phrase";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { shareCard } from "@/lib/share-card";
import { ChevronRight } from "lucide-react";
import PublicPage, { Section, FaqList } from "@/components/public/PublicPage";
import { entityGraph, faqNode, breadcrumbNode, FOUNDER, FOUNDER_REF, SITE_URL } from "@/lib/seo-entity";
import { SANTAMARIA_SOCIALS } from "@/lib/brand-links";

// Page « qui est derrière » (SEO/GEO 2026-10-13) : une recherche du nom du
// fondateur doit tomber ici, pas sur les CGU.

const TITLE = "Emmanuel Santamaria Sanchéz, EP Coaching (Emmanuel Peccoux EI)";
const DESCRIPTION =
  "Coach en musculation et nutrition né en Colombie, installé à Annecy. Il aide en ligne ceux qui vont à la salle et n'arrivent pas à leur objectif.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/a-propos" },
  ...shareCard({ url: "/a-propos", title: TITLE, description: DESCRIPTION, type: "profile" }),
};

const FAQS = [
  {
    q: "Qu'est-ce qu'EP Coaching ?",
    a: "Un coaching en ligne et une appli : ta séance, ta diète, ton point de la semaine et tes messages au même endroit. Le coaching dure 6 mois.",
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
          J&apos;aide les personnes qui s&apos;entraînent sans obtenir ce qu&apos;elles veulent : perdre du gras, prendre du muscle, reprendre après un
          arrêt. L&apos;objectif est un corps harmonieux, et la confiance qui revient avec.
        </p>
        <p>
          Un régime qui supprime tout ou un programme parfait tenu 3 semaines ne changent pas grand-chose. Je préfère un plan plus simple,
          que tu suis vraiment, et que l&apos;on adapte quand ta semaine change.
        </p>
        <p>
          Je m&apos;entraîne pour monter sur scène en 2028, en Classic Physique. C&apos;est long, et cela m&apos;apprend chaque jour ce que
          je te demande : avancer sans te punir.
        </p>
        <p>{ACCOUNT_PHRASE}</p>
      </Section>
      <Section title="Où j'en suis">
        <p>
          Je démarre, tu serais dans les premiers que j&apos;accompagne. C&apos;est moi qui lis ton point chaque semaine et c&apos;est moi qui te réponds, personne
          d&apos;autre.
        </p>
        <p>Pour commencer, on prend 30 minutes en visio, sans frais. Tu me racontes où tu en es, et si je ne peux pas t&apos;aider, je te le dis.</p>
        <Link href="/s/app/audit" className="ep-btn-primary gd-go">Réserver l&apos;audit</Link>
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
