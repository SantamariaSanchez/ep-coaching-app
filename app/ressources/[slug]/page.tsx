import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import type { Metadata } from "next";
import { guideShareImage, shareCard } from "@/lib/share-card";
import { getLeadMagnet } from "@/lib/lead-magnets";
import LeadMagnetLanding from "@/components/ressources/LeadMagnetLanding";
import { answerGuide, openGuide, payGuide, submitLead } from "../actions";
import { GUIDE_COOKIE, inviteCode, openedFromInstagram, toTeaser, verifyGuideKey, verifyInvite } from "@/lib/guide-access";
import { getProfile, getUser } from "@/utils/auth";
import { APP_URL } from "@/lib/app-url";
import { GUIDE_PRICE_LABEL } from "@/lib/guide-price";


// Un guide ne s'affiche qu'à quelqu'un qui a reçu son lien en DM (25/12/2026).
// Tous les autres (recherche Google, vieux post LinkedIn, adresse tapée)
// arrivent sur /ressources, qui ne montre ni titre ni contenu.
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const robots = { index: false, follow: false };
  const lien = one((await searchParams).lien);
  const magnet = verifyInvite(slug, lien) ? await getLeadMagnet(slug) : undefined;
  if (!magnet || !lien) return { title: "Guide | EP Coaching", robots };
  return {
    title: `${magnet.title} | EP Coaching`,
    description: magnet.hook,
    robots,
    ...shareCard({ url: `${APP_URL}/ressources/${slug}`, title: magnet.title, description: magnet.hook, type: "article", image: guideShareImage(slug, magnet.title, lien) }),
  };
}

export default async function LeadMagnetPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const query = await searchParams;
  const closed = `/ressources${one(query.src) ? `?src=${encodeURIComponent(one(query.src)!)}` : ""}`;

  const known =
    verifyInvite(slug, one(query.lien)) ||
    verifyGuideKey(slug, one(query.cle)) ||
    verifyGuideKey(slug, (await cookies()).get(GUIDE_COOKIE)?.value) ||
    openedFromInstagram((await headers()).get("user-agent"));
  if (!known) {
    // Un coach relit ce qu'il envoie.
    const user = await getUser();
    if (!user || (await getProfile(user.id))?.role !== "coach") redirect(closed);
  }

  const magnet = await getLeadMagnet(slug);
  if (!magnet) redirect(closed);

  // Seul l'aperçu part dans la page : le texte entier est renvoyé par
  // submitLead, une fois l'email laissé pour CE guide.
  return <LeadMagnetLanding teaser={toTeaser(magnet)} price={magnet.isOfficial ? GUIDE_PRICE_LABEL : null} invite={inviteCode(slug)} submitLead={submitLead} payGuide={payGuide} openGuide={openGuide} answerGuide={answerGuide} />;
}
