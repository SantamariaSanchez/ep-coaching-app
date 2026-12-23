import { createAdminClient } from "@/lib/supabase-admin";
import { type AdCampaign } from "@/lib/ad-campaigns-shared";

export * from "@/lib/ad-campaigns-shared";

const SELECT_COLUMNS =
  "id, coach_id, name, platform, objective, status, budget_daily, budget_total, spend_total, impressions, clicks, leads, revenue_generated, start_date, end_date, notes, stopped_reason, created_at, updated_at";

export async function getCoachAdCampaigns(coachId: string): Promise<AdCampaign[]> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("ad_campaigns")
      .select(SELECT_COLUMNS)
      .eq("coach_id", coachId)
      .order("status", { ascending: true }) // 'active' < 'pausee' < 'terminee' alphabétiquement : actives en premier
      .order("created_at", { ascending: false });
    return (data as AdCampaign[]) ?? [];
  } catch {
    return [];
  }
}
