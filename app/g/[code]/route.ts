import { NextResponse } from "next/server";
import { getLeadMagnetSlugByAnyKeyword } from "@/lib/lead-magnets";
import { createAdminClient } from "@/lib/supabase-admin";
import { guideSource } from "@/lib/guide-number";
import { isBotUserAgent } from "@/lib/visit-tracking";

// Lien court d'un guide par son numéro : ep-coaching.vercel.app/g/131.
// Pour répondre à un commentaire « 131 » sous un reel avec un lien propre,
// attribué à Instagram dans les leads (ou au réseau donné par ?src). Numéro
// inconnu : la page qui redonne la case du numéro.
// Depuis le 25/11, chaque clic est compté (page_visits, chemin /g/131) :
// le Studio affiche combien de personnes ont ouvert le guide envoyé en DM.

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { origin, searchParams } = new URL(req.url);
  const source = guideSource(searchParams.get("src"));
  const clean = decodeURIComponent(code).trim();
  const slug = await getLeadMagnetSlugByAnyKeyword(clean).catch(() => null);
  if (slug && !isBotUserAgent(req.headers.get("user-agent"))) {
    try {
      await createAdminClient()
        .from("page_visits")
        .insert({ path: `/g/${clean.slice(0, 12)}`, referrer_host: null, utm_source: source });
    } catch {
      // un clic perdu ne doit jamais bloquer l'accès au guide
    }
  }
  const target = slug ? `/ressources/${slug}?src=${source}` : `/ressources?numero=${encodeURIComponent(clean.slice(0, 12))}`;
  return NextResponse.redirect(`${origin}${target}`, 307);
}
