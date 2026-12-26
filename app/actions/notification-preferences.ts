"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth-guards";
import { createServerSupabase } from "@/lib/supabase-server";
import {
  MUTABLE_CATEGORIES,
  type NotificationCategory,
  type NotificationPreferences,
} from "@/lib/notification-preferences";
import { isAwayChoice, returnDate } from "@/lib/away";
import { todayInParis } from "@/lib/dates";

// Même pattern que app/actions/quiet-hours.ts : une action, un update ciblé,
// pas de flot d'écriture séparé par catégorie.
export async function setNotificationCategoryMuted(
  category: NotificationCategory,
  muted: boolean
): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };

  if (!(MUTABLE_CATEGORIES as readonly string[]).includes(category)) {
    return { error: "Catégorie invalide." };
  }

  const supabase = await createServerSupabase();
  const { data: profile } = await supabase
    .from("profiles")
    .select("notification_preferences")
    .eq("id", guard.userId)
    .maybeSingle();

  const prefs: NotificationPreferences = { ...(profile?.notification_preferences ?? {}) };
  if (muted) prefs[category] = true;
  else delete prefs[category];

  const { error } = await supabase
    .from("profiles")
    .update({ notification_preferences: prefs })
    .eq("id", guard.userId);
  if (error) return { error: "Erreur lors de l'enregistrement." };

  revalidatePath("/dashboard/client/parametres");
  revalidatePath("/dashboard/coach/parametres");
  return { success: true };
}

/** « Je pars » : `days` jours d'absence, ou null pour reprendre tout de suite. */
export async function setAway(days: number | null): Promise<{ error?: string; until?: string | null }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  if (days !== null && !isAwayChoice(days)) return { error: "Choisis une durée." };

  const supabase = await createServerSupabase();
  const { data: profile, error: readError } = await supabase
    .from("profiles")
    .select("notification_preferences")
    .eq("id", guard.userId)
    .maybeSingle();
  if (readError) return { error: "Erreur lors de l'enregistrement." };

  const prefs: NotificationPreferences = { ...(profile?.notification_preferences ?? {}) };
  const until = days === null ? null : returnDate(todayInParis(), days);
  if (until) prefs.away_until = until;
  else delete prefs.away_until;

  const { error } = await supabase.from("profiles").update({ notification_preferences: prefs }).eq("id", guard.userId);
  if (error) return { error: "Erreur lors de l'enregistrement." };

  revalidatePath("/dashboard/client");
  revalidatePath("/dashboard/client/parametres");
  revalidatePath("/dashboard/client/agenda");
  return { until };
}
