import type { Metadata } from "next";
import { shareCard } from "@/lib/share-card";
import Link from "next/link";
import SatinPage from "@/components/public/SatinPage";
import { getPublicVictories } from "@/utils/community";

export const dynamic = "force-dynamic";

// MASTERCLASS (audit métadonnées SEO, 2026-08-16) : page de preuve sociale
// publique, aucun titre/description dédié jusqu'ici.
const TITLE = "Réussites des membres | EP Coaching";
const DESCRIPTION = "De vraies transformations partagées par des membres EP Coaching, publiées avec leur accord explicite.";

// Tant qu'aucune membre n'a rien partagé, la page n'a rien à montrer à Google.
export async function generateMetadata(): Promise<Metadata> {
  const empty = (await getPublicVictories()).length === 0;
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: "/reussites" },
    ...(empty ? { robots: { index: false, follow: true } } : {}),
    ...shareCard({ url: "/reussites", title: TITLE, description: DESCRIPTION }),
  };
}

function fmtDate(d: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(d));
}

// Item 44 : mur de réussites publiques, sans compte — uniquement les
// victoires que leur auteur a explicitement rendues publiques (voir la
// case à cocher dans CommunityFeed.tsx). Jamais de nom de famille, jamais
// de contenu affiché par défaut.
export default async function ReussitesPage() {
  const victories = await getPublicVictories();

  return (
    <SatinPage back title="Leurs réussites" line="Écrites par elles, affichées avec leur accord.">
      {victories.length === 0 ? (
        <div className="gd-text">
          <p className="gd-lead">Je démarre, il n&apos;y a encore rien ici.</p>
          <p>Les premières réussites arriveront quand des membres voudront bien les partager. Je n&apos;en inventerai aucune.</p>
          <Link href="/auth/client" className="ep-btn-primary gd-go">Commencer dans l&apos;appli</Link>
        </div>
      ) : victories.map((v) => (
        <article key={v.id} className="gd-win">
          <p>{v.content}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {v.image_url && <img src={v.image_url} alt={`Photo de la réussite de ${v.author_first_name}`} />}
          <small>{v.author_first_name}, le {fmtDate(v.created_at)}</small>
        </article>
      ))}
    </SatinPage>
  );
}
