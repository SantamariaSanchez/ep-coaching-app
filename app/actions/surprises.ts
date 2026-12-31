"use server";

import { getUser } from "@/utils/auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { SURPRISES, daysHere, surpriseOf } from "@/lib/surprises";

/** Une surprise trouvée : ses points, une seule fois (contrainte unique du journal de points). */
export async function findSurpriseAction(id: string): Promise<{ fresh: boolean; found: number; total: number }> {
  const none = { fresh: false, found: 0, total: SURPRISES.length };
  const user = await getUser();
  const s = surpriseOf(id);
  if (!user || !s) return none;
  const admin = createAdminClient();
  const { error } = await admin.from("gamification_points").insert({ client_id: user.id, points: s.points, reason: "Surprise trouvée", source_type: "surprise", source_id: s.id });
  if (error) return none;
  const { count } = await admin.from("gamification_points").select("id", { count: "exact", head: true }).eq("client_id", user.id).eq("source_type", "surprise");
  return { fresh: true, found: count ?? 1, total: SURPRISES.length };
}

/** Depuis combien de jours je suis là, et combien de séances finies. */
export async function myPathAction(): Promise<{ days: number; sessions: number } | null> {
  const user = await getUser();
  if (!user) return null;
  const admin = createAdminClient();
  const [{ count }, me] = await Promise.all([
    admin.from("sessions").select("id", { count: "exact", head: true }).eq("client_id", user.id).eq("is_completed", true),
    admin.auth.admin.getUserById(user.id),
  ]);
  return { days: me.data.user ? daysHere(me.data.user.created_at, new Date()) : 1, sessions: count ?? 0 };
}
