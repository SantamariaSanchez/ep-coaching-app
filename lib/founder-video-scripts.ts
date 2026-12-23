import { createAdminClient } from "@/lib/supabase-admin";
import { type FounderVideoScript } from "@/lib/founder-video-scripts-shared";

export * from "@/lib/founder-video-scripts-shared";

export async function getFounderVideoScripts(): Promise<FounderVideoScript[]> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("founder_video_scripts")
      .select(
        "id, formation_num, formation_title, section_key, section_title, module_num, module_title, video_num, video_title, script_content, word_count, target_duration_minutes, status, youtube_url, notes, order_seq, updated_at"
      )
      .order("order_seq", { ascending: true });
    return (data as FounderVideoScript[]) ?? [];
  } catch {
    return [];
  }
}
