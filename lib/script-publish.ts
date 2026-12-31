import type { createAdminClient } from "@/lib/supabase-admin";
import { isWrittenPlatform } from "@/lib/written-content";
import { currentHook } from "@/lib/claude-writing-policy";

// Publier et rouvrir un script (23/12/2026). Avant, « Publié » supprimait la
// ligne : le filtre Publié restait vide, un clic par erreur perdait le texte,
// et les leads amenés par ce reel perdaient leur origine (clé étrangère remise
// à null). Désormais le script passe au statut « publie » : il quitte la liste à
// faire et se retrouve dans la corbeille (lib/script-bin.ts). Une seule implémentation pour le Studio et
// le connecteur Claude.

type Admin = ReturnType<typeof createAdminClient>;

export interface PublishResult {
  error?: string;
  /** Déjà publié : rien n'a été recompté. */
  already?: boolean;
  title?: string;
}

/** Où repart un script rouvert : un post écrit à publier, une vidéo déjà tournée. */
export function reopenedStatus(platform: string | null | undefined): "a_tourner" | "tourne" {
  return isWrittenPlatform(platform ?? "") ? "a_tourner" : "tourne";
}

export async function markScriptPublished(admin: Admin, coachId: string, id: string): Promise<PublishResult> {
  // Le filtre sur le statut rend le geste sûr en double clic : une seule
  // requête fait passer le script, donc une seule ligne dans le journal.
  const { data: script, error } = await admin
    .from("coach_scripts")
    .update({ status: "publie", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("coach_id", coachId)
    .neq("status", "publie")
    .select("id, title, hook, content, pillar, platform, source_reference")
    .maybeSingle();
  if (error) return { error: "Publication impossible, réessaie." };
  if (!script) {
    const { data: known } = await admin.from("coach_scripts").select("title").eq("id", id).eq("coach_id", coachId).maybeSingle();
    return known ? { already: true, title: known.title as string } : { error: "Script introuvable." };
  }

  // Journal : compte les publications du jour et garde les sujets déjà traités.
  const { error: logError } = await admin.from("content_published_log").insert({
    coach_id: coachId,
    title: script.title,
    hook: currentHook(script.content as string | null, script.hook as string | null),
    pillar: script.pillar,
    platform: script.platform,
    source_reference: script.source_reference,
  });
  if (logError) console.error("markScriptPublished log:", logError.message);
  return { title: script.title as string };
}

export async function reopenPublishedScript(admin: Admin, coachId: string, id: string, to?: "a_tourner" | "tourne"): Promise<{ error?: string; status?: "a_tourner" | "tourne" }> {
  const { data: script } = await admin.from("coach_scripts").select("title, platform, status").eq("id", id).eq("coach_id", coachId).maybeSingle();
  if (!script) return { error: "Script introuvable." };
  const from = script.status as string;
  const status = to ?? reopenedStatus(script.platform as string | null);
  const { data: moved, error } = await admin
    .from("coach_scripts")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("coach_id", coachId)
    .eq("status", from)
    .select("id")
    .maybeSingle();
  if (error || !moved) return { error: "Impossible de le rouvrir, réessaie." };
  // Tourné puis remis à tourner : il n'avait pas été posté, le journal n'a rien.
  if (from !== "publie") return { status };

  // La publication n'a pas eu lieu : sa ligne la plus récente sort du journal,
  // sinon l'objectif du jour resterait compté.
  let q = admin.from("content_published_log").select("id").eq("coach_id", coachId).eq("title", script.title as string);
  if (script.platform) q = q.eq("platform", script.platform as string);
  const { data: log } = await q.order("published_at", { ascending: false }).limit(1).maybeSingle();
  if (log) await admin.from("content_published_log").delete().eq("id", log.id).eq("coach_id", coachId);
  return { status };
}

/** Titres de reels déjà pris : ceux du Studio, et ceux postés ces 3 derniers mois même si la corbeille a été vidée. */
export async function takenReelTitles(admin: Admin, coachId: string, exceptId?: string): Promise<string[]> {
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const [{ data: live }, { data: log }] = await Promise.all([
    admin.from("coach_scripts").select("id, title").eq("coach_id", coachId).eq("platform", "reel").limit(1000),
    admin.from("content_published_log").select("title").eq("coach_id", coachId).eq("platform", "reel").gte("published_at", since).limit(1000),
  ]);
  const rows = (live ?? []) as { id: string; title: string | null }[];
  const own = rows.find((r) => r.id === exceptId)?.title;
  return [...rows.filter((r) => r.id !== exceptId), ...((log ?? []) as { title: string | null }[]).filter((r) => r.title !== own)].flatMap((r) => (r.title ? [r.title] : []));
}
