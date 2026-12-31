"use server";

import { revalidatePath } from "next/cache";
import { guardOwnProgram } from "@/lib/own-program-guard";
import { createAdminClient } from "@/lib/supabase-admin";
import { getActiveProgram, saveProgramForClient } from "@/utils/programs";
import { buildLighterProgram, lighterChoices } from "@/lib/lighter-program";
import { PAIN_ZONE_KEYS, withoutExercises, withPainZones, type PainZone } from "@/lib/pain-program";
import { syncSessionBlocks } from "@/utils/program-agenda";
import type { ProgramInput } from "@/utils/programs";

// Passer son programme en 2 ou 3 séances, et revenir au complet (24/12).
// Réservé à qui fait son propre programme : le coach pour lui-même et les
// membres gratuits. Une cliente accompagnée en parle à son coach.

function revalidateAll() {
  for (const p of ["/dashboard/coach/moi/programme", "/dashboard/coach/moi/agenda", "/dashboard/coach", "/dashboard/client/program", "/dashboard/client/agenda", "/dashboard/client"]) revalidatePath(p);
}

export async function applyLighterProgram(sessions: number): Promise<{ error?: string; previousId?: string }> {
  const own = await guardOwnProgram();
  if ("error" in own) return own;
  const program = await getActiveProgram(own.userId, { includeCoachNotes: true, raw: true });
  if (!program) return { error: "Aucun programme actif." };
  if (!lighterChoices(program.days.length).includes(sessions)) return { error: "Choix invalide." };
  return swapProgram(own, program.id, buildLighterProgram(program, sessions));
}

/** Elle passe cet exercice à chaque fois : il part du programme, « Annuler » le remet. */
export async function dropExercise(name: string): Promise<{ error?: string; previousId?: string }> {
  const own = await guardOwnProgram();
  if ("error" in own) return own;
  const program = await getActiveProgram(own.userId, { includeCoachNotes: true, raw: true });
  if (!program) return { error: "Aucun programme actif." };
  const input = typeof name === "string" ? withoutExercises(program, [name]) : null;
  return input ? swapProgram(own, program.id, input) : { error: "Garde au moins un exercice." };
}

const zonesFrom = (raw: unknown) => PAIN_ZONE_KEYS.filter((z): z is PainZone => Array.isArray(raw) && raw.includes(z));

async function savePain(userId: string, zones: PainZone[]): Promise<boolean> {
  const admin = createAdminClient();
  // Lecture ratée : on n'écrit pas par-dessus ce qu'elle avait raconté.
  const { data, error } = await admin.from("client_intake").select("injuries").eq("client_id", userId).maybeSingle();
  if (error) return false;
  const res = await admin.from("client_intake")
    .upsert({ client_id: userId, injuries: withPainZones((data as { injuries: string | null } | null)?.injuries, zones), updated_at: new Date().toISOString() }, { onConflict: "client_id" });
  return !res.error;
}

/**
 * Ce qui lui fait mal : écrit dans sa fiche (les prochains programmes en
 * tiennent compte), et les exercices qu'elle a cochés sont mis de côté.
 */
export async function setPain(raw: string[], names: string[]): Promise<{ error?: string; previousId?: string }> {
  const own = await guardOwnProgram();
  if ("error" in own) return own;
  const zones = zonesFrom(raw);
  if (!(await savePain(own.userId, zones))) return { error: "Ça n'a pas été enregistré, réessaie." };
  const program = await getActiveProgram(own.userId, { includeCoachNotes: true, raw: true });
  const input = program && Array.isArray(names) && names.length ? withoutExercises(program, names) : null;
  if (program && names.length && !input) return { error: "Garde au moins un exercice." };
  if (!program || !input) { revalidateAll(); return {}; }
  return swapProgram(own, program.id, input);
}

/** « Remettre » ou « Annuler » : le programme d'avant, et les zones d'avant. */
export async function bringBackExercises(programId: string, raw: string[]): Promise<{ error?: string }> {
  const res = await restoreProgram(programId);
  if (res.error) return res;
  const own = await guardOwnProgram();
  if ("error" in own) return own;
  return (await savePain(own.userId, zonesFrom(raw))) ? {} : { error: "Ça n'a pas été enregistré, réessaie." };
}

type Own = Exclude<Awaited<ReturnType<typeof guardOwnProgram>>, { error: string }>;

async function swapProgram(own: Own, previousId: string, input: ProgramInput): Promise<{ error?: string; previousId?: string }> {
  const res = await saveProgramForClient(own.supabase, own.userId, input);
  if (res.error) {
    // L'ancien programme a pu être désactivé avant l'échec : on le remet.
    await own.supabase.from("programs").update({ is_active: true }).eq("id", previousId).eq("client_id", own.userId);
    return res;
  }
  await syncSessionBlocks(own.supabase, own.userId, input.days);
  revalidateAll();
  return { previousId };
}

/** Remet un ancien programme de la même personne (« Annuler », « Revenir au complet »). */
export async function restoreProgram(programId: string): Promise<{ error?: string }> {
  const own = await guardOwnProgram();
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
