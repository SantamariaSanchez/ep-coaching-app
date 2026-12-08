// Ce que l'IA sait de LA personne (objectif, niveau, sécurité alimentaire),
// lu en base pour adapter chaque message à qui le reçoit, pas à une seule
// cible. Préférences d'abord, profil sinon. Le texte vient de
// lib/relaunch-context.ts (pur, testé). Toute erreur renvoie "" : un souci de
// lecture ne doit jamais bloquer un message.
import { createAdminClient } from "@/lib/supabase-admin";
import { relaunchContext } from "@/lib/relaunch-context";

export async function getPersonalContext(userId: string): Promise<string> {
  try {
    const admin = createAdminClient();
    const [{ data: profile }, { data: prefs }] = await Promise.all([
      admin.from("profiles").select("goal, level, eating_relationship").eq("id", userId).maybeSingle(),
      admin.from("member_preferences").select("primary_goal, experience_level").eq("id", userId).maybeSingle(),
    ]);
    return relaunchContext({
      goal: (prefs?.primary_goal as string | null) ?? (profile?.goal as string | null) ?? null,
      level: (prefs?.experience_level as string | null) ?? (profile?.level as string | null) ?? null,
      eatingRelationship: profile?.eating_relationship ?? null,
    });
  } catch {
    return "";
  }
}
