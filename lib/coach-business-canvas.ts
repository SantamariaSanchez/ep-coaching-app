import { createAdminClient } from "@/lib/supabase-admin";
import { type BusinessCanvas } from "@/lib/coach-business-canvas-shared";

export * from "@/lib/coach-business-canvas-shared";

export async function getBusinessCanvas(coachId: string): Promise<BusinessCanvas | null> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("coach_business_canvas")
      .select("coach_id, value_proposition, customer_segments, channels, customer_relationships, revenue_streams, key_resources, key_activities, key_partners, cost_structure, updated_at")
      .eq("coach_id", coachId)
      .maybeSingle();
    return (data as BusinessCanvas) ?? null;
  } catch {
    return null;
  }
}
