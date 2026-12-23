import { NextResponse } from "next/server";
import { cronBearer } from "@/lib/cron-auth";

// Rappel coupé le 23/12/2026. Règle d'Emmanuel (AGENTS.md) : ne jamais lui
// demander ni lui rappeler de filmer, un script qui traîne est un script à
// réécrire (lib/script-staleness.ts). La route reste pour la tâche planifiée
// Supabase « scripts-to-shoot-reminder », qui l'appelle encore chaque jour.
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, disabled: true, notified: 0 });
}
