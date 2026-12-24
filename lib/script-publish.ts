import type { createAdminClient } from "@/lib/supabase-admin";
import { isWrittenPlatform } from "@/lib/written-content";
import { trashCutoff } from "@/lib/script-trash";
import { currentHook } from "@/lib/claude-writing-policy";

// Publier et rouvrir un script (23/12/2026). Avant, « Publié » supprimait la
// ligne : le filtre Publié restait vide, un clic par erreur perdait le texte,
// et les leads amenés par ce reel perdaient leur origine (clé étrangère remise
// à null). Désormais le script passe au statut « publie » : il quitte les listes,
// se récupère cinq jours dans la corbeille, puis s'efface. Une seule implémentation pour le Studio et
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
  const { data: script } = await admin.from("coach_scripts").select("title, platform").eq("id", id).eq("coach_id", coachId).eq("status", "publie").maybeSingle();
  if (!script) return { error: "Script introuvable." };
  const status = to ?? reopenedStatus(script.platform as string | null);
  const { data: moved, error } = await admin
    .from("coach_scripts")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("coach_id", coachId)
    .eq("status", "publie")
    .select("id")
    .maybeSingle();
  if (error || !moved) return { error: "Impossible de le rouvrir, réessaie." };

  // La publication n'a pas eu lieu : sa ligne la plus récente sort du journal,
  // sinon l'objectif du jour resterait compté.
  let q = admin.from("content_published_log").select("id").eq("coach_id", coachId).eq("title", script.title as string);
  if (script.platform) q = q.eq("platform", script.platform as string);
  const { data: log } = await q.order("published_at", { ascending: false }).limit(1).maybeSingle();
  if (log) await admin.from("content_published_log").delete().eq("id", log.id).eq("coach_id", coachId);
  return { status };
}

/**
 * Efface les scripts sortis de la corbeille (lib/script-trash.ts). Ceux qui ont
 * amené un lead gardent leur ligne, invisible dans le Studio : la supprimer
 * ferait perdre au lead le reel d'où il vient (origin_script_id repasse à null).
 */
export async function purgeScriptTrash(admin: Admin, now = new Date()): Promise<{ deleted: number; kept: number; error?: string }> {
  const { data, error } = await admin.from("coach_scripts").select("id").eq("status", "publie").lt("updated_at", trashCutoff(now)).order("updated_at").limit(200);
  if (error) return { deleted: 0, kept: 0, error: error.message };
  const ids = ((data ?? []) as { id: string }[]).map((r) => r.id);
  if (!ids.length) return { deleted: 0, kept: 0 };
  const { data: leads, error: leadsError } = await admin.from("leads").select("origin_script_id").in("origin_script_id", ids);
  // Sans savoir quels scripts ont amené un lead, on n'efface rien.
  if (leadsError) return { deleted: 0, kept: 0, error: leadsError.message };
  const used = new Set(((leads ?? []) as { origin_script_id: string }[]).map((l) => l.origin_script_id));
  const gone = ids.filter((id) => !used.has(id));
  if (!gone.length) return { deleted: 0, kept: used.size };
  // Le statut et la date sont revérifiés : un script rouvert entre-temps reste.
  const { error: delError } = await admin.from("coach_scripts").delete().in("id", gone).eq("status", "publie").lt("updated_at", trashCutoff(now));
  return delError ? { deleted: 0, kept: used.size, error: delError.message } : { deleted: gone.length, kept: used.size };
}
