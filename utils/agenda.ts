import { parseSessionDuration } from "@/lib/plan-generator";
import { createAdminClient } from "@/lib/supabase-admin";
import {
  DEFAULT_WINDOW,
  sanitizePrefs,
  sanitizeWindow,
  type AgendaPrefs,
  type DayWindow,
} from "@/lib/agenda-engine";
import { type ScheduleBlock } from "@/utils/agenda-shared";

export * from "@/utils/agenda-shared";

// Client admin (bypass RLS) comme côté écriture (voir actions.ts) — le
// client lié aux cookies (RLS) renvoyait un tableau vide en lecture même
// pour le propriétaire du bloc, ce qui faisait disparaître les blocs
// fraîchement créés dès qu'on rafraîchissait la page.
export async function getScheduleBlocks(ownerId: string): Promise<ScheduleBlock[]> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("schedule_blocks")
      .select("*")
      .eq("owner_id", ownerId)
      .order("day_of_week")
      .order("start_time");
    if (error) {
      console.error("getScheduleBlocks:", error.message);
      return [];
    }
    return (data as ScheduleBlock[]) ?? [];
  } catch (e) {
    console.error("getScheduleBlocks:", e);
    return [];
  }
}

/**
 * Clés des tâches de bloc cochées aujourd'hui ("{block_id}:{task_index}"),
 * voir supabase/migrations/20260815e_schedule_block_task_logs.sql.
 */
export async function getScheduleBlockTaskLog(ownerId: string, date: string): Promise<string[]> {
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("schedule_block_task_logs")
      .select("completed_keys")
      .eq("owner_id", ownerId)
      .eq("log_date", date)
      .maybeSingle();
    return (data as { completed_keys: string[] } | null)?.completed_keys ?? [];
  } catch {
    return [];
  }
}

export interface AgendaSettings {
  window: DayWindow;
  prefs: AgendaPrefs;
  /** false tant que la migration 20261020 n'est pas passée : les réglages ne s'enregistrent pas encore. */
  ready: boolean;
  /** Moment de la lecture : une page lue avant la dernière modification ne l'écrase pas à l'écran. */
  readAt: number;
}

/**
 * Réglages d'agenda (user_settings, migration 20261020) : heures de la
 * journée, préférences du générateur. Valeurs par défaut
 * (6h-22h) si rien n'est enregistré ou si la migration n'est pas passée.
 */
export async function getAgendaSettings(ownerId: string): Promise<AgendaSettings> {
  const readAt = Date.now();
  const fallback: AgendaSettings = { window: DEFAULT_WINDOW, prefs: sanitizePrefs({}), ready: false, readAt };
  try {
    const { data, error } = await createAdminClient().from("user_settings").select("*").eq("user_id", ownerId).maybeSingle();
    if (error) return fallback;
    const row = (data ?? {}) as Record<string, unknown>;
    const ready = !data || "agenda_day_start" in row;
    const own = (row.agenda_prefs as { sessionMinutes?: unknown } | null | undefined)?.sessionMinutes != null ? undefined : await usualSessionMinutes(ownerId);
    if (!data) return { ...fallback, prefs: sanitizePrefs({}, own), ready: await agendaColumnsExist() };
    return {
      window: "agenda_day_start" in row ? sanitizeWindow(row.agenda_day_start, row.agenda_day_end) : DEFAULT_WINDOW,
      prefs: sanitizePrefs(row.agenda_prefs, own),
      ready,
      readAt,
    };
  } catch {
    return fallback;
  }
}

/** Ses heures de lever et de coucher, seules (repas, accueil). */
export async function getDayWindow(ownerId: string): Promise<DayWindow> {
  const { data } = await createAdminClient().from("user_settings").select("agenda_day_start, agenda_day_end").eq("user_id", ownerId).maybeSingle();
  const row = data as { agenda_day_start?: number | null; agenda_day_end?: number | null } | null;
  return row?.agenda_day_start == null ? DEFAULT_WINDOW : sanitizeWindow(row.agenda_day_start, row.agenda_day_end);
}

/** Combien de temps dure sa séance, d'après sa fiche : sinon l'agenda bloquait 1 h 15 à quelqu'un qui a 30 minutes. */
async function usualSessionMinutes(ownerId: string): Promise<number | undefined> {
  const { data } = await createAdminClient().from("client_intake").select("session_duration").eq("client_id", ownerId).maybeSingle();
  const text = (data as { session_duration?: string | null } | null)?.session_duration;
  return text && /\d/.test(text) ? parseSessionDuration(text) : undefined;
}

// Personne sans ligne user_settings : on ne sait pas encore si les colonnes
// existent. Une lecture d'une seule colonne tranche (erreur = migration à passer).
async function agendaColumnsExist(): Promise<boolean> {
  try {
    const { error } = await createAdminClient().from("user_settings").select("agenda_day_start").limit(1);
    return !error;
  } catch {
    return false;
  }
}
