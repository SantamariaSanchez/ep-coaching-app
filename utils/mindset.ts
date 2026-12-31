import { createServerSupabase } from "@/lib/supabase-server";
import { focusHabitProgress, type FocusHabitProgress } from "@/lib/focus-habit";

export interface MindsetHabitLog {
  id: string;
  client_id: string;
  habit_key: string;
  logged_at: string;
}

export interface MindsetJournalEntry {
  id: string;
  client_id: string;
  entry_date: string;
  prompt_key: string | null;
  content: string;
  mood: number | null;
  created_at: string;
}

export interface FocusHabit { key: string; since: string; progress: FocusHabitProgress }

/** L'habitude du moment, avec ses 14 jours. null : aucune choisie. */
export async function getFocusHabit(userId: string, today: string): Promise<FocusHabit | null> {
  try {
    const supabase = await createServerSupabase();
    const { data } = await supabase.from("profiles").select("focus_habit_key, focus_habit_since").eq("id", userId).maybeSingle();
    const row = data as { focus_habit_key: string | null; focus_habit_since: string | null } | null;
    if (!row?.focus_habit_key || !row.focus_habit_since) return null;
    const logs = await getHabitLogs(userId, row.focus_habit_since);
    return {
      key: row.focus_habit_key,
      since: row.focus_habit_since,
      progress: focusHabitProgress(row.focus_habit_since, today, logs.filter((l) => l.habit_key === row.focus_habit_key).map((l) => l.logged_at)),
    };
  } catch {
    return null;
  }
}

export async function getHabitLogs(
  clientId: string,
  sinceDate: string
): Promise<MindsetHabitLog[]> {
  try {
    const supabase = await createServerSupabase();
    const { data } = await supabase
      .from("mindset_habit_logs")
      .select("*")
      .eq("client_id", clientId)
      .gte("logged_at", sinceDate)
      .order("logged_at", { ascending: false });
    return (data as MindsetHabitLog[]) ?? [];
  } catch {
    return [];
  }
}

export async function getJournalEntries(
  clientId: string,
  limit = 20
): Promise<MindsetJournalEntry[]> {
  try {
    const supabase = await createServerSupabase();
    const { data } = await supabase
      .from("mindset_journal_entries")
      .select("*")
      .eq("client_id", clientId)
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limit);
    return (data as MindsetJournalEntry[]) ?? [];
  } catch {
    return [];
  }
}
