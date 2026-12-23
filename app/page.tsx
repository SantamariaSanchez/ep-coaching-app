// Retour direct 2026-09-16 (audit SEO) : cette page (l'accueil, destination
// du lien en bio Instagram depuis le 2026-08-17, voir CROISSANCE.md) était
// en "use client" sans la moindre raison (aucun hook, aucun état, aucun
// gestionnaire d'événement dans tout le fichier) — juste assez pour
// empêcher tout `export const metadata`, donc aucun titre/description pour
// LA page la plus importante du site côté SEO. Même bug déjà corrigé une
// fois sur app/outils/page.tsx (2026-08-16). InstallAppHint et
// NewsletterSignupForm restent "use client" eux-mêmes, un parent serveur
// peut les rendre sans problème.
import StandaloneRedirect from "@/components/landing/StandaloneRedirect";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { EPLogo } from "@/components/ui/EPLogo";
import InstallAppHint from "@/components/ui/InstallAppHint";
import NewsletterSignupForm from "@/components/newsletter/NewsletterSignupForm";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/brand-links";
import { entityGraph, faqNode, SHOWCASE_URL } from "@/lib/seo-entity";
import { COACHING_INCLUDES } from "@/lib/audit-prep";
import { FREE_TIER_DAYS } from "@/lib/free-tier";
import "./landing.css";

const TITLE = "EP Coaching : coach sportif à Annecy et en ligne, appli musculation et nutrition";
const DESCRIPTION =
  "EP Coaching aide les débutantes à perdre du gras et atteindre leurs objectifs en 6 mois : programme sur mesure, alimentation sans privation, check-in chaque semaine et suivi dans l'appli. 60 jours gratuits, Audit Stratégique de 30 minutes sans frais.";

// Sans openGraph/twitter dédiés ici, un partage de la page d'accueil (lien
// en bio Instagram, la destination la plus partagée du site) retombait sur
// l'aperçu générique du layout racine plutôt que ce titre/description
// spécifiques, faute de fusion champ par champ par Next (voir le même
// correctif sur app/ressources/[slug]/page.tsx, 2026-09-16).
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { url: "/", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

// Ordre pensé comme un argumentaire, pas une simple liste alphabétique de
// modules (retour direct du 2026-08-15 : "le gars qui vient veut une
// transformation, les gros points à mettre en avant c'est la formation et
// l'accompagnement, y'a aussi les audits" — "programme nutrition" seul ne
// vend rien, un vrai humain derrière et un vrai parcours, si). Coaching
// live/audits et formations en tête, le reste (outils de suivi au
// quotidien) ensuite : ce sont des modules réels et utiles, juste pas ce
// qui fait venir quelqu'un.
const FEATURES = [
  { title: "Coaching live", desc: "1:1, audits, suivi hebdo, ateliers, webinaires, Q&A" },
  // Pas de "5 formations complètes" (audit de cohérence 2026-09-01) : aucune
  // n'est publiée, on annonce le statut réel ("à venir").
  { title: "Formations (à venir)", desc: "Nutrition, entraînement, régularité" },
  { title: "Messagerie coach", desc: "Tu poses ta question, ton coach te répond" },
  { title: "Suivi & progression", desc: "Mesures, photos, pesée, courbes d'évolution" },
  { title: "Programmes", desc: "Plans de musculation sur mesure, adaptés à ton niveau" },
  { title: "Nutrition", desc: "Tes calories et tes protéines calculées pour toi" },
  { title: "Logbook séances", desc: "Enregistre tes performances en temps réel" },
  { title: "Tracker quotidien", desc: "Pas, sommeil, biométrie au jour le jour" },
  { title: "Communauté", desc: "Des filles qui débutent, comme toi" },
  { title: "Science & recherche", desc: "Études et actualité sourcées, sans blabla" },
  { title: "Road map", desc: "Tes objectifs et les étapes pour les atteindre" },
  { title: "Recettes", desc: "Des repas simples, que tu manges déjà" },
];

// JSON-LD (retour direct 2026-09-17 : "je veux que quand on cherche mon
// nom ou EP Coaching sur Google, on ressorte en haut") : rien n'associait
// jusqu'ici "Emmanuel Santamaria Sanchéz" à "EP Coaching" pour les moteurs de
// recherche, ni en donnée structurée ni même dans le texte visible de
// cette page (le nom n'apparaissait nulle part). sameAs pointe uniquement
// vers des profils réels et confirmés (Instagram, TikTok, YouTube) —
// jamais une URL LinkedIn inventée, aucune URL vanity confirmée à ce jour
// (voir 🎥 Guide production scripts YouTube).
// Graphe d'entité (entreprise à Annecy, fondateur, site, appli) : voir lib/seo-entity.ts.

// FAQPage (retour direct 2026-09-18 : "travaille sur le GEO, pour qu'on soit
// sûr d'apparaître dans les résultats de recherche de l'IA") — les moteurs
// génératifs (ChatGPT, Perplexity, AI Overviews, Gemini...) citent en
// priorité du contenu structuré en question/réponse direct et factuel,
// contrairement au SEO classique qui se contente de mots-clés. Chaque
// réponse ci-dessous reprend UNIQUEMENT des faits déjà établis ailleurs dans
// cette même page (FEATURES, DESCRIPTION, liens) ou vérifiés en base
// (0 formation publiée à ce jour, voir le commentaire sur FEATURES) — jamais
// un chiffre ou une promesse inventée pour l'occasion. Affiché en texte
// visible ci-dessous (pas seulement en JSON-LD cette page) : Google et les
// moteurs IA pénalisent/ignorent des données structurées qui ne
// correspondent à aucun contenu réellement visible sur la page.
const FAQS = [
  {
    q: "Qu'est-ce qu'EP Coaching ?",
    a: "EP Coaching est un coaching sportif en ligne pour les débutantes qui veulent perdre du gras (musculation et nutrition) : accompagnement live, audits, suivi quotidien, programmes sur mesure et communauté, fondé par Emmanuel Santamaria Sanchéz.",
  },
  {
    q: "Est-ce qu'EP Coaching est gratuit ?",
    a: `Oui, l'accès à EP Coaching est gratuit pendant ${FREE_TIER_DAYS} jours dès l'inscription, sans engagement et sans carte bancaire. Ensuite, l'accès continue avec un accompagnement.`,
  },
  {
    q: "Qui est Emmanuel Santamaria Sanchéz ?",
    a: "Emmanuel Santamaria Sanchéz est le fondateur d'EP Coaching, coach sportif né à Girardota en Colombie, basé à Annecy et bientôt à Paris. Il aide les débutantes à perdre du gras en 6 mois.",
  },
  {
    q: "Où est basé EP Coaching ?",
    a: "EP Coaching est basé à Annecy, en Haute-Savoie. L'accompagnement se fait en ligne dans l'appli EP Coaching, donc à Annecy comme partout en France.",
  },
  {
    q: "Qu'est-ce qui est inclus dans EP Coaching ?",
    a: `EP Coaching inclut ${FEATURES.filter((f) => !f.title.includes("à venir")).map((f) => f.title.toLowerCase()).join(", ")}.`,
  },
  {
    q: "C'est quoi l'Audit Stratégique ?",
    a: "Un appel de 30 minutes en visio avec Emmanuel, sans frais. On regarde ta situation, tes objectifs, ton alimentation et ton entraînement, et tu repars avec tes priorités et les premières étapes, que tu continues avec lui ou seule.",
  },
  {
    q: "Comment rejoindre EP Coaching ?",
    a: "L'inscription se fait directement depuis la page d'accueil d'EP Coaching, en quelques secondes et sans carte bancaire.",
  },
] as const;

const STRUCTURED_DATA = entityGraph([faqNode(FAQS)]);


// Passe par /s/app/audit : le clic est compté (page_visits) puis renvoyé vers Calendly.
const AUDIT_URL = "/s/app/audit";

// Écrans réels de l'appli (comptes de démonstration), repris à chaque changement
// visible de l'interface. Une tuile = une idée = un écran.
const SCREENS = [
  { img: "v4-logbook", alt: "Écran Logbook de l'appli EP Coaching", t: "Ta séance est déjà prête", d: "Tu appuies, tu suis, tu notes tes charges." },
  { img: "v4-nutrition", alt: "Écran Nutrition de l'appli EP Coaching", t: "Tu sais quoi manger", d: "Avec ce que t'aimes, et sans tout peser." },
  { img: "v4-semaine", alt: "Écran Ma semaine de l'appli EP Coaching", t: "Tu vois que t'avances", d: "Même la semaine où ton poids bouge pas." },
] as const;

function Phone({ img, alt, priority = false }: { img: string; alt: string; priority?: boolean }) {
  return (
    <div className="lp-phone">
      <Image src={`/landing/${img}.webp`} alt={alt} width={780} height={1688} sizes="(min-width: 900px) 340px, 300px" priority={priority} />
    </div>
  );
}

export default async function HomePage() {
  return (
    <div className="lp">
      <StandaloneRedirect />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }} />

      <header className="lp-header">
        <div className="lp-wrap lp-header-in">
          <Link href="/" className="lp-logo" aria-label="EP Coaching, accueil">
            <EPLogo size="sm" showCoaching={false} />
          </Link>
          <div className="lp-header-actions">
            <Link href="/auth/client?mode=login" className="lp-link">Se connecter</Link>
            <Link href="/auth/client" className="lp-btn lp-btn--sm">Commencer</Link>
          </div>
        </div>
      </header>

      <main>
        {/* Une promesse, un bouton, le produit. Pareil sur téléphone et ordinateur :
            presque tout le monde arrive depuis Instagram, donc sur téléphone. */}
        <section className="lp-wrap lp-hero" aria-labelledby="lp-h1">
          <h1 id="lp-h1" className="lp-h1">
            Perds du gras et atteins tes objectifs en 6&nbsp;mois. <span>Même si tu pars de zéro.</span>
          </h1>
          <p className="lp-sub">Ta séance, tes repas et ton coach, dans une seule appli.</p>
          <Link href="/auth/client" className="lp-btn lp-btn--lg">Commencer gratuitement</Link>
          <p className="lp-note">{FREE_TIER_DAYS} jours gratuits, sans carte bancaire</p>
          <Phone img="v4-aujourdhui" alt="Écran Aujourd'hui de l'appli EP Coaching" priority />
        </section>

        <section id="demo" className="lp-wrap lp-section" aria-labelledby="lp-demo">
          <h2 id="lp-demo" className="lp-h2">Tu ouvres, tu sais quoi faire.</h2>
          <div className="lp-tiles">
            {SCREENS.map((s) => (
              <article key={s.img} className="lp-tile">
                <h3>{s.t}</h3>
                <p>{s.d}</p>
                <Phone img={s.img} alt={s.alt} />
              </article>
            ))}
          </div>
          <p className="lp-note">Écrans réels de l&apos;appli, comptes de démonstration.</p>
        </section>

        <section id="coaching" className="lp-wrap lp-section" aria-labelledby="lp-coaching">
          <div className="lp-coach">
            <div>
              <h2 id="lp-coaching" className="lp-h2">Et quelqu&apos;un qui te répond.</h2>
              <p>Six mois avec un coach. On commence par en parler, 30 minutes en visio, sans frais.</p>
              <a href={AUDIT_URL} target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn--lg lp-btn--dark">Réserver mon Audit</a>
            </div>
            <ul>
              {COACHING_INCLUDES.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </div>
        </section>

        <section className="lp-wrap lp-section lp-founder" aria-labelledby="lp-founder">
          <h2 id="lp-founder" className="lp-h2">Fondé à Annecy par Emmanuel Santamaria Sanchéz</h2>
          <p>Coach en musculation et nutrition, il accompagne en ligne partout en France.</p>
          <div className="lp-links">
            <Link href="/a-propos">Qui suis-je</Link>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram @{INSTAGRAM_HANDLE}</a>
          </div>
        </section>

        {/* FAQ : texte visible identique au JSON-LD FAQPage. */}
        <section id="faq" className="lp-wrap lp-section" aria-labelledby="lp-faq">
          <h2 id="lp-faq" className="lp-h2">Tes questions</h2>
          <div className="lp-faq">
            {FAQS.map(({ q, a }) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="lp-wrap lp-final" aria-labelledby="lp-final">
          <h2 id="lp-final" className="lp-h2">Ta première séance t&apos;attend.</h2>
          <Link href="/auth/client" className="lp-btn lp-btn--lg">Commencer gratuitement</Link>
          <p className="lp-note"><Link href="/diagnostic">Pas sûre ? Fais le diagnostic gratuit</Link></p>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-grid">
          <div>
            <EPLogo size="sm" showCoaching />
            <p className="lp-legal" style={{ marginTop: 18 }}>
              EP Coaching · Fondé par Emmanuel Santamaria Sanchéz · Coaching musculation et nutrition
            </p>
            <nav aria-label="Plus sur EP Coaching" style={{ marginTop: 10 }}>
              <Link href="/a-propos">À propos</Link>
              <Link href="/coach-sportif-annecy">Coach sportif à Annecy</Link>
              <Link href="/diagnostic">Diagnostic gratuit</Link>
              <Link href="/outils">Calculateurs</Link>
              <Link href="/coachs">Les coachs</Link>
              <a href={SHOWCASE_URL} target="_blank" rel="noopener">Le site EP Coaching</a>
            </nav>
            <nav aria-label="Informations légales">
              <Link href="/legal/cgu">CGU</Link>
              <Link href="/legal/cgv">CGV</Link>
              <Link href="/legal/confidentialite">Confidentialité</Link>
            </nav>
          </div>
          <div>
            <NewsletterSignupForm source="app_home" />
            <InstallAppHint />
          </div>
        </div>
      </footer>
    </div>
  );
}
