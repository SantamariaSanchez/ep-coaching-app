import { NextResponse } from "next/server";
import { cronBearer } from "@/lib/cron-auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { purgeScriptTrash } from "@/lib/script-publish";

// Vide la corbeille du Studio une fois par jour (scripts publiés depuis plus de
// cinq jours, lib/script-trash.ts). La route garde son ancien nom : la tâche
// planifiée Supabase « scripts-to-shoot-reminder » l'appelle chaque matin. Elle
// n'envoie plus aucun rappel de tournage (règle d'Emmanuel, AGENTS.md).
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const res = await purgeScriptTrash(createAdminClient());
  if (res.error) console.error("[corbeille studio]", res.error);
  return NextResponse.json({ ok: !res.error, ...res }, { status: res.error ? 500 : 200 });
}
