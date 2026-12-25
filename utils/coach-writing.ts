import { cache } from "react";
import { createAdminClient } from "@/lib/supabase-admin";
import { isSubscribed, type Profile } from "@/utils/auth-client";

// Les membres gratuits ne peuvent pas écrire en premier au coach : seulement
// lui répondre une fois qu'il a ouvert la conversation, pour éviter que le
// coach se retrouve sollicité par des membres qu'il ne suit pas activement.
// Les clients payants peuvent toujours écrire. Une seule règle pour tous les
// écrans qui proposent « Écrire » : jamais de bouton vers une zone fermée.
const opened = cache(async (coachId: string, clientId: string): Promise<boolean> => {
  try {
    const { count } = await createAdminClient()
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", clientId)
      .eq("sender_id", coachId);
    return (count ?? 0) > 0;
  } catch {
    return false;
  }
});

export async function canWriteCoach(profile: Pick<Profile, "id" | "coach_id" | "subscription_status"> | null): Promise<boolean> {
  if (!profile?.coach_id) return false;
  return isSubscribed(profile as Profile) || opened(profile.coach_id, profile.id);
}
