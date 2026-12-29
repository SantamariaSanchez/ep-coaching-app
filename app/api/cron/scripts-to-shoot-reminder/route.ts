import { NextResponse } from "next/server";
import { cronBearer } from "@/lib/cron-auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { purgeBin } from "@/lib/script-bin";

// Efface une fois par jour ce qui est dans la corbeille du Studio (posté ou
// supprimé) depuis plus de 30 jours (lib/script-bin.ts). La route garde son ancien nom : la tâche
// planifiée Supabase « scripts-to-shoot-reminder » l'appelle chaque matin. Elle
// n'envoie plus aucun rappel de tournage (règle d'Emmanuel, AGENTS.md).
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admin = createAdminClient();
  const res = await purgeBin(admin);
  if (res.error) console.error("[corbeille studio]", res.error);
  return NextResponse.json({ ok: !res.error, ...res }, { status: res.error ? 500 : 200 });
}
