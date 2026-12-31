import Link from "next/link";
import Satin from "@/components/landing/Satin";
import SatinPage, { Asks } from "@/components/public/SatinPage";
import { FOUNDER, SHOWCASE_URL } from "@/lib/seo-entity";

// Gabarit des pages publiques de contenu (À propos, pages locales) :
// lisible sur téléphone, un seul appel à l'action, maillage vers l'accueil.
// L'étiquette au-dessus du titre n'est plus affichée (2026-11-17) : le titre parle seul.
// La prop reste acceptée pour ne pas casser les pages qui la passent encore.
export default function PublicPage({
  title,
  intro,
  children,
  jsonLd,
  back,
}: {
  eyebrow?: string;
  /** Une page qu'on ouvre depuis une liste garde un retour vers elle. */
  back?: string;
  title: string;
  intro: string;
  children: React.ReactNode;
  jsonLd: object;
}) {
  return (
    <SatinPage title={title} line={intro} back={back}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <article className="gd-text">{children}</article>
      <aside className="gd-next">
        <Satin night />
        <h2>L&apos;appli est à toi pendant 60 jours</h2>
        <p>Sans carte bancaire. Après, tu continues avec un coach ou tu t&apos;arrêtes.</p>
        <Link href="/auth/client" className="gd-btn">Créer mon compte</Link>
      </aside>
      <nav aria-label="Plus sur EP Coaching" className="gd-more">
        <Link href="/">Accueil</Link>
        <Link href="/a-propos">À propos</Link>
        <Link href="/coach-sportif-annecy">Coach sportif à Annecy</Link>
        <Link href="/reponses">Débuter la muscu</Link>
        <Link href="/diagnostic">Diagnostic</Link>
        <Link href="/coachs">Les coachs</Link>
        <Link href="/outils">Calculateurs</Link>
        <Link href="/support">Nous écrire</Link>
        <a href={SHOWCASE_URL} target="_blank" rel="noopener">Le site</a>
      </nav>
      <p className="gd-under">© EP Coaching, {FOUNDER.legalName} EI, Annecy</p>
    </SatinPage>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function FaqList({ faqs }: { faqs: readonly { q: string; a: string }[] }) {
  return <Asks items={faqs} />;
}
