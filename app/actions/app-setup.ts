"use server";

import { revalidatePath } from "next/cache";
import { getUser, getProfile } from "@/utils/auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { isMaternity } from "@/lib/maternity";
import { onMaternity } from "@/lib/maternity-server";
import type { StudioChange } from "@/lib/studio-cats";
import { COACH_QUESTIONS, MEMBER_QUESTIONS, modulesFromAnswers, type SetupQuestion } from "@/lib/app-setup";

// Enregistre le questionnaire "Mon appli". Les modules sont recalculés côté
// serveur à partir des réponses (jamais reçus tels quels du navigateur), et
// seules les réponses aux questions connues sont gardées.
export async function saveAppSetupAction(answers: Record<string, unknown>): Promise<{ error?: string }> {
  const user = await getUser();
  if (!user) return { error: "Non authentifié." };
  const profile = await getProfile(user.id);
  const questions: SetupQuestion[] = profile?.role === "coach" ? [...COACH_QUESTIONS, ...MEMBER_QUESTIONS] : MEMBER_QUESTIONS;

  const clean: Record<string, unknown> = {};
  for (const q of questions) {
    const raw = answers[q.key];
    const allowed = new Set(q.options.map((o) => o.value));
    if (q.multi && Array.isArray(raw)) clean[q.key] = (raw as unknown[]).filter((v): v is string => typeof v === "string" && allowed.has(v));
    else if (!q.multi && typeof raw === "string" && allowed.has(raw)) clean[q.key] = raw;
  }
  const modules = modulesFromAnswers(questions, clean);
  const now = new Date().toISOString();
  const admin = createAdminClient();
  // Tout ce qui n'est pas une question du questionnaire est gardé : niveau de
  // suivi, process de montage, objectifs de contenu, messages et questions du coach.
  const { data: existing } = await admin.from("user_app_setup").select("answers").eq("user_id", user.id).maybeSingle();
  const asked = new Set(questions.map((q) => q.key));
  for (const [key, value] of Object.entries((existing?.answers as Record<string, unknown> | undefined) ?? {})) if (!asked.has(key)) clean[key] = value;
  const { error } = await admin
    .from("user_app_setup")
    .upsert({ user_id: user.id, answers: clean, modules, completed_at: now, updated_at: now }, { onConflict: "user_id" });
  if (error) {
    console.error("saveAppSetupAction error:", error);
    return { error: "Enregistrement impossible, réessaie." };
  }
  if (isMaternity(clean) && !isMaternity(existing?.answers as Record<string, unknown> | undefined)) await onMaternity(user.id);
  revalidatePath("/dashboard", "layout");
  return {};
}

// Change seulement la façon de travailler d'un coach (page Mon équipe) :
// les autres réponses sont gardées, les modules recalculés, et un
// questionnaire pas encore terminé le reste (la bannière reste proposée).
export async function updateCareerModeAction(mode: string): Promise<{ error?: string }> {
  const user = await getUser();
  if (!user) return { error: "Non authentifié." };
  const profile = await getProfile(user.id);
  if (profile?.role !== "coach") return { error: "Réservé aux coachs." };
  const careerQ = COACH_QUESTIONS.find((q) => q.key === "career_mode");
  if (!careerQ?.options.some((o) => o.value === mode)) return { error: "Choix invalide." };

  const admin = createAdminClient();
  const { data: row } = await admin.from("user_app_setup").select("answers, completed_at").eq("user_id", user.id).maybeSingle();
  const answers = { ...((row?.answers as Record<string, unknown>) ?? {}), career_mode: mode };
  const modules = modulesFromAnswers([...COACH_QUESTIONS, ...MEMBER_QUESTIONS], answers);
  const { error } = await admin
    .from("user_app_setup")
    .upsert({ user_id: user.id, answers, modules, completed_at: row?.completed_at ?? null, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) {
    console.error("updateCareerModeAction error:", error);
    return { error: "Enregistrement impossible, réessaie." };
  }
  revalidatePath("/dashboard", "layout");
  return {};
}

// Active ou retire des disciplines (page Performances) sans repasser par tout
// le questionnaire : les autres réponses sont gardées.
export async function updatePracticeAction(practices: string[]): Promise<{ error?: string }> {
  const user = await getUser();
  if (!user) return { error: "Non authentifié." };
  const profile = await getProfile(user.id);
  const practiceQ = MEMBER_QUESTIONS.find((q) => q.key === "pratique");
  const allowed = new Set(practiceQ?.options.map((o) => o.value) ?? []);
  const clean = practices.filter((p) => allowed.has(p));
  const admin = createAdminClient();
  const { data: row } = await admin.from("user_app_setup").select("answers, completed_at").eq("user_id", user.id).maybeSingle();
  const answers = { ...((row?.answers as Record<string, unknown>) ?? {}), pratique: clean };
  const questions = profile?.role === "coach" ? [...COACH_QUESTIONS, ...MEMBER_QUESTIONS] : MEMBER_QUESTIONS;
  const modules = modulesFromAnswers(questions, answers);
  const { error } = await admin
    .from("user_app_setup")
    .upsert({ user_id: user.id, answers, modules, completed_at: row?.completed_at ?? null, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return { error: "Enregistrement impossible, réessaie." };
  if (isMaternity(answers) && !isMaternity(row?.answers as Record<string, unknown> | undefined)) await onMaternity(user.id);
  revalidatePath("/dashboard", "layout");
  return {};
}

// Process de montage du coach, un texte libre par format de contenu
// (Studio > Scripts > Montage, audit 2026-11-13). Stocké dans les réponses
// « Mon appli » pour ne pas créer de table.
export async function saveMontageProcessAction(formatId: string, text: string): Promise<{ error?: string }> {
  const user = await getUser();
  if (!user) return { error: "Non authentifié." };
  const { CONTENT_FORMATS } = await import("@/lib/content-formats");
  if (!CONTENT_FORMATS.some((f) => f.id === formatId)) return { error: "Format inconnu." };
  const clean = text.slice(0, 6000);
  const admin = createAdminClient();
  const { data: row } = await admin.from("user_app_setup").select("answers, modules, completed_at").eq("user_id", user.id).maybeSingle();
  const answers = (row?.answers as Record<string, unknown>) ?? {};
  const prev = (answers.montage_processes as Record<string, string> | undefined) ?? {};
  const next = { ...prev, [formatId]: clean };
  if (!clean.trim()) delete next[formatId];
  const { error } = await admin
    .from("user_app_setup")
    .upsert({ user_id: user.id, answers: { ...answers, montage_processes: next }, modules: row?.modules ?? {}, completed_at: row?.completed_at ?? null, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return { error: "Enregistrement impossible, réessaie." };
  return {};
}

/** Messages de setting et questions d'appel du coach (lib/script-book.ts). */
export async function saveScriptBookAction(raw: unknown): Promise<{ error?: string }> {
  const user = await getUser();
  if (!user) return { error: "Non authentifié." };
  if ((await getProfile(user.id))?.role !== "coach") return { error: "Réservé aux coachs." };
  const { cleanBook } = await import("@/lib/script-book");
  const admin = createAdminClient();
  const { data: row, error: readError } = await admin.from("user_app_setup").select("answers, modules, completed_at").eq("user_id", user.id).maybeSingle();
  if (readError) return { error: "Enregistrement impossible, réessaie." };
  const { error } = await admin
    .from("user_app_setup")
    .upsert({ user_id: user.id, answers: { ...((row?.answers as Record<string, unknown>) ?? {}), script_book: cleanBook(raw) }, modules: row?.modules ?? {}, completed_at: row?.completed_at ?? null, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return { error: "Enregistrement impossible, réessaie." };
  return {};
}

/** Catégories du Studio et scripts rangés à la main (lib/studio-cats.ts). Un geste à la fois. */
export async function saveStudioCatsAction(change: StudioChange): Promise<{ error?: string }> {
  const user = await getUser();
  if (!user) return { error: "Non authentifié." };
  if (change?.type !== "mark" && change?.type !== "cats" && change?.type !== "show") return { error: "Enregistrement impossible, réessaie." };
  const { applyStudio, cleanStudio } = await import("@/lib/studio-cats");
  const admin = createAdminClient();
  // D'autres réglages vivent dans la même colonne (téléphone et ordinateur ouverts
  // en même temps) : on n'écrit que si personne n'est passé entre-temps, sinon on relit.
  for (let i = 0; i < 4; i++) {
    const { data: row, error: readError } = await admin.from("user_app_setup").select("answers, updated_at").eq("user_id", user.id).maybeSingle();
    if (readError) break;
    const answers = (row?.answers as Record<string, unknown>) ?? {};
    const next = { answers: { ...answers, studio: applyStudio(cleanStudio(answers.studio), change) }, updated_at: new Date().toISOString() };
    if (!row) {
      const { error } = await admin.from("user_app_setup").insert({ user_id: user.id, modules: {}, ...next });
      if (!error) return {};
      continue;
    }
    const { data: done, error } = await admin.from("user_app_setup").update(next).eq("user_id", user.id).eq("updated_at", row.updated_at).select("user_id").maybeSingle();
    if (error) break;
    if (done) return {}; // Pas de revalidatePath : l'écran a déjà changé.
  }
  return { error: "Enregistrement impossible, réessaie." };
}

// Objectifs de contenu du jour (2026-11-15) : chaque coach fixe les siens
// dans le Studio, plus aucun quota écrit dans le code. Voir
// lib/content-targets.ts. Le temps de production sert seulement au calcul
// proposé pour les reels.
export async function saveContentTargetsAction(targets: unknown, productionTime: unknown): Promise<{ error?: string }> {
  const user = await getUser();
  if (!user) return { error: "Non authentifié." };
  const { cleanTargets, cleanProductionTime } = await import("@/lib/content-targets");
  const clean = cleanTargets(targets);
  const time = cleanProductionTime(productionTime);
  const admin = createAdminClient();
  const { data: row } = await admin.from("user_app_setup").select("answers, modules, completed_at").eq("user_id", user.id).maybeSingle();
  const answers: Record<string, unknown> = { ...((row?.answers as Record<string, unknown>) ?? {}), content_targets: clean };
  if (time) answers.production_time = time;
  else delete answers.production_time;
  const { error } = await admin
    .from("user_app_setup")
    .upsert({ user_id: user.id, answers, modules: row?.modules ?? {}, completed_at: row?.completed_at ?? null, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return { error: "Enregistrement impossible, réessaie." };
  revalidatePath("/dashboard/coach/studio");
  return {};
}
