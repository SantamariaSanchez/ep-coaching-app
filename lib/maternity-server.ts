import { createAdminClient } from "@/lib/supabase-admin";
import { computeMacroTargets } from "@/lib/coaching-knowledge";
import { notifyUser } from "@/lib/notify";
import { getCoachForClient } from "@/utils/insert-notification";
import { MATERNITY, MATERNITY_COACH_MESSAGE, isMaternity, lowersCalories } from "@/lib/maternity";
import { MEMBER_QUESTIONS, modulesFromAnswers } from "@/lib/app-setup";

export async function getMaternity(userId: string): Promise<boolean> {
  const { data } = await createAdminClient().from("user_app_setup").select("answers").eq("user_id", userId).maybeSingle();
  return isMaternity(data?.answers as Record<string, unknown> | undefined);
}

/** Dit pendant le questionnaire de coaching : rangé au même endroit que dans « Mon appli ». */
export async function recordMaternity(userId: string): Promise<void> {
  const admin = createAdminClient();
  const { data } = await admin.from("user_app_setup").select("answers, modules").eq("user_id", userId).maybeSingle();
  const answers = (data?.answers as Record<string, unknown>) ?? {};
  if (isMaternity(answers)) return;
  const pratique = [...(Array.isArray(answers.pratique) ? (answers.pratique as string[]) : ["musculation"]).filter((p) => p !== "perte_gras"), MATERNITY];
  const next = { ...answers, pratique };
  const now = new Date().toISOString();
  const { perf_maternite } = modulesFromAnswers(MEMBER_QUESTIONS, next);
  const modules = data?.modules ? { ...(data.modules as Record<string, boolean>), perf_maternite } : modulesFromAnswers(MEMBER_QUESTIONS, next);
  await admin.from("user_app_setup").upsert({ user_id: userId, answers: next, modules, updated_at: now }, { onConflict: "user_id" });
  await onMaternity(userId);
}

/**
 * Elle vient de le dire : un objectif qui baissait ses calories remonte à sa
 * dépense tout de suite, et son coach, si elle en a un, est prévenu.
 */
export async function onMaternity(userId: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: rows } = await admin.from("nutrition_profiles").select("id, phase, calories_target, tdee, weight, height").eq("client_id", userId);
    for (const p of rows ?? []) {
      if (!lowersCalories(p) || !p.tdee) continue;
      const m = p.weight ? computeMacroTargets({ weightKg: p.weight, heightCm: p.height, tdee: p.tdee, phase: "maintenance" }) : null;
      await admin.from("nutrition_profiles").update({
        phase: "maintenance", calories_target: m?.calories ?? Math.round(p.tdee), calories_offset_rest: null, calories_offset_high: null,
        ...(m ? { proteins_target: m.proteins, carbs_target: m.carbs, fats_target: m.fats } : {}),
      }).eq("id", p.id);
    }
    const coach = await getCoachForClient(userId).catch(() => null);
    if (!coach || coach.id === userId) return;
    const { data: me } = await admin.from("profiles").select("full_name").eq("id", userId).maybeSingle();
    await notifyUser(coach.id, {
      type: "client_maternity", title: `${(me?.full_name as string | null)?.trim() || "Une cliente"} est enceinte ou vient d'accoucher`,
      body: MATERNITY_COACH_MESSAGE, url: `/dashboard/coach/clients/${userId}`, senderId: userId,
    });
  } catch (e) {
    console.error("onMaternity error:", e);
  }
}
