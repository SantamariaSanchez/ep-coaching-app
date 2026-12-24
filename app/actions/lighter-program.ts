"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth-guards";
import { createServerSupabase } from "@/lib/supabase-server";
import { getAccessType } from "@/utils/auth-client";
import { getActiveProgram, saveProgramForClient } from "@/utils/programs";
import { buildLighterProgram, lighterChoices } from "@/lib/lighter-program";
import { syncSessionBlocks } from "@/utils/program-agenda";

// Passer son programme en 2 ou 3 séances, et revenir au complet (24/12).
// Réservé à qui fait son propre programme : le coach pour lui-même et les
// membres gratuits. Une cliente accompagnée en parle à son coach.

type Supa = Awaited<ReturnType<typeof createServerSupabase>>;

async function guardOwn(): Promise<{ error: string } | { userId: string; supabase: Supa }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const supabase = await createServerSupabase();
  const { data: profile } = await supabase.from("profiles").select("role, subscription_status").eq("id", guard.userId).maybeSingle();
  if (!profile) return { error: "Impossible de vérifier ton accès, réessaie." };
  if (profile.role !== "coach" && getAccessType(profile) !== "membre_gratuit") return { error: "Ton programme est préparé par ton coach." };
  return { userId: guard.userId, supabase };
}

function revalidateAll() {
  for (const p of ["/dashboard/coach/moi/programme", "/dashboard/coach/moi/agenda", "/dashboard/coach", "/dashboard/client/program", "/dashboard/client/agenda", "/dashboard/client/aujourdhui", "/dashboard/client"]) revalidatePath(p);
}

export async function applyLighterProgram(sessions: number): Promise<{ error?: string; previousId?: string }> {
  const own = await guardOwn();
  if ("error" in own) return own;
  const program = await getActiveProgram(own.userId, { includeCoachNotes: true, raw: true });
  if (!program) return { error: "Aucun programme actif." };
  if (!lighterChoices(program.days.length).includes(sessions)) return { error: "Choix invalide." };
  const input = buildLighterProgram(program, sessions);
  const res = await saveProgramForClient(own.supabase, own.userId, input);
  if (res.error) {
    // L'ancien programme a pu être désactivé avant l'échec : on le remet.
    await own.supabase.from("programs").update({ is_active: true }).eq("id", program.id).eq("client_id", own.userId);
    return res;
  }
  await syncSessionBlocks(own.supabase, own.userId, input.days);
  revalidateAll();
  return { previousId: program.id };
}

/** Remet un ancien programme de la même personne (« Annuler », « Revenir au complet »). */
export async function restoreProgram(programId: string): Promise<{ error?: string }> {
  const own = await guardOwn();
  if ("error" in own) return own;
  const { data: target } = await own.supabase.from("programs").select("id").eq("id", programId).eq("client_id", own.userId).maybeSingle();
  if (!target) return { error: "Programme introuvable." };
  const { data: days } = await own.supabase.from("program_days").select("day_label, weekday").eq("program_id", programId).order("position");
  const { error } = await own.supabase.from("programs").update({ is_active: true }).eq("id", programId).eq("client_id", own.userId);
  if (error) return { error: "Impossible de remettre ce programme, réessaie." };
  await own.supabase.from("programs").update({ is_active: false }).eq("client_id", own.userId).eq("is_active", true).neq("id", programId);
  await syncSessionBlocks(own.supabase, own.userId, (days as { day_label: string; weekday: number | null }[]) ?? []);
  revalidateAll();
  return {};
}
