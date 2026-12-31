import { cache } from "react";
import { createAdminClient } from "@/lib/supabase-admin";
import { EMPTY_SETUP, type AppSetup, type ModuleKey, type Modules } from "@/lib/app-setup";

// Lecture de la configuration "Mon appli" d'un utilisateur (voir
// lib/app-setup.ts). Sans ligne en base : configuration vide, donc appli
// complète (tous les modules actifs sauf les nouveautés optionnelles).
export const getAppSetup = cache(async function getAppSetup(userId: string): Promise<AppSetup> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.from("user_app_setup").select("answers, modules, completed_at").eq("user_id", userId).maybeSingle();
    if (error || !data) return EMPTY_SETUP;
    return {
      answers: (data.answers as Record<string, unknown>) ?? {},
      modules: (data.modules as Modules) ?? {},
      completed: !!data.completed_at,
    };
  } catch {
    return EMPTY_SETUP;
  }
});

/** Cache une partie de l'appli qui ne la concerne pas (elle la remet quand elle veut dans « Mon appli »). */
export async function hideModule(userId: string, key: ModuleKey): Promise<void> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("user_app_setup").select("answers, modules, completed_at").eq("user_id", userId).maybeSingle();
  if (error) return;
  await admin.from("user_app_setup").upsert(
    { user_id: userId, answers: data?.answers ?? {}, modules: { ...((data?.modules as Modules) ?? {}), [key]: false }, completed_at: data?.completed_at ?? null, updated_at: new Date().toISOString() },
    { onConflict: "user_id" }
  );
}
