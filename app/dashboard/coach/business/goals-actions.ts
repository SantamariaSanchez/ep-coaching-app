"use server";

import { requireCoach } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { revalidatePath } from "next/cache";
import { cleanText, LIMITS } from "@/lib/sanitize";
import type { GoalMetricType } from "@/lib/coach-business-goals";

const VALID_METRICS: GoalMetricType[] = ["clients_actifs", "revenu_mois", "custom"];

/** Crée un objectif, ou le modifie quand `id` est donné. */
export async function saveBusinessGoal(data: {
  id?: string;
  title: string;
  metric_type: GoalMetricType;
  unit: string | null;
  target_value: number;
  target_date: string | null;
  /** Où il en est, seulement pour un objectif que l'appli ne calcule pas. */
  current?: number;
}): Promise<{ error?: string; id?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const title = cleanText(data.title, LIMITS.shortText);
  if (!title) return { error: "Il manque le nom de l'objectif." };
  if (!VALID_METRICS.includes(data.metric_type)) return { error: "Type d'objectif inconnu." };
  if (!Number.isFinite(data.target_value) || data.target_value <= 0) return { error: "L'objectif doit être plus grand que 0." };
  if (data.target_date && !/^\d{4}-\d{2}-\d{2}$/.test(data.target_date)) return { error: "Date invalide." };
  const custom = data.metric_type === "custom";
  const current = custom ? data.current ?? 0 : 0;
  if (!Number.isFinite(current) || current < 0) return { error: "Nombre invalide." };

  const row = {
    title,
    metric_type: data.metric_type,
    unit: custom ? cleanText(data.unit ?? "", LIMITS.handle) || null : null,
    target_value: data.target_value,
    target_date: data.target_date || null,
    manual_current_value: current,
  };
  const admin = createAdminClient();
  const table = admin.from("coach_business_goals");
  const { data: saved, error } = await (data.id
    ? table.update(row).eq("id", data.id).eq("coach_id", guard.userId).select("id").maybeSingle()
    : table.insert({ ...row, coach_id: guard.userId }).select("id").single());
  if (error || !saved) return { error: "Ça n'a pas marché, réessaie." };

  revalidatePath("/dashboard/coach/business");
  return { id: saved.id };
}

export async function setGoalStatus(
  id: string,
  status: "active" | "done" | "abandoned"
): Promise<{ error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const admin = createAdminClient();
  const { error } = await admin
    .from("coach_business_goals")
    .update({ status, completed_at: status === "done" ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("coach_id", guard.userId);
  if (error) return { error: "Ça n'a pas marché, réessaie." };

  revalidatePath("/dashboard/coach/business");
  return {};
}

export async function deleteBusinessGoal(id: string): Promise<{ error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const admin = createAdminClient();
  const { error } = await admin.from("coach_business_goals").delete().eq("id", id).eq("coach_id", guard.userId);
  if (error) return { error: "Ça n'a pas marché, réessaie." };

  revalidatePath("/dashboard/coach/business");
  return {};
}
