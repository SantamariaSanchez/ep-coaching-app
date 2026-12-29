import { NextResponse } from "next/server";
import { cronBearer } from "@/lib/cron-auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { purgeOldPosts } from "@/lib/script-publish";
import { purgeBin } from "@/lib/script-bin";

// Efface une fois par jour les posts écrits publiés depuis plus de 30 jours
// (lib/script-trash.ts), jamais une vidéo, et ce qui dort dans la corbeille
// depuis plus de 30 jours (lib/script-bin.ts). La route garde son ancien nom : la tâche
// planifiée Supabase « scripts-to-shoot-reminder » l'appelle chaque matin. Elle
// n'envoie plus aucun rappel de tournage (règle d'Emmanuel, AGENTS.md).
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admin = createAdminClient();
  const res = await purgeOldPosts(admin);
  const bin = await purgeBin(admin);
  if (bin.error) console.error("[corbeille studio]", bin.error);
  if (res.error) console.error("[posts publiés]", res.error);
  return NextResponse.json({ ok: !res.error, ...res }, { status: res.error ? 500 : 200 });
}
