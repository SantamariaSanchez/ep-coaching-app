import { createAdminClient } from "@/lib/supabase-admin";

// Jours où des personnes ont vraiment suivi leurs repas (lib/food-adherence.ts) :
// un aliment noté hors plan, ou un repas coché. Un repas pré-rempli par le plan
// ne prouve rien. Une ligne par preuve : l'appelant compte les jours.
// `clientIds` null : tout le monde (récap hebdomadaire envoyé par le cron).
// Module serveur, jamais une action : l'appelant contrôle l'accès.

export interface FollowedFoodRow {
  client_id: string;
  logged_at: string;
}

export async function readFollowedFood(clientIds: string[] | null, since: string, until?: string): Promise<{ data: FollowedFoodRow[]; error: { message: string } | null }> {
  if (clientIds && clientIds.length === 0) return { data: [], error: null };
  const admin = createAdminClient();
  const from = since.slice(0, 10);
  let logs = admin.from("food_logs").select("client_id, logged_at").is("diet_plan_meal_id", null).gte("logged_at", from);
  let checks = admin.from("meal_checks").select("client_id, log_date").gte("log_date", from);
  if (clientIds) {
    logs = logs.in("client_id", clientIds);
    checks = checks.in("client_id", clientIds);
  }
  if (until) {
    logs = logs.lte("logged_at", until);
    checks = checks.lte("log_date", until);
  }
  const [a, b] = await Promise.all([logs, checks]);
  return {
    data: [
      ...((a.data ?? []) as FollowedFoodRow[]).map((r) => ({ client_id: r.client_id, logged_at: String(r.logged_at).slice(0, 10) })),
      ...((b.data ?? []) as { client_id: string; log_date: string }[]).map((r) => ({ client_id: r.client_id, logged_at: String(r.log_date).slice(0, 10) })),
    ],
    error: a.error,
  };
}
