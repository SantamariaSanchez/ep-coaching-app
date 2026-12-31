import { NextResponse } from "next/server";
import { getLeadMagnetSlugByAnyKeyword } from "@/lib/lead-magnets";
import { inviteCode, openedFromInstagram, parseGuideCode, verifyInvite } from "@/lib/guide-access";
import { createAdminClient } from "@/lib/supabase-admin";
import { isBotUserAgent } from "@/lib/visit-tracking";

// Le lien qu'Emmanuel envoie en DM : ep-coaching.vercel.app/g/131-k3f9x2ab.
// Le numéro seul ne suffit pas (il est dit dans le reel, tout le monde le
// connaît) : sans le code, on arrive sur /ressources, qui n'ouvre rien.
// Chaque clic est compté (page_visits, chemin /g/131) : le Studio affiche
// combien de personnes ont ouvert le guide envoyé en DM.

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const origin = new URL(req.url).origin;
  const ua = req.headers.get("user-agent");
  const { keyword, code: invite } = parseGuideCode(decodeURIComponent(code));
  const slug = await getLeadMagnetSlugByAnyKeyword(keyword).catch(() => null);
  const open = !!slug && (verifyInvite(slug, invite) || openedFromInstagram(ua));
  if (!slug || !open) return NextResponse.redirect(`${origin}/ressources`, 307);
  if (!isBotUserAgent(ua)) {
    try {
      await createAdminClient()
        .from("page_visits")
        .insert({ path: `/g/${keyword.slice(0, 12)}`, referrer_host: null, utm_source: "instagram" });
    } catch {
      // un clic perdu ne doit jamais bloquer l'accès au guide
    }
  }
  const lien = inviteCode(slug);
  return NextResponse.redirect(`${origin}/ressources/${slug}?src=instagram${lien ? `&lien=${lien}` : ""}`, 307);
}
