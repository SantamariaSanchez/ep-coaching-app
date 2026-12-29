import { NextResponse } from "next/server";
import { cronBearer } from "@/lib/cron-auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { binUntouchedForAll, purgeBin } from "@/lib/script-bin";

// Une fois par jour : met à la corbeille les scripts que personne n'a touchés
// (« Corbeille après », réglé par le coach), puis efface ce qui y est depuis
// plus de 30 jours (lib/script-bin.ts). La route garde son ancien nom : la tâche
// planifiée Supabase « scripts-to-shoot-reminder » l'appelle chaque matin. Elle
// n'envoie plus aucun rappel de tournage (règle d'Emmanuel, AGENTS.md).
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admin = createAdminClient();
  const old = await binUntouchedForAll(admin);
  const res = await purgeBin(admin);
  const error = old.error ?? res.error;
  if (error) console.error("[corbeille studio]", error);
  return NextResponse.json({ ok: !error, ...res, moved: old.moved, ...(error ? { error } : {}) }, { status: error ? 500 : 200 });
}
