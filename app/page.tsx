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
import { FREE_TIER_DAYS } from "@/lib/free-tier";
import "./landing.css";

const TITLE = "EP Coaching : ton programme de musculation sur mesure";
const DESCRIPTION =
  "Ton programme, tes repas et tes progrès dans une seule appli, construits sur ton objectif et ta semaine. 60 jours gratuits, sans carte bancaire.";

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
    q: "Qu'est-ce qu'EP Coaching ?",
    a: "L'appli et le coaching en ligne d'Emmanuel Santamaria Sanchéz, coach sportif à Annecy. Elle réunit ton programme, tes repas, tes progrès et tes messages avec ton coach. Elle est faite pour toi si tu débutes, et aussi si tu t'entraînes déjà sans obtenir ce que tu veux. À partir de 18 ans.",
  },
  {
    q: "Est-ce vraiment gratuit ?",
    a: `Oui, pendant ${FREE_TIER_DAYS} jours, sans engagement et sans carte bancaire. Ensuite, ton compte se met en pause, et tu retrouves tout si tu prends un accompagnement. Le coaching avec Emmanuel est payant.`,
  },
  {
    q: "Je n'ai jamais fait de musculation, vais-je m'y retrouver ?",
    a: "Oui. Tu réponds à quelques questions, et l'appli te propose un programme sur des machines simples et une journée de repas. Tu changes ce que tu veux.",
  },
  {
    q: "Dois-je peser ce que je mange ?",
    a: "Non. Tu peux décrire ton repas en une phrase, ou cocher ce qui était prévu.",
  },
  {
    q: "Qu'est-ce que l'Audit Stratégique ?",
    a: "Un appel de 30 minutes en visio avec Emmanuel, sans frais. Tu lui expliques où tu en es, il te dit ce qu'il ferait à ta place, et tu continues avec lui ou en autonomie.",
  },
] as const;

const STRUCTURED_DATA = entityGraph([faqNode(FAQS)]);


// Passe par /s/app/audit : le clic est compté (page_visits) puis renvoyé vers Calendly.
const AUDIT_URL = "/s/app/audit";

// Écrans réels de l'appli (comptes de démonstration), à reprendre à chaque
// changement visible. Une carte = une idée = un écran = une lumière.
const SCREENS = [
  { img: "v6-seance", h: 1688, top: "#fceef2", scene: "salle", alt: "Écran d'une séance : presse à cuisses, 3 séries", t: "Tu arrives, tu sais quoi faire", d: "Tes exercices sont dans l'ordre, et tu retrouves tes charges de la dernière fois." },
  { img: "v6-repas", h: 1180, top: "#7f7b7b", scene: "table", alt: "Écran d'un dîner écrit en une phrase : pizza et tiramisu", t: "Tes plats préférés rentrent dans le plan", d: "Écris « pizza et tiramisu », l'appli fait le calcul. Ou coche simplement le repas prévu." },
  { img: "v6-semaine", h: 1688, top: "#fdf5f7", scene: "nuit", alt: "Écran Ma semaine : séances faites et habitudes tenues", t: "Tu vois ce que le miroir ne montre pas encore", d: "Quand ton poids ne bouge pas, tes charges et tes photos côte à côte te disent si tu avances." },
] as const;

const STEPS = [
  { img: "compte", t: "Crée ton compte", d: "Un prénom, un email, un mot de passe." },
  { img: "question", t: "Réponds aux questions", d: "Ton objectif, tes jours, ton matériel et ce que tu aimes manger." },
  { img: "haltere", t: "Ouvre ta première séance", d: "Elle t'attend dans l'appli, échauffement compris." },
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
              <h1 id="lp-h1" className="lp-h1"><span>Tu t&apos;entraînes.</span> <span>Il est temps</span> <span>que ça se voie.</span></h1>
              <p className="lp-sub">Un programme et des repas construits sur ton objectif, ton niveau et tes vraies semaines. Tu suis ton plan, et tu vois ce qui avance.</p>
              <Start />
            </div>
            <Phone img="v6-accueil" top="#fdf5f6" alt="Écran d'accueil de l'appli EP Coaching : la séance du jour" priority />
          </div>
        </section>

        <section id="video" className="lp-wrap lp-film" aria-labelledby="lp-video">
          <h2 id="lp-video" className="lp-h2">Tu fais déjà les efforts. Il leur manque un plan.</h2>
          <p className="lp-sub">Regarde-le en action, en 1 minute 20.</p>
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
          <h2 id="lp-etapes" className="lp-h2">Ton programme en 3 étapes</h2>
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
            <Link href="/reponses">Débuter, bien manger, voir ses résultats<ChevronRight size={20} aria-hidden /></Link>
          </div>
        </section>

        <section id="coaching" className="lp-coach" aria-labelledby="lp-coaching">
          <Satin night />
          <div className="lp-wrap">
            <h2 id="lp-coaching" className="lp-h2">Avance avec un coach pendant 6 mois</h2>
            <p className="lp-sub">Emmanuel construit ton plan, corrige tes mouvements en vidéo et l&apos;ajuste avec toi chaque semaine. Quand tu as une question, c&apos;est lui qui répond.</p>
            <a href={AUDIT_URL} target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn--lg lp-btn--clair">Réserver mon Audit Stratégique</a>
            <p className="lp-note">30 minutes en visio, sans frais. S&apos;il ne peut pas t&apos;aider, il te le dit.</p>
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
              <Link href="/reponses">Débuter la musculation</Link>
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
