// Retour direct 2026-09-16 (audit SEO) : cette page (l'accueil, destination
// du lien en bio Instagram depuis le 2026-08-17, voir CROISSANCE.md) était
// en "use client" sans la moindre raison (aucun hook, aucun état, aucun
// gestionnaire d'événement dans tout le fichier) — juste assez pour
// empêcher tout `export const metadata`, donc aucun titre/description pour
// LA page la plus importante du site côté SEO. Même bug déjà corrigé une
// fois sur app/outils/page.tsx (2026-08-16). InstallAppHint et
// NewsletterSignupForm restent "use client" eux-mêmes, un parent serveur
// peut les rendre sans problème.
import Satin from "@/components/landing/Satin";
import StandaloneRedirect from "@/components/landing/StandaloneRedirect";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { EPLogo } from "@/components/ui/EPLogo";
import InstallAppHint from "@/components/ui/InstallAppHint";
import NewsletterSignupForm from "@/components/newsletter/NewsletterSignupForm";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/brand-links";
import { entityGraph, faqNode, SHOWCASE_URL } from "@/lib/seo-entity";
import { FREE_TIER_DAYS } from "@/lib/free-tier";
import "./landing.css";

const TITLE = "EP Coaching : l'appli de muscu et nutrition pour les femmes qui débutent";
const DESCRIPTION =
  "Ta séance, tes repas et tes progrès dans une seule appli, pensée pour les femmes qui débutent la muscu. 60 jours gratuits, sans carte bancaire. Coaching en ligne avec Emmanuel, Audit Stratégique de 30 minutes sans frais.";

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
    q: "C'est quoi EP Coaching ?",
    a: "Une appli et un coaching en ligne pour les femmes de 18 ans et plus qui débutent la muscu : programme, nutrition, suivi des progrès et messages avec ton coach. C'est Emmanuel Santamaria Sanchéz qui l'a créé, à Annecy.",
  },
  {
    q: "C'est gratuit ?",
    a: `Oui, pendant ${FREE_TIER_DAYS} jours dès l'inscription, sans engagement et sans carte bancaire. Ensuite, l'accès continue avec un accompagnement.`,
  },
  {
    q: "J'ai jamais fait de muscu, je vais m'y retrouver ?",
    a: "Oui. Tu réponds à quelques questions, et l'appli te propose un programme sur des machines simples et une journée de repas. Tu changes ce que tu veux.",
  },
  {
    q: "Je dois peser ce que je mange ?",
    a: "Non. Tu peux écrire ton repas en une phrase, ou cocher ce qui était prévu.",
  },
  {
    q: "C'est quoi l'Audit Stratégique ?",
    a: "Un appel de 30 minutes en visio avec Emmanuel, sans frais. Tu lui racontes où t'en es, il te dit ce qu'il ferait à ta place, et tu continues avec lui ou seule.",
  },
] as const;

const STRUCTURED_DATA = entityGraph([faqNode(FAQS)]);


// Passe par /s/app/audit : le clic est compté (page_visits) puis renvoyé vers Calendly.
const AUDIT_URL = "/s/app/audit";

// Écrans réels de l'appli (comptes de démonstration), à reprendre à chaque
// changement visible. Une carte = une idée = un écran = une lumière.
const SCREENS = [
  { img: "v5-seance", scene: "salle", alt: "Écran d'une séance dans l'appli EP Coaching", t: "Ta séance est prête", d: "Tu suis, tu valides, tes charges sont gardées." },
  { img: "v5-repas", scene: "table", alt: "Écran Nutrition de l'appli EP Coaching", t: "Tu manges normalement", d: "Tu écris ton repas en une phrase, l'appli compte." },
  { img: "v5-semaine", scene: "nuit", alt: "Écran Ma semaine de l'appli EP Coaching", t: "Tu vois que t'avances", d: "Même la semaine où ton poids bouge pas." },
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
        <section className="lp-hero" aria-labelledby="lp-h1">
          <Satin night={false} />
          <div className="lp-wrap lp-hero-in">
            <div>
              <h1 id="lp-h1" className="lp-h1">Tu ouvres, <span>tu sais quoi faire.</span></h1>
              <p className="lp-sub">Ta séance, tes repas et tes progrès dans une seule appli, pensée pour les femmes qui débutent la muscu.</p>
              <Link href="/auth/client" className="lp-btn lp-btn--lg">Commencer gratuitement</Link>
              <p className="lp-note">{FREE_TIER_DAYS} jours gratuits, sans carte bancaire</p>
            </div>
            <Phone img="v5-accueil" alt="Écran d'accueil de l'appli EP Coaching" priority />
          </div>
        </section>

        <section id="demo" className="lp-wrap lp-tiles" aria-label="L'appli en 3 écrans">
          {SCREENS.map((s) => (
            <article key={s.img} className="lp-tile" data-scene={s.scene}>
              <h2>{s.t}</h2>
              <p>{s.d}</p>
              <Phone img={s.img} alt={s.alt} />
            </article>
          ))}
        </section>

        <section id="faq" className="lp-wrap lp-section" aria-labelledby="lp-faq">
          <h2 id="lp-faq" className="lp-h2">Tes questions</h2>
          <div className="lp-faq">
            {FAQS.map(({ q, a }) => (
              <details key={q} name="lp-faq">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="coaching" className="lp-coach" aria-labelledby="lp-coaching">
          <Satin night />
          <div className="lp-wrap">
            <h2 id="lp-coaching" className="lp-h2">Et si tu veux quelqu&apos;un avec toi&nbsp;?</h2>
            <p className="lp-sub">6 mois de coaching avec Emmanuel. On commence par en parler, 30 minutes en visio, sans frais.</p>
            <a href={AUDIT_URL} target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn--lg lp-btn--clair">Réserver mon Audit Stratégique</a>
            <p className="lp-note"><a href={SHOWCASE_URL} target="_blank" rel="noopener">Voir comment ça se passe</a></p>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-grid">
          <div>
            <EPLogo size="sm" showCoaching />
            <p className="lp-legal" style={{ marginTop: 18 }}>
              Créé à Annecy par Emmanuel Santamaria Sanchéz
            </p>
            <nav aria-label="Plus sur EP Coaching" style={{ marginTop: 10 }}>
              <Link href="/a-propos">À propos</Link>
              <Link href="/coach-sportif-annecy">Coach sportif à Annecy</Link>
              <Link href="/diagnostic">Diagnostic gratuit</Link>
              <Link href="/outils">Calculateurs</Link>
              <Link href="/coachs">Les coachs</Link>
              <a href={SHOWCASE_URL} target="_blank" rel="noopener">Le coaching</a>
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram @{INSTAGRAM_HANDLE}</a>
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
