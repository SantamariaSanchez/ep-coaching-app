import { NextResponse } from "next/server";
import { AUDIT_CLICK_PATH, SOURCES, auditRedirect, isAuditLink, sourceRedirect, trackedClickPath } from "@/lib/source-links";
import { createAdminClient } from "@/lib/supabase-admin";
import { isBotUserAgent, isTeamDevice } from "@/lib/visit-tracking";

// Liens de bio et de mail suivis : voir lib/source-links.ts.

/** Enregistre le clic ; une erreur ne bloque jamais la redirection. */
async function countClick(req: Request, source: string, path: string) {
  if (isBotUserAgent(req.headers.get("user-agent")) || isTeamDevice(req.headers.get("cookie"))) return;
  try {
    await createAdminClient()
      .from("page_visits")
      .insert({ path, referrer_host: null, utm_source: SOURCES[source.toLowerCase()] });
  } catch {
    // un clic perdu ne doit jamais bloquer l'accès à la page
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ source: string; path?: string[] }> }) {
  const { source, path } = await params;
  const origin = new URL(req.url).origin;

  // /s/<réseau>/audit : on compte le clic puis on part sur Calendly.
  if (isAuditLink(path ?? [])) {
    const target = auditRedirect(source);
    if (target) {
      await countClick(req, source, AUDIT_CLICK_PATH);
      return NextResponse.redirect(target, 307);
    }
  }

  const target = sourceRedirect(source, path ?? []);
  if (target) await countClick(req, source, trackedClickPath(path ?? [], source));
  return NextResponse.redirect(`${origin}${target ?? "/"}`, 307);
}
