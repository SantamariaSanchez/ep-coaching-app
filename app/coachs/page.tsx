import type { Metadata } from "next";
import { shareCard } from "@/lib/share-card";
import SatinPage from "@/components/public/SatinPage";
import { getCoachDirectory } from "@/lib/coach-directory";
import CoachDirectoryExplorer from "@/components/coachs/CoachDirectoryExplorer";
import { breadcrumbNode, entityGraph, FOUNDER } from "@/lib/seo-entity";

export const dynamic = "force-dynamic";

// Cette page présente les coachs. Le nom d'Emmanuel a sa propre page (/a-propos) :
// 2 pages qui visent la même recherche se gênent, Google montrait celle-ci à la
// place de la bonne (relevé du 25/12/2026).
const TITLE = "Les coachs EP Coaching, en musculation et nutrition";
const DESCRIPTION = "Qui te suit dans l'appli, ce que chaque coach sait faire, et comment commencer avec l'un d'eux.";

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
  // La bio d'Emmanuel vient de lib/seo-entity.ts : celle en base est la bio
  // d'Instagram, en anglais et en lettres décorées que ni Google ni un lecteur
  // d'écran ne lisent.
  const shown = coaches.map((c) => (c.full_name === FOUNDER.name ? { ...c, bio: FOUNDER.bio } : c));

  return (
    <SatinPage
      back
      title={isDirectory ? "Trouve ton coach" : "Ton coach"}
      line={isDirectory ? "Chacun a ses points forts, choisis selon ce qui compte pour toi." : "Celui qui lit tes bilans et qui te répond."}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(entityGraph([breadcrumbNode([{ name: "Accueil", path: "/" }, { name: "Les coachs", path: "/coachs" }])])).replace(/</g, "\\u003c") }} />
      {coaches.length === 0 ? <p className="gd-note">Aucun coach disponible pour l&apos;instant.</p> : <CoachDirectoryExplorer coaches={shown} />}
    </SatinPage>
  );
}
