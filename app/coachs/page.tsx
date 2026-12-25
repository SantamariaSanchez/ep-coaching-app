import type { Metadata } from "next";
import { shareCard } from "@/lib/share-card";
import SatinPage from "@/components/public/SatinPage";
import { getCoachDirectory } from "@/lib/coach-directory";
import CoachDirectoryExplorer from "@/components/coachs/CoachDirectoryExplorer";
import { entityGraph, FOUNDER, FOUNDER_REF, SITE_URL } from "@/lib/seo-entity";

export const dynamic = "force-dynamic";

// Titre/description enrichis du nom (audit SEO 2026-09-17, retour direct :
// "quand on cherche mon nom [...] il faut qu'on ressorte en haut") : cette
// page affiche déjà Emmanuel Santamaria Sanchéz visiblement (CoachDirectoryExplorer,
// seul coach humain à ce jour), mais son nom n'apparaissait dans aucune
// balise title/description alors que c'est la page la plus directement
// pertinente pour une recherche sur son nom propre.
const TITLE = "Emmanuel Santamaria Sanchéz, coach EP Coaching";
const DESCRIPTION =
  "Emmanuel Santamaria Sanchéz, coach en musculation et nutrition à Annecy : qui il accompagne et comment commencer avec lui.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/coachs" },
  ...shareCard({ url: "/coachs", title: TITLE, description: DESCRIPTION }),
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
  // Un seul coach humain aujourd'hui : la page reprend la fiche de
  // /a-propos (lib/seo-entity.ts). Sa bio en base est celle d'Instagram, en
  // anglais et en lettres décorées que ni Google ni un lecteur d'écran ne lisent.
  const solo = !isDirectory && coaches.length === 1;
  const shown = coaches.map((c) => (c.full_name === FOUNDER.name ? { ...c, bio: FOUNDER.bio } : c));

  return (
    <SatinPage
      back
      title={isDirectory ? "Trouve ton coach" : "Ton coach"}
      line={isDirectory ? "Chacun a ses points forts, choisis selon ce qui compte pour toi." : "Celui qui lit tes bilans et qui te répond."}
    >
      {solo && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(entityGraph([{ "@type": "ProfilePage", name: TITLE, url: `${SITE_URL}/coachs`, mainEntity: FOUNDER_REF }])).replace(/</g, "\\u003c") }} />
      )}
      {coaches.length === 0 ? <p className="gd-note">Aucun coach disponible pour l&apos;instant.</p> : <CoachDirectoryExplorer coaches={shown} />}
    </SatinPage>
  );
}
