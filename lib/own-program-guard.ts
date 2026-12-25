import "server-only";
import { requireAuth } from "@/lib/auth-guards";
import { createServerSupabase } from "@/lib/supabase-server";
import { getAccessType } from "@/utils/auth-client";

type Supa = Awaited<ReturnType<typeof createServerSupabase>>;

/** Qui fait son propre programme : le coach pour lui-même et les membres sans coach. */
export async function guardOwnProgram(): Promise<{ error: string } | { userId: string; supabase: Supa }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const supabase = await createServerSupabase();
  const { data: profile } = await supabase.from("profiles").select("role, subscription_status").eq("id", guard.userId).maybeSingle();
  if (!profile) return { error: "Impossible de vérifier ton accès, réessaie." };
  if (profile.role !== "coach" && getAccessType(profile) !== "membre_gratuit") return { error: "Ton programme est préparé par ton coach." };
  return { userId: guard.userId, supabase };
}
