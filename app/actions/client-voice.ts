"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { VOICE_THEMES, VOICE_SOURCE_LABELS } from "@/lib/client-voice";
import { insertNote } from "@/lib/notes";
import { getClientVoice } from "@/lib/client-voice-server";

/**
 * Garde un thème de « Ce que tes clientes te demandent » dans les notes
 * (tag #question). Les exemples sont relus côté
 * serveur et anonymisés : rien de ce que le navigateur envoie n'est repris.
 */
export async function voiceThemeToNoteAction(themeId: string): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  if (!VOICE_THEMES.some((t) => t.id === themeId)) return { error: "Thème inconnu." };
  const admin = createAdminClient();
  const { data: me } = await admin.from("profiles").select("role, is_platform_owner").eq("id", guard.userId).maybeSingle();
  if (!me || me.role === "client") return { error: "Réservé aux coachs." };

  const voice = await getClientVoice(guard.userId, !!me.is_platform_owner, 30);
  const theme = voice.themes.find((t) => t.id === themeId);
  if (!theme) return { error: "Plus aucune phrase sur ce thème ce mois-ci." };

  const body = [
    `Thème qui revient : ${theme.label} (${theme.count} fois en 30 jours).`,
    "Ce qu'elles écrivent (anonyme) :",
    ...theme.examples.map((e) => `- « ${e.text} » (${VOICE_SOURCE_LABELS[e.source]})`),
    "",
    "Ouvre sur la question telle qu'elle revient, réponds avec une règle simple et refaisable. Ne nomme ni ne reconnais jamais personne.",
  ].join("\n");
  const id = await insertNote(guard.userId, { text: body, title: theme.angle.replace(/^«\s*|\s*»$/g, "").slice(0, 200), tags: ["question"] });
  if (!id) return { error: "Note impossible à enregistrer." };
  revalidatePath("/dashboard/coach/notes");
  revalidatePath("/dashboard/coach/studio");
  return {};
}
