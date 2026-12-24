"use server";

import { createServerSupabase } from "@/lib/supabase-server";
import { revalidatePath } from "next/cache";
import { requireCoach } from "@/lib/auth-guards";
import { saveProgramForClient, toggleActiveProgram } from "@/utils/programs";
import { syncSessionBlocks } from "@/utils/program-agenda";
import type { ProgramInput } from "@/utils/programs";

// The coach trains too — same self-serve program editor as free community
// members, just gated to role="coach" and scoped to the coach's own id.
export async function saveOwnCoachProgram(
  clientId: string,
  input: ProgramInput
): Promise<{ error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };
  if (guard.userId !== clientId) return { error: "Accès refusé." };

  const supabase = await createServerSupabase();
  const result = await saveProgramForClient(supabase, clientId, input);
  if (result.error) return result;
  await syncSessionBlocks(supabase, clientId, input.days);

  revalidatePath("/dashboard/coach/moi/programme");
  return {};
}

/** Retire son propre programme (ou le remet, bouton « Annuler »). */
export async function removeOwnCoachProgram(restore = false): Promise<{ error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };
  const res = await toggleActiveProgram(await createServerSupabase(), guard.userId, restore === true);
  revalidatePath("/dashboard/coach/moi/programme");
  return res;
}
