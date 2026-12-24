"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { requireAuth } from "@/lib/auth-guards";
import { notifyUser } from "@/lib/notify";
import { HABITS, habitStreak } from "@/lib/mindset-content";
import { todayInParis } from "@/lib/dates";
import { addDaysToDate } from "@/lib/weekly-review-helpers";

const FAILED = "Ça n'a pas marché, réessaie.";
const MAX_LEN = 10000;
const isDate = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);

function done() {
  revalidatePath("/dashboard/client/mindset");
  revalidatePath("/dashboard/coach/moi/mindset");
}

export async function toggleHabitLog(habitKey: string, date: string, checked: boolean): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  if (!isDate(date)) return { error: FAILED };
  try {
    const supabase = await createServerSupabase();
    const { error } = checked
      ? await supabase.from("mindset_habit_logs").insert({ client_id: guard.userId, habit_key: habitKey, logged_at: date })
      : await supabase.from("mindset_habit_logs").delete().eq("client_id", guard.userId).eq("habit_key", habitKey).eq("logged_at", date);
    // Déjà coché depuis un autre appareil : c'est le résultat voulu.
    if (error && error.code !== "23505") return { error: FAILED };
    if (checked) after(() => checkHabitStreakMilestone(guard.userId, habitKey, date).catch(() => {}));
    done();
    return {};
  } catch (e) {
    console.error("toggleHabitLog error:", e);
    return { error: FAILED };
  }
}

const STREAK_MILESTONES = [7, 30, 100];

async function checkHabitStreakMilestone(userId: string, habitKey: string, date: string): Promise<void> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("mindset_habit_logs")
    .select("logged_at")
    .eq("client_id", userId)
    .eq("habit_key", habitKey)
    .gte("logged_at", addDaysToDate(date, -Math.max(...STREAK_MILESTONES)));
  const streak = habitStreak(((data as { logged_at: string }[] | null) ?? []).map((l) => l.logged_at), date);
  const habit = HABITS.find((h) => h.key === habitKey);
  if (!habit || !STREAK_MILESTONES.includes(streak)) return;

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  await notifyUser(userId, {
    type: "mindset_streak_milestone",
    title: `🔥 ${streak} jours d'affilée`,
    body: `${habit.label} : ${streak} jours de suite.`,
    url: (profile as { role: string } | null)?.role === "coach" ? "/dashboard/coach/moi/mindset" : "/dashboard/client/mindset",
  });
}

/** « entryDate » sert à remettre un texte supprimé à sa date. */
export async function addJournalEntry(params: { promptKey: string | null; content: string; mood: number | null; entryDate?: string }): Promise<{ error?: string; id?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const content = params.content.trim().slice(0, MAX_LEN);
  if (!content) return { error: "Écris au moins un mot." };
  const today = todayInParis();
  const date = isDate(params.entryDate) && params.entryDate <= today ? params.entryDate : today;
  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase
      .from("mindset_journal_entries")
      .insert({ client_id: guard.userId, prompt_key: params.promptKey, content, mood: params.mood, entry_date: date })
      .select("id")
      .single();
    if (error || !data) return { error: FAILED };
    done();
    return { id: data.id };
  } catch (e) {
    console.error("addJournalEntry error:", e);
    return { error: FAILED };
  }
}

export async function updateJournalEntry(entryId: string, text: string): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const content = text.trim().slice(0, MAX_LEN);
  if (!content) return { error: "Écris au moins un mot." };
  try {
    const supabase = await createServerSupabase();
    const { error } = await supabase.from("mindset_journal_entries").update({ content }).eq("id", entryId).eq("client_id", guard.userId);
    if (error) return { error: FAILED };
    done();
    return {};
  } catch (e) {
    console.error("updateJournalEntry error:", e);
    return { error: FAILED };
  }
}

export async function deleteJournalEntry(entryId: string): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  try {
    const supabase = await createServerSupabase();
    const { error } = await supabase.from("mindset_journal_entries").delete().eq("id", entryId).eq("client_id", guard.userId);
    if (error) return { error: FAILED };
    done();
    return {};
  } catch (e) {
    console.error("deleteJournalEntry error:", e);
    return { error: FAILED };
  }
}

// Habitude du moment : une seule à la fois, 14 jours (lib/focus-habit.ts).
// null = l'enlever. « since » sert à l'annulation, pour retrouver son départ.
export async function setFocusHabit(habitKey: string | null, since?: string): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  if (habitKey !== null && !HABITS.some((h) => h.key === habitKey)) return { error: FAILED };
  const today = todayInParis();
  const start = isDate(since) && since <= today ? since : today;
  try {
    const { error } = await createAdminClient()
      .from("profiles")
      .update({ focus_habit_key: habitKey, focus_habit_since: habitKey ? start : null })
      .eq("id", guard.userId);
    if (error) return { error: FAILED };
    done();
    return {};
  } catch (e) {
    console.error("setFocusHabit error:", e);
    return { error: FAILED };
  }
}
