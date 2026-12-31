import { createServerSupabase } from "@/lib/supabase-server";
import { addDaysIso } from "@/lib/program-week";
import { parisDateStr } from "@/lib/schedule-time";

/** Ses séances faites sur 4 semaines, et si elle en notait déjà avant. Une lecture ratée ne propose rien. */
export async function getSessionRhythm(clientId: string): Promise<{ done28d: number; since28d: boolean } | null> {
  const supabase = await createServerSupabase();
  const since = addDaysIso(parisDateStr(new Date()), -27);
  const done = () => supabase.from("sessions").select("id", { count: "exact", head: true }).eq("client_id", clientId).eq("is_completed", true);
  const [recent, before] = await Promise.all([done().gte("session_date", since), done().lt("session_date", since)]);
  if (recent.error || before.error) return null;
  return { done28d: recent.count ?? 0, since28d: (before.count ?? 0) > 0 };
}
