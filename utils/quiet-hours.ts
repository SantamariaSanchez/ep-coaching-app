import { createAdminClient } from "@/lib/supabase-admin";
import { sanitizeWindow } from "@/lib/agenda-engine";
import { defaultQuietHours } from "@/lib/quiet-hours";

/** Les heures de silence sans réglage : le sommeil de la personne s'il est connu, 22 h à 7 h sinon. */
export async function getDefaultQuietHours(userId: string): Promise<{ start: number; end: number }> {
  const { data } = await createAdminClient().from("user_settings").select("agenda_day_start, agenda_day_end").eq("user_id", userId).maybeSingle();
  return defaultQuietHours(data?.agenda_day_start == null ? null : sanitizeWindow(data.agenda_day_start, data.agenda_day_end));
}
