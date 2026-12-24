import type { Metadata } from "next";
import SatinPage from "@/components/public/SatinPage";
import { getCoachDirectory } from "@/lib/coach-directory";
import CoachDirectoryExplorer from "@/components/coachs/CoachDirectoryExplorer";
import { SANTAMARIA_SOCIALS } from "@/lib/brand-links";
import { FOUNDER, FOUNDER_REF } from "@/lib/seo-entity";

export const dynamic = "force-dynamic";

// Titre/description enrichis du nom (audit SEO 2026-09-17, retour direct :
// "quand on cherche mon nom [...] il faut qu'on ressorte en haut") : cette
// page affiche déjà Emmanuel Santamaria Sanchéz visiblement (CoachDirectoryExplorer,
// seul coach humain à ce jour), mais son nom n'apparaissait dans aucune
// balise title/description alors que c'est la page la plus directement
// pertinente pour une recherche sur son nom propre.
const TITLE = "Emmanuel Santamaria Sanchéz, coach EP Coaching";
const DESCRIPTION =
  "Qui t'accompagne chez EP Coaching : Emmanuel Santamaria Sanchéz, coach en musculation et nutrition, et sur quoi il peut t'aider.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/coachs" },
  openGraph: { url: "/coachs", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

// Axe 5 (VISION.md) : annuaire public, accessible sans compte, pour qu'un
// visiteur trouve le bon coach avant de s'inscrire — plutôt que d'atterrir
// systématiquement chez le même coach par défaut.
//
// getCoachDirectory() exclut les coachs IA par défaut : ils restent réservés
// à l'espace connecté (voir la justification dans lib/coach-directory.ts).
// Tant qu'aucun coach tiers humain n'a rejoint la plateforme, cette page ne
// montre donc qu'un seul coach, d'où le titre et l'intro qui s'adaptent au
// nombre réel plutôt que de promettre un annuaire qui n'existe pas encore.
export default async function CoachsDirectoryPage() {
  const coaches = await getCoachDirectory();
  const isDirectory = coaches.length > 1;
  // GEO/SEO (retour direct 2026-09-18) : cette page a déjà le titre/desc
  // portant son nom (voir plus haut), mais aucune donnée structurée
  // n'associait "Emmanuel Santamaria Sanchéz" à un vrai schema.org Person — le seul
  // endroit qui le fait (app/page.tsx) le décrit en 3 mots dans un champ
  // `founder`, pas avec sa vraie bio. Ici, la bio/spécialités réelles
  // viennent directement de la base (getCoachDirectory), jamais inventées.
  // Uniquement dans le cas mono-coach (aujourd'hui le seul cas réel) : avec
  // plusieurs coachs, il faudrait choisir lequel schématiser, ce n'est plus
  // évident.
  const soloCoach = !isDirectory ? coaches[0] : null;
  const personStructuredData = soloCoach
    ? {
        "@context": "https://schema.org",
        "@type": "Person",
        // Même entité que le graphe du site (lib/seo-entity.ts) : nom public
        // fixe, jamais le nom saisi en base (qui pourrait être le nom légal).
        "@id": FOUNDER_REF["@id"],
        name: FOUNDER.name,
        jobTitle: "Coach en bodybuilding",
        description: soloCoach.bio ?? DESCRIPTION,
        ...(soloCoach.avatar_url ? { image: soloCoach.avatar_url } : {}),
        ...(soloCoach.specializations.length > 0 ? { knowsAbout: soloCoach.specializations } : {}),
        sameAs: SANTAMARIA_SOCIALS,
        worksFor: { "@type": "Organization", name: "EP Coaching", url: "https://ep-coaching.vercel.app" },
      }
    : null;

  return (
    <SatinPage
      back
      title={isDirectory ? "Trouve ton coach" : "Ton coach"}
      line={isDirectory ? "Chacun a ses points forts, choisis selon ce qui compte pour toi." : "Celui qui lit tes bilans et qui te répond."}
    >
      {personStructuredData && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personStructuredData).replace(/</g, "\\u003c") }} />
      )}
      {coaches.length === 0 ? <p className="gd-note">Aucun coach disponible pour l&apos;instant.</p> : <CoachDirectoryExplorer coaches={coaches} />}
    </SatinPage>
  );
}
