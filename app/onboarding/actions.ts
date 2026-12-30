"use server";

import { after } from "next/server";
import { createServerSupabase } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { sendBrevoEmail } from "@/utils/brevo";
import { wrapBrandedEmail } from "@/lib/mailing-audience";
import { escapeHtml } from "@/lib/sanitize";
import { notifyUser } from "@/lib/notify";
import { pushFounder } from "@/lib/admin-notify";
import { requireAuth } from "@/lib/auth-guards";
import type { MemberPreferences } from "@/lib/personalization";
import { getAccessType } from "@/utils/auth-client";
import { getExerciseLibrary } from "@/utils/exercise-library";
import { saveOwnProgram } from "@/app/dashboard/client/program/actions";
import { createOwnDietPlan, saveOwnNutritionProfile } from "@/app/dashboard/client/nutrition/actions";
import { nowInParis } from "@/lib/dates";
import { firstWeekdays } from "@/lib/program-week";
import { firstDietMeals, FIRST_DIET_MEALS } from "@/lib/first-plans";
import { firstProgramDays, sessionLines, type SessionLine } from "@/lib/first-session";
import { getAllFoods } from "@/utils/nutrition";
import { isOn, MEMBER_QUESTIONS, modulesFromAnswers } from "@/lib/app-setup";
import { getAppSetup } from "@/lib/app-setup-server";
import { isMaternity } from "@/lib/maternity";
import { getTrackingProfiles } from "@/lib/tracking-profile-server";
import { welcomeSteps } from "@/lib/welcome-mail";
import type { DietType } from "@/lib/diet-models";
import { deficitAllowed, eatingSafetyLevel, parseEatingRelation } from "@/lib/eating-safety";
import { recordEatingRelation } from "@/lib/eating-safety-server";
import { APP_QUESTIONS, cleanAnswers, DEFAULT_STEPS, many, one, PRIORITY_QUESTIONS, saysMaternity, type Answers } from "@/lib/onboarding-questions";
import { appAnswersFrom, basicIntakeFrom, dayWindowFrom, num, preferencesFrom, targetsFrom } from "@/lib/onboarding-map";
import { stripProtected } from "@/lib/safe-row";
import { APP_URL } from "@/lib/app-url";

// Labels historiques utilisés côté fiche client coach (profiles.goal /
// profiles.level), conservés tels quels pour ne rien casser à l'affichage.
const GOAL_LABELS: Record<string, string> = {
  perte_poids: "Perte de poids",
  prise_muscle: "Prise de muscle",
  performance: "Performance",
  sante_bien_etre: "Santé & bien-être",
  remise_en_forme: "Remise en forme",
};

const LEVEL_LABELS: Record<string, string> = {
  debutant: "Débutant",
  intermediaire: "Intermédiaire",
  confirme: "Avancé",
};

export async function saveMemberPreferences(
  input: Partial<MemberPreferences>
): Promise<{ error?: string }> {
  try {
    const guard = await requireAuth();
    if (!guard.ok) return { error: guard.error };
    const supabase = await createServerSupabase();

    // completed_at = date du quiz : posée une seule fois. Les réglages
    // modifiés ensuite depuis les paramètres ne doivent pas la décaler.
    const { data: existing, error: readError } = await supabase
      .from("member_preferences")
      .select("completed_at")
      .eq("id", guard.userId)
      .maybeSingle();
    if (readError) return { error: "Erreur lors de la sauvegarde." };
    const { error } = await supabase.from("member_preferences").upsert({
      ...stripProtected(input),
      id: guard.userId,
      completed_at: (existing?.completed_at as string | null) ?? new Date().toISOString(),
    });

    if (error) return { error: "Erreur lors de la sauvegarde." };

    // Le quiz remplace l'ancien questionnaire pré-inscription : on répercute
    // objectif/niveau sur le profil pour que la fiche client coach reste
    // renseignée, sans lui ajouter d'étape en plus.
    const profileUpdate: Record<string, string> = {};
    if (input.primary_goal && GOAL_LABELS[input.primary_goal]) {
      profileUpdate.goal = GOAL_LABELS[input.primary_goal];
    }
    if (input.experience_level && LEVEL_LABELS[input.experience_level]) {
      profileUpdate.level = LEVEL_LABELS[input.experience_level];
    }
    if (Object.keys(profileUpdate).length > 0) {
      const { error: profileError } = await supabase.from("profiles").update(profileUpdate).eq("id", guard.userId);
      if (profileError) console.error("saveMemberPreferences profile sync error:", profileError);
    }

    return {};
  } catch (e) {
    console.error("saveMemberPreferences error:", e);
    return { error: "Erreur inattendue." };
  }
}

export async function completeOnboarding(): Promise<{ error?: string }> {
  try {
    const guard = await requireAuth();
    if (!guard.ok) return { error: guard.error };
    const supabase = await createServerSupabase();

    // Ne passe qu'une fois : un double clic ou un retour sur l'écran final ne
    // renvoie ni le mail de bienvenue ni les notifications coach/fondateur.
    const { data: updated, error } = await supabase
      .from("profiles")
      .update({ onboarding_completed_at: new Date().toISOString() })
      .eq("id", guard.userId)
      .is("onboarding_completed_at", null)
      .select("id");

    if (error) return { error: "Erreur lors de la sauvegarde." };
    if (!updated || updated.length === 0) return {};
    const userId = guard.userId;
    after(() => announceOnboardingDone(userId).catch(() => {}));
    return {};
  } catch (e) {
    console.error("completeOnboarding error:", e);
    return { error: "Erreur inattendue." };
  }
}

/**
 * Fin de l'arrivée dans l'appli : chaque réponse règle quelque chose. Objectif
 * et niveau, calories, programme sur mesure posé sur ses jours, douleurs et
 * allergies. Les réglages de coaching (diète, programme) d'une personne
 * accompagnée restent faits par son coach.
 */
export async function finishAppOnboarding(raw: Answers): Promise<{ error?: string }> {
  try {
    const guard = await requireAuth();
    if (!guard.ok) return { error: guard.error };
    const id = guard.userId;
    const a = cleanAnswers(raw, [...APP_QUESTIONS, ...PRIORITY_QUESTIONS]);
    const admin = createAdminClient();
    const { data: profile, error } = await admin.from("profiles").select("role, full_name, subscription_status").eq("id", id).maybeSingle();
    if (error || !profile) return { error: "Impossible de vérifier ton accès, réessaie." };
    const free = getAccessType(profile) === "membre_gratuit";

    const saved = await saveMemberPreferences(preferencesFrom(a));
    if (saved.error) return saved;

    const { data: setup } = await admin.from("user_app_setup").select("answers").eq("user_id", id).maybeSingle();
    const answers = { ...((setup?.answers as Record<string, unknown>) ?? {}), ...appAnswersFrom(a) };
    const now = new Date().toISOString();
    await admin.from("user_app_setup").upsert(
      { user_id: id, answers, modules: modulesFromAnswers(MEMBER_QUESTIONS, answers), completed_at: now, updated_at: now },
      { onConflict: "user_id" }
    );

    const intake = basicIntakeFrom(a);
    if (Object.keys(intake).length) await admin.from("client_intake").upsert({ client_id: id, ...intake, updated_at: now }, { onConflict: "client_id" });
    const own: Record<string, unknown> = {};
    if (num(a, "poids")) own.weight_start = num(a, "poids");
    if (one(a, "coucher")) own.target_bedtime = one(a, "coucher");
    if (Object.keys(own).length) await admin.from("profiles").update(own).eq("id", id);
    const hours = dayWindowFrom(a);
    if (hours) await admin.from("user_settings").upsert({ user_id: id, ...hours, updated_at: now }, { onConflict: "user_id" });

    const relation = parseEatingRelation(one(a, "relation"));
    if (relation) await recordEatingRelation(id, relation, profile.full_name as string | null);

    if (free) {
      const target = targetsFrom(a);
      if (target) {
        await saveOwnNutritionProfile(id, {
          calories_target: target.calories, proteins_target: target.proteins, carbs_target: target.carbs, fats_target: target.fats,
          calories_offset_rest: null, calories_offset_high: null, tdee: target.tdee, bmr: target.bmr, phase: target.phaseApplied,
          gender: one(a, "sexe") || "Femme", height: num(a, "taille")!, age: num(a, "age")!, training_type: "Musculation",
          sessions_per_week: num(a, "seances") ?? 3, session_duration: num(a, "duree") ?? 60, steps_per_day: num(a, "pas") ?? DEFAULT_STEPS, activity_level: 0,
        });
        // « Je veux un plan à suivre » : ses repas sont prêts en arrivant. Un raté ne bloque pas l'arrivée.
        if (one(a, "nourriture") === "plan" && one(a, "regime") && deficitAllowed(eatingSafetyLevel(relation))) {
          await createFirstDiet(id, a, target).catch((e) => console.error("createFirstDiet:", e));
        }
      }
      // Enceinte ou jeune maman : pas de programme automatique avant l'accord de sa sage-femme.
      if (!saysMaternity(a)) await createFirstProgram(id, a);
    }
    return completeOnboarding();
  } catch (e) {
    console.error("finishAppOnboarding error:", e);
    return { error: "Erreur inattendue." };
  }
}

/** Sa première séance, montrée à la fin des questions, avant de l'enregistrer. */
export async function previewFirstSession(raw: Answers): Promise<SessionLine[]> {
  const guard = await requireAuth();
  if (!guard.ok) return [];
  const a = cleanAnswers(raw, [...APP_QUESTIONS, ...PRIORITY_QUESTIONS]);
  if (saysMaternity(a)) return [];
  return sessionLines(firstProgramDays(a, await getExerciseLibrary())[0]);
}

/** Ses premiers repas, sur ses calories, sans ce qu'elle ne mange pas. Jamais à la place d'un plan déjà actif. */
async function createFirstDiet(id: string, a: Answers, targets: { calories: number; proteins: number; carbs: number; fats: number }): Promise<void> {
  const { data: active, error } = await createAdminClient().from("diet_plans").select("id").eq("client_id", id).eq("is_active", true).limit(1);
  if (error || active?.length) return;
  const meals = firstDietMeals({ foods: await getAllFoods(), targets, diet: one(a, "regime") as DietType, allergens: many(a, "allergies"), meals: FIRST_DIET_MEALS });
  // Plan souple : un repas se change ou se saute sans rien casser.
  if (meals.length) await createOwnDietPlan("Mon plan", "flexible", meals);
}

/** Le premier programme, fait avec ses réponses. Jamais à la place d'un programme déjà actif. */
async function createFirstProgram(id: string, a: Answers): Promise<void> {
  const admin = createAdminClient();
  const { data: active, error } = await admin.from("programs").select("id").eq("client_id", id).eq("is_active", true).limit(1);
  if (error || active?.length) return;
  const days = firstProgramDays(a, await getExerciseLibrary());
  if (!days.length) return;
  const own = many(a, "jours").map(Number);
  // Prête aujourd'hui : elle peut commencer aujourd'hui. Inscrite le soir, c'est demain.
  const { isoDow, hhmm } = nowInParis();
  const weekdays = firstWeekdays(days.length, hhmm < "20:00" ? isoDow : (isoDow % 7) + 1, own);
  await saveOwnProgram(id, {
    name: "Mon programme", type: "Custom", frequency: days.length,
    days: days.map((d, i) => ({
      day_label: d.dayLabel, weekday: weekdays[i] ?? null,
      exercises: d.exercises.map((e) => ({
        name: e.name, sets: Number(e.sets), reps: e.reps, rir: Number(e.rir), rest_seconds: Number(e.rest_seconds), notes: null,
        muscle_group: e.muscle_group, muscle_subgroup: e.muscle_subgroup, is_direct: true,
      })),
    })),
  });
}

const CHECKIN_DAYS = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

// Fin d'onboarding (2026-10-13, retour direct : « il a fait son onboarding,
// bam un mail »). Trois choses, après la réponse (after) pour ne jamais
// ralentir l'écran : un email court au membre avec ses 3 gestes de la
// semaine, l'info à son coach (objectif, niveau) pour qu'il puisse agir
// tout de suite, et la notification au fondateur quand le coach n'est pas
// lui (sinon il l'a déjà en tant que coach).
async function announceOnboardingDone(userId: string): Promise<void> {
  const admin = createAdminClient();
  const [{ data: profile }, { data: prefs }] = await Promise.all([
    admin.from("profiles").select("full_name, email, coach_id, role, checkin_day, subscription_status").eq("id", userId).maybeSingle(),
    admin.from("member_preferences").select("primary_goal, experience_level").eq("id", userId).maybeSingle(),
  ]);
  if (!profile || profile.role !== "client") return;
  const name = (profile.full_name as string | null) ?? "Un membre";
  const first = name.split(" ")[0] || "toi";
  const goal = GOAL_LABELS[(prefs?.primary_goal as string | null) ?? ""] ?? null;
  const level = LEVEL_LABELS[(prefs?.experience_level as string | null) ?? ""] ?? null;
  const details = [goal ? `Objectif : ${goal}` : null, level ? `niveau ${level.toLowerCase()}` : null].filter(Boolean).join(" · ");
  const appUrl = APP_URL;
  // Le check-in hebdo et le coach qui ajuste n'existent que pour une cliente
  // accompagnée : ne pas les promettre à un membre gratuit.
  const accompanied = getAccessType(profile as Parameters<typeof getAccessType>[0]) === "client_accompagne";
  const checkinDay = accompanied ? CHECKIN_DAYS[(profile.checkin_day as number | null) ?? 0] || null : null;

  // Le mail est signé par le coach de la cliente (l'appli sert à plusieurs
  // coachs) ; coach IA ou sans coach : signature de l'équipe.
  const coachId = (profile.coach_id as string | null) ?? null;
  const { data: coach } = coachId
    ? await admin.from("profiles").select("full_name, is_platform_owner, is_ai_coach").eq("id", coachId).maybeSingle()
    : { data: null };
  const coachFirst = !coach || coach.is_ai_coach ? null : (((coach.full_name as string | null) ?? "").trim().split(/\s+/)[0] || null);
  const signature = coachFirst ?? "L'équipe EP Coaching";

  // Ses 3 choses à elle : pas de pesée si elle est coupée, pas de séance annoncée si elle n'existe pas.
  const [tracking, setup, programs, diets] = await Promise.all([
    getTrackingProfiles([userId]).then((m) => m.get(userId) ?? null).catch(() => null),
    getAppSetup(userId).catch(() => null),
    admin.from("programs").select("id").eq("client_id", userId).eq("is_active", true).limit(1),
    admin.from("diet_plans").select("id").eq("client_id", userId).eq("is_active", true).limit(1),
  ]);
  const steps = welcomeSteps({
    weighs: isOn(setup, "poids") && !!tracking && tracking.weighIn.mode !== "off",
    quiet: tracking?.eatingSafety === "stop",
    maternity: isMaternity(setup?.answers),
    hasProgram: !!programs.data?.length,
    hasDiet: !!diets.data?.length,
    coached: accompanied,
  });

  const tasks: Promise<unknown>[] = [];
  if (profile.email) {
    tasks.push(sendBrevoEmail({
      to: profile.email as string,
      subject: `Ton espace est prêt, ${first}`,
      htmlContent: wrapBrandedEmail(`
        <p style="margin:0 0 14px;">${escapeHtml(first)}, ton espace EP Coaching est prêt${goal ? ` pour ton objectif : <strong>${escapeHtml(goal.toLowerCase())}</strong>` : ""}.</p>
        <p style="margin:0 0 10px;">Pour les 7 prochains jours, garde juste 3 choses en tête :</p>
        ${steps.map((x, i) => `<p style="margin:0 0 ${i === 2 ? 14 : 8}px;"><strong>${i + 1}. ${escapeHtml(x.title)}</strong> ${escapeHtml(x.text)}</p>`).join("\n        ")}
        ${checkinDay ? `<p style="margin:0 0 14px;">Et chaque ${checkinDay}, ton check-in de la semaine : 5 minutes pour faire le point, ton coach s'en sert pour ajuster la suite.</p>` : ""}
        <p style="margin:0 0 18px;">Le meilleur plan, c'est celui que tu suis. Une séance ratée, ça arrive : tu reprends à la suivante.</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;"><tr><td style="border-radius:999px;background:#C43D6E;"><a href="${appUrl}/dashboard/client" style="display:inline-block;padding:13px 30px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">Ouvrir mon espace</a></td></tr></table>
        <p style="margin:0;">${escapeHtml(signature)}</p>
      `),
    }));
  }

  let coachIsOwner = false;
  if (coachId) {
    coachIsOwner = !!coach?.is_platform_owner;
    if (!coach?.is_ai_coach) {
      tasks.push(notifyUser(coachId, {
        type: "client_onboarding_done",
        title: `✅ ${name} a fini son onboarding`,
        body: details || "Son profil est complet, sa fiche est prête.",
        url: `/dashboard/coach/clients/${userId}`,
        senderId: userId,
      }));
    }
  }
  if (!coachIsOwner) {
    tasks.push(pushFounder({ title: `✅ ${name} a fini son onboarding`, body: details || undefined, url: "/dashboard/coach/communaute/membres" }));
  }
  await Promise.allSettled(tasks);
}
