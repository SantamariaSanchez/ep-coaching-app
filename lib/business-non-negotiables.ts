import { createAdminClient } from "@/lib/supabase-admin";
import { addDaysToDate } from "@/lib/weekly-review-helpers";
import { emptyDay, type NonNegotiablesDay } from "@/lib/business-habits";

// Lecture en base de la page Stratégie du coach : ses gestes du jour et ce qui
// s'est passé sur 7 jours. Les pas n'y sont pas : ils sont déjà suivis ailleurs.

/** Les jours notés, du plus ancien au plus récent (aucune ligne pour un jour vide). */
export async function getHabitDays(coachId: string, today: string, days = 120): Promise<NonNegotiablesDay[]> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("business_non_negotiables_log")
    .select("log_date, reading_pages, mindfulness_minutes, objectives_morning, objectives_midday, objectives_evening, content_minutes, content_posts, outreach_conversations")
    .eq("coach_id", coachId)
    .gte("log_date", addDaysToDate(today, -days))
    .lte("log_date", today)
    .order("log_date");
  return (data ?? []).map((row) => ({
    ...emptyDay(row.log_date),
    readingPages: row.reading_pages,
    mindfulnessMinutes: row.mindfulness_minutes,
    objectivesMorning: row.objectives_morning,
    objectivesMidday: row.objectives_midday,
    objectivesEvening: row.objectives_evening,
    contentMinutes: row.content_minutes,
    contentPosts: row.content_posts,
    outreachConversations: row.outreach_conversations,
  }));
}

export interface WeeklyBusinessStats {
  /** Publiés, tous réseaux confondus, au jour où le coach a touché « Publié ». */
  published: number;
  /** Les leads arrivent sur les guides de la plateforme : seul son propriétaire les voit. */
  leads: number | null;
  calls: number;
  sales: number;
}

export async function getWeeklyBusinessStats(coachId: string, today: string, owner: boolean): Promise<WeeklyBusinessStats> {
  const from = addDaysToDate(today, -6);
  const admin = createAdminClient();
  const [posts, leads, calls] = await Promise.all([
    admin.from("content_published_log").select("id", { count: "exact", head: true }).eq("coach_id", coachId).gte("published_at", `${from}T00:00:00Z`),
    owner ? admin.from("leads").select("id", { count: "exact", head: true }).gte("created_at", `${from}T00:00:00Z`) : null,
    admin.from("sales_calls").select("closed").eq("coach_id", coachId).gte("call_date", from).lte("call_date", today),
  ]);
  return {
    published: posts.count ?? 0,
    leads: leads ? leads.count ?? 0 : null,
    calls: calls.data?.length ?? 0,
    sales: (calls.data ?? []).filter((c) => c.closed === true).length,
  };
}
