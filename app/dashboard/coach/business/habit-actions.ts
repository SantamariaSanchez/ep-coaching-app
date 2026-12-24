"use server";

import { requireCoach } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { enforceRateLimit, PRESETS } from "@/lib/rate-limit";
import { revalidatePath } from "next/cache";
import { todayInParis } from "@/lib/dates";

// Les gestes du jour du coach (page Stratégie). Voir lib/business-habits.ts.

const PATH = "/dashboard/coach/business";

function parseNonNegativeInt(value: number | null | undefined, label: string): { ok: true; value: number | null } | { ok: false; error: string } {
  if (value === null || value === undefined) return { ok: true, value: null };
  if (!Number.isFinite(value) || value < 0 || !Number.isInteger(value)) return { ok: false, error: `${label} invalide.` };
  return { ok: true, value };
}

export async function upsertNonNegotiablesDay(input: {
  logDate?: string;
  readingPages?: number | null;
  mindfulnessMinutes?: number | null;
  objectivesMorning?: boolean;
  objectivesMidday?: boolean;
  objectivesEvening?: boolean;
  contentMinutes?: number | null;
  contentPosts?: number | null;
  outreachConversations?: number | null;
}): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const limited = await enforceRateLimit(`non-negotiables-log:${guard.userId}`, PRESETS.write.limit, PRESETS.write.windowSeconds);
  if (limited) return { error: "Trop d'enregistrements d'un coup, réessaie dans un instant." };

  const logDate = input.logDate || todayInParis();
  // Jamais une date future : on note un jour vécu.
  if (logDate > todayInParis()) return { error: "Ce jour n'est pas encore arrivé." };

  const patch: Record<string, string | number | boolean | null> = {
    coach_id: guard.userId,
    log_date: logDate,
    updated_at: new Date().toISOString(),
  };

  for (const [key, col, label] of [
    ["readingPages", "reading_pages", "Pages lues"],
    ["mindfulnessMinutes", "mindfulness_minutes", "Minutes de pleine conscience"],
    ["contentMinutes", "content_minutes", "Minutes de création"],
    ["contentPosts", "content_posts", "Posts publiés"],
    ["outreachConversations", "outreach_conversations", "Conversations"],
  ] as const) {
    if (input[key] === undefined) continue;
    const parsed = parseNonNegativeInt(input[key] as number | null, label);
    if (!parsed.ok) return { error: parsed.error };
    patch[col] = parsed.value;
  }

  if (input.objectivesMorning !== undefined) patch.objectives_morning = input.objectivesMorning;
  if (input.objectivesMidday !== undefined) patch.objectives_midday = input.objectivesMidday;
  if (input.objectivesEvening !== undefined) patch.objectives_evening = input.objectivesEvening;

  const admin = createAdminClient();
  const { error } = await admin
    .from("business_non_negotiables_log")
    .upsert(patch, { onConflict: "coach_id,log_date" });
  if (error) return { error: error.message };

  revalidatePath(PATH);
  return { success: true };
}
