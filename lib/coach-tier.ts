import { cache } from "react";
import { createAdminClient } from "@/lib/supabase-admin";

// Formule d'un coach (voir supabase/migrations/20261015_coach_platform_plan.sql).
// Standard 20 € : le suivi des clients. Premium 200 € : en plus la création
// de contenu, les 5 formations, les lives et l'IA. Le fondateur, les coachs
// en accès gratuit (testeurs) et les comptes antérieurs gardent tout.
export type CoachTier = "standard" | "premium";

export const getCoachTier = cache(async function getCoachTier(userId: string): Promise<CoachTier> {
  try {
    const { data } = await createAdminClient()
      .from("profiles")
      .select("role, is_platform_owner, platform_plan")
      .eq("id", userId)
      .maybeSingle();
    const p = data as { role: string | null; is_platform_owner: boolean | null; platform_plan: string | null } | null;
    if (!p || p.role !== "coach" || p.is_platform_owner) return "premium";
    return p.platform_plan === "standard" ? "standard" : "premium";
  } catch {
    return "premium";
  }
});
