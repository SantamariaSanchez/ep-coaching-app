// Retour direct 2026-09-16 (audit SEO) : cette page (l'accueil, destination
// du lien en bio Instagram depuis le 2026-08-17, voir CROISSANCE.md) était
// en "use client" sans la moindre raison (aucun hook, aucun état, aucun
// gestionnaire d'événement dans tout le fichier) — juste assez pour
// empêcher tout `export const metadata`, donc aucun titre/description pour
// LA page la plus importante du site côté SEO. Même bug déjà corrigé une
// fois sur app/outils/page.tsx (2026-08-16). InstallAppHint et
// NewsletterSignupForm restent "use client" eux-mêmes, un parent serveur
// peut les rendre sans problème.
import Film from "@/components/landing/Film";
import Satin from "@/components/landing/Satin";
import StandaloneRedirect from "@/components/landing/StandaloneRedirect";
import type { Metadata } from "next";
import { shareCard } from "@/lib/share-card";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import Image from "next/image";
import { EPLogo } from "@/components/ui/EPLogo";
import InstallAppHint from "@/components/ui/InstallAppHint";
import NewsletterSignupForm from "@/components/newsletter/NewsletterSignupForm";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/brand-links";
import { entityGraph, faqNode, FOUNDER, SHOWCASE_URL } from "@/lib/seo-entity";
import { ACCOUNT_PHRASE } from "@/lib/account-phrase";
import { FREE_TIER_DAYS } from "@/lib/free-tier";
import "./landing.css";

const TITLE = "EP Coaching : ton programme de muscu, fait pour ton objectif";
const DESCRIPTION =
  "Ton programme, tes repas et tes progrès dans une seule appli, faits pour ton objectif et ta semaine. 60 jours gratuits, sans carte bancaire.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  ...shareCard({ url: "/", title: TITLE, description: DESCRIPTION }),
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
    a: "L'appli et le coaching en ligne d'Emmanuel Santamaria Sanchéz, coach sportif à Annecy. T'as ton programme, tes repas, tes progrès et tes messages avec ton coach. C'est pour toi si tu commences, et aussi si tu vas déjà à la salle et que t'arrives pas à ton objectif. À partir de 18 ans.",
  },
  {
    q: "C'est gratuit ?",
    a: `Oui, l'appli est à toi pendant ${FREE_TIER_DAYS} jours, sans engagement et sans carte bancaire. Après, ton compte est mis en pause, et tu retrouves tout si tu prends un accompagnement. Le coaching avec Emmanuel, lui, est payant.`,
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
    a: "Un appel de 30 minutes en visio avec Emmanuel, sans frais. Tu lui racontes où t'en es, il te dit ce qu'il ferait à ta place, et tu continues avec lui ou de ton côté.",
  },
] as const;

const STRUCTURED_DATA = entityGraph([faqNode(FAQS)]);


// Passe par /s/app/audit : le clic est compté (page_visits) puis renvoyé vers Calendly.
const AUDIT_URL = "/s/app/audit";

// Écrans réels de l'appli (comptes de démonstration), à reprendre à chaque
// changement visible. Une carte = une idée = un écran = une lumière.
const SCREENS = [
  { img: "v6-seance", h: 1688, top: "#fceef2", scene: "salle", alt: "Écran d'une séance : presse à cuisses, 3 séries", t: "Tu sais par quelle machine commencer", d: "Des machines simples, dans l'ordre. Tu valides, et la fois d'après tes charges sont déjà notées." },
  { img: "v6-repas", h: 1180, top: "#7f7b7b", scene: "table", alt: "Écran d'un dîner écrit en une phrase : pizza et tiramisu", t: "Tu manges ta pizza, l'appli compte", d: "Tu l'écris en une phrase. Et si t'as pas envie de compter, tu coches le repas prévu." },
  { img: "v6-semaine", h: 1688, top: "#fdf5f7", scene: "nuit", alt: "Écran Ma semaine : séances faites et habitudes tenues", t: "Tu vois que t'avances", d: "Y'a des semaines où ton poids bouge pas. Là, tu regardes tes charges et tes photos côte à côte." },
] as const;

const STEPS = [
  { img: "compte", t: "Tu crées ton compte", d: "Ton prénom, ton email et un mot de passe. C'est tout ce qu'on te demande." },
  { img: "question", t: "Tu réponds à quelques questions", d: "Ce que tu veux, tes jours, où tu t'entraînes et ce que tu manges." },
  { img: "haltere", t: "Tu ouvres ta séance", d: "Elle est dans l'appli, avec l'échauffement. T'as plus qu'à y aller." },
] as const;

function Phone({ img, alt, h = 1688, top, priority = false }: { img: string; alt: string; h?: number; top?: string; priority?: boolean }) {
  return (
    <div className="lp-phone">
      <Image src={`/landing/${img}.webp`} alt={alt} width={780} height={h} sizes="(min-width: 900px) 340px, 300px" priority={priority} style={{ background: top }} />
    </div>
  );
}

const Start = () => (
  <div className="lp-start">
    <Link href="/auth/client" className="lp-btn lp-btn--lg">Créer mon programme</Link>
    <p className="lp-note">{FREE_TIER_DAYS} jours gratuits, sans carte bancaire</p>
  </div>
);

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
              <h1 id="lp-h1" className="lp-h1"><span>Tu vas à la salle,</span> <span>et t&apos;arrives pas</span> <span>à ton objectif&nbsp;?</span></h1>
              <p className="lp-sub">Tu réponds à quelques questions, l&apos;appli te fait ton programme et tes repas, pour ce que tu veux et le temps que t&apos;as. Quand t&apos;arrives à la salle, tu sais quoi faire.</p>
              <Start />
            </div>
            <Phone img="v6-accueil" top="#fdf5f6" alt="Écran d'accueil de l'appli EP Coaching : la séance du jour" priority />
          </div>
        </section>

        <section id="video" className="lp-wrap lp-film" aria-labelledby="lp-video">
          <h2 id="lp-video" className="lp-h2">T&apos;es à la salle, et tu sais pas par quelle machine commencer&nbsp;?</h2>
          <p className="lp-sub">Regarde comment ça se passe avec l&apos;appli.</p>
          <Film />
          <Start />
        </section>

        <section id="demo" className="lp-wrap lp-tiles" aria-label="L'appli en 3 écrans">
          {SCREENS.map((s) => (
            <article key={s.img} className="lp-tile" data-scene={s.scene}>
              <h2>{s.t}</h2>
              <p>{s.d}</p>
              <Phone img={s.img} alt={s.alt} h={s.h} top={s.top} />
            </article>
          ))}
        </section>

        <section id="etapes" className="lp-wrap lp-steps" aria-labelledby="lp-etapes">
          <h2 id="lp-etapes" className="lp-h2">Tu commences comme ça</h2>
          <p className="lp-sub">{ACCOUNT_PHRASE}</p>
          <ol>
            {STEPS.map((s) => (
              <li key={s.img}>
                <Image src={`/landing/${s.img}.webp`} alt="" width={112} height={112} />
                <div>
                  <h3>{s.t}</h3>
                  <p>{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
          <Start />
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
            <Link href="/reponses">Comment débuter, quoi manger, quand ça se voit<ChevronRight size={20} aria-hidden /></Link>
          </div>
        </section>

        <section id="coaching" className="lp-coach" aria-labelledby="lp-coaching">
          <Satin night />
          <div className="lp-wrap">
            <h2 id="lp-coaching" className="lp-h2">Et si tu veux quelqu&apos;un avec toi&nbsp;?</h2>
            <p className="lp-sub">Emmanuel t&apos;accompagne pendant 6 mois. Il fait ton programme lui-même, tu filmes une série et il te dit quoi corriger, et quand t&apos;as une question, c&apos;est lui qui répond.</p>
            <a href={AUDIT_URL} target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn--lg lp-btn--clair">Réserver mon Audit Stratégique</a>
            <p className="lp-note">30 minutes en visio, sans frais. S&apos;il peut pas t&apos;aider, il te le dit.</p>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-grid">
          <div>
            <EPLogo size="sm" showCoaching />
            <p className="lp-legal" style={{ marginTop: 18 }}>
              Créé à Annecy par <Link href="/a-propos">Emmanuel Santamaria Sanchéz</Link>
            </p>
            <nav aria-label="Plus sur EP Coaching" style={{ marginTop: 10 }}>
              <Link href="/a-propos">À propos</Link>
              <Link href="/coach-sportif-annecy">Coach sportif à Annecy</Link>
              <Link href="/reponses">Débuter la muscu</Link>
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
              <Link href="/support">Nous écrire</Link>
            </nav>
            <p className="lp-legal">© EP Coaching, {FOUNDER.legalName} EI, Annecy</p>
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
