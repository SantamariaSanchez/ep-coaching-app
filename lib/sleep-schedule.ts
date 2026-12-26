import { createServerSupabase } from "@/lib/supabase-server";

export interface SleepSchedule {
  targetBedtime: string | null;
  targetWakeTime: string | null;
}

/** L'heure de coucher et de lever visées. Une erreur rend du vide, jamais une page cassée. */
export async function getSleepSchedule(userId: string): Promise<SleepSchedule> {
  try {
    const supabase = await createServerSupabase();
    const { data } = await supabase
      .from("profiles")
      .select("target_bedtime, target_wake_time")
      .eq("id", userId)
      .maybeSingle();
    return {
      targetBedtime: (data?.target_bedtime as string | null) ?? null,
      targetWakeTime: (data?.target_wake_time as string | null) ?? null,
    };
  } catch {
    return { targetBedtime: null, targetWakeTime: null };
  }
}
