import { createAdminClient } from "@/lib/supabase-admin";
import { trialRecap, type TrialRecap } from "@/lib/trial-recap";

/** Lu à la fin des 60 jours seulement (écran de fin, 2 derniers mails). Une panne ne bloque ni l'un ni l'autre. */
export async function getTrialRecap(userId: string): Promise<TrialRecap | null> {
  try {
    const admin = createAdminClient();
    const [{ count }, { data }] = await Promise.all([
      admin.from("sessions").select("id", { count: "exact", head: true }).eq("client_id", userId).eq("is_completed", true),
      admin.from("personal_records").select("exercise_name, weight_kg, achieved_at").eq("client_id", userId).limit(1000),
    ]);
    return trialRecap(count ?? 0, data ?? []);
  } catch {
    return null;
  }
}
