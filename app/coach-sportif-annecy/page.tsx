import type { Metadata } from "next";
import Link from "next/link";
import PublicPage, { Section, FaqList } from "@/components/public/PublicPage";
import { entityGraph, faqNode, breadcrumbNode, PLACE, SITE_URL } from "@/lib/seo-entity";

// Page locale (SEO/GEO 2026-10-13) : « coach sportif Annecy », « coaching
// musculation Annecy », « coach nutrition Annecy ». Uniquement des faits :
// l'accompagnement se fait en ligne, EP Coaching est basé à Annecy.

const TITLE = "Coach sportif à Annecy : musculation et nutrition | EP Coaching";
const DESCRIPTION =
  "Coach sportif basé à Annecy : programme de musculation sur mesure, plan nutrition, bilans chaque semaine et messages avec ton coach dans l'appli EP Coaching. Annecy, Seynod, Annecy-le-Vieux et partout en France.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/coach-sportif-annecy" },
  openGraph: { url: "/coach-sportif-annecy", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const FAQS = [
  {
    q: "Y a-t-il un coach sportif EP Coaching à Annecy ?",
    a: "Oui. EP Coaching est basé à Annecy et fondé par Emmanuel Santamaria Sanchéz, coach en musculation et nutrition. L'accompagnement se fait dans l'appli EP Coaching, avec des appels vidéo.",
  },
  {
    q: "Le coaching se fait-il en présentiel ou en ligne ?",
    a: "En ligne : ton programme, ta diète, ton point de la semaine et tes messages passent par l'appli, où que tu t'entraînes.",
  },
  {
    q: "Pour quels objectifs ?",
    a: "Débuter la muscu, perdre du gras, prendre du muscle ou reprendre après un arrêt. Surtout pour les femmes qui débutent.",
  },
  {
    q: "Combien de temps pour démarrer ?",
    a: "Tu crées ton compte gratuit en moins d'une minute, tu réponds à quelques questions sur ta semaine et ta salle, et ton programme est prêt.",
  },
  {
    q: "Je ne suis pas à Annecy, c'est possible ?",
    a: "Oui, tout se fait dans l'appli : le suivi est le même partout en France et à l'étranger.",
  },
] as const;

export default function CoachAnnecyPage() {
  return (
    <PublicPage
      eyebrow="Annecy, Haute-Savoie"
      title="Coach sportif à Annecy, en musculation et nutrition"
      intro="J'aide les femmes qui débutent la muscu, à Annecy et partout en ligne. Ta séance, ta diète et tes progrès dans une seule appli."
      jsonLd={entityGraph([
        {
          "@type": "Service",
          name: "Coaching sportif en musculation et nutrition à Annecy",
          serviceType: "Coaching sportif",
          provider: { "@id": `${SITE_URL}/#entreprise` },
          areaServed: [{ "@type": "City", name: "Annecy" }, ...PLACE.around.map((n) => ({ "@type": "City", name: n })), { "@type": "Country", name: "France" }],
          url: `${SITE_URL}/coach-sportif-annecy`,
        },
        breadcrumbNode([
          { name: "Accueil", path: "/" },
          { name: "Coach sportif à Annecy", path: "/coach-sportif-annecy" },
        ]),
        faqNode(FAQS),
      ])}
    >
      <Section title="Ce que tu as concrètement">
        <ul>
          <li>Un programme de musculation construit pour toi, selon ton objectif, ton niveau et les machines de ta salle.</li>
          <li>Un plan nutrition que tu peux tenir, avec les aliments que tu aimes.</li>
          <li>Un point chaque semaine : je lis ce que tu as fait et comment tu te sens, puis j&apos;ajuste.</li>
          <li>Tes messages, auxquels je réponds moi-même, et des appels quand tu en as besoin.</li>
          <li>Ta séance guidée dans l&apos;appli : charges, reps, repos, records.</li>
        </ul>
      </Section>
      <Section title="Basé à Annecy, disponible partout">
        <p>
          EP Coaching est né à Annecy. Que tu t&apos;entraînes à {PLACE.around.slice(0, 5).join(", ")}, ailleurs en Haute-Savoie ou
          dans le reste de la France, le suivi est le même : tout se passe dans l&apos;appli, à ton rythme et sur tes horaires.
        </p>
      </Section>
      <Section title="Qui va t'accompagner">
        <p>
          Emmanuel Santamaria Sanchéz, coach en musculation et nutrition.{" "}
          <Link href="/a-propos">
            Son parcours et sa méthode
          </Link>
          .
        </p>
      </Section>
      <Section title="Questions fréquentes">
        <FaqList faqs={FAQS} />
      </Section>
    </PublicPage>
  );
}
