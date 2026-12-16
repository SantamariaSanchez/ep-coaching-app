import { createAdminClient } from "@/lib/supabase-admin";
import { sanitizePipeline, type PipelineStage } from "@/lib/lead-pipeline";

// Lecture / écriture du pipeline de leads configuré (user_settings.lead_pipeline,
// 20261216d). Serveur uniquement. Sans configuration ou avant la migration :
// le pipeline par défaut.
export async function getLeadPipeline(userId: string): Promise<PipelineStage[]> {
  try {
    const { data } = await createAdminClient()
      .from("user_settings")
      .select("lead_pipeline")
      .eq("user_id", userId)
      .maybeSingle();
    return sanitizePipeline((data as { lead_pipeline?: unknown } | null)?.lead_pipeline);
  } catch {
    return sanitizePipeline(null);
  }
}
