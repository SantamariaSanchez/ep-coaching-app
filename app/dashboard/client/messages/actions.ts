"use server";

import { HUMAN_VOICE_RULES, humanizeGenerated } from "@/lib/human-voice";
import Anthropic from "@anthropic-ai/sdk";
import { requireClient } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { checkRateLimit, PRESETS } from "@/lib/rate-limit";
import { getAICoachByKey, buildAICoachSystemPrompt, extractEscalation } from "@/lib/ai-coaches";
import { getEatingRelation } from "@/lib/eating-safety-server";
import { eatingSafetyLevel } from "@/lib/eating-safety";
import { getPersonalContext } from "@/lib/personal-context-server";
import { escalateToHumanCoach } from "@/lib/ai-coach-escalation";
import { revalidatePath } from "next/cache";

// Deuxième moitié du comportement autonome d'un coach IA (voir aussi
// lib/ai-coach-welcome.ts pour le premier message) : quand SON client lui
// écrit, il répond vraiment, comme le ferait un coach humain — appelée
// depuis ConversationView juste après l'envoi réussi d'un message texte à
// un coach dont isPeerAICoach est vrai.
//
// Volontairement silencieuse en cas d'échec (limite de débit, coach pas
// réellement IA, pas de nouveau message côté client...) : le message du
// client, lui, est déjà bien envoyé au moment où cette action se déclenche
// (voir ConversationView.sendText) — un souci ici ne doit jamais donner
// l'impression que l'envoi du client lui-même a échoué.
export async function triggerAICoachReply(aiCoachId: string): Promise<{ error?: string }> {
  const guard = await requireClient();
  if (!guard.ok) return {};

  try {
    const admin = createAdminClient();

    // Vérifie que ce coach est réellement CELUI du client courant et
    // réellement IA — jamais de confiance sur le seul id transmis par le
    // client (RLS mise à part, appartenance métier vérifiée explicitement).
    const { data: client } = await admin
      .from("profiles")
      .select("coach_id, full_name")
      .eq("id", guard.userId)
      .maybeSingle();
    if (!client || client.coach_id !== aiCoachId) return {};

    const { data: coach } = await admin
      .from("profiles")
      .select("is_ai_coach, ai_coach_key")
      .eq("id", aiCoachId)
      .maybeSingle();
    if (!coach?.is_ai_coach || !coach.ai_coach_key) return {};

    const persona = getAICoachByKey(coach.ai_coach_key);
    if (!persona) return {};

    if (!process.env.ANTHROPIC_API_KEY) return {};

    const limited = await checkRateLimit(`ai-coach-reply:${guard.userId}`, PRESETS.ai.limit, PRESETS.ai.windowSeconds);
    if (!limited.allowed) return {};

    // Les 30 DERNIERS messages, remis dans l'ordre : trier par ordre
    // croissant avant la limite renvoyait les 30 premiers de la
    // conversation, sans le message que le client vient d'envoyer. Passé 30
    // messages, le coach IA ne répondait donc plus jamais.
    const { data: history } = await admin
      .from("messages")
      .select("sender_id, content, type")
      .eq("conversation_id", guard.userId)
      .order("created_at", { ascending: false })
      .limit(30);

    const textHistory = ((history as { sender_id: string; content: string | null; type: string }[]) ?? [])
      .reverse()
      .filter((m) => m.type === "text" && m.content)
      .map((m) => ({
        role: (m.sender_id === aiCoachId ? "assistant" : "user") as "assistant" | "user",
        content: m.content as string,
      }));

    // L'API exige que la conversation commence par un message « user » : or
    // elle s'ouvre sur le message de bienvenue du coach IA
    // (lib/ai-coach-welcome.ts), et la fenêtre des 30 derniers peut aussi
    // démarrer sur une réponse du coach. Ces messages de tête sont retirés,
    // sinon l'appel était refusé et le coach IA ne répondait pas.
    while (textHistory.length > 0 && textHistory[0].role === "assistant") textHistory.shift();

    // Rien à répondre (dernier message déjà du coach, ou historique vide) —
    // évite qu'une double invocation ou un ordre inattendu ne fasse
    // répondre le coach IA à lui-même.
    if (textHistory.length === 0 || textHistory[textHistory.length - 1].role !== "user") return {};

    // Relation à l'alimentation pas renseignée = traitée comme « stop » :
    // aucun chiffre de déficit tant qu'on ne sait pas (règle 5).
    const [relation, personal] = await Promise.all([getEatingRelation(guard.userId), getPersonalContext(guard.userId)]);
    const eatingSafety = relation ? eatingSafetyLevel(relation) : "stop";

    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const response = await anthropic.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 600,
      system: buildAICoachSystemPrompt(persona, eatingSafety) + (personal ? `\n\nCe que tu sais de la personne : ${personal}` : "") + `\n\n${HUMAN_VOICE_RULES}`,
      messages: textHistory,
    });

    const raw = (response.content[0] as { type: string; text: string }).text ?? "";
    // Escalade réelle (voir lib/ai-coach-escalation.ts) : le marqueur est lu
    // où qu'il soit et ne doit jamais atteindre le client. Un marqueur seul,
    // sans texte, déclenche quand même l'escalade avec une réponse de repli.
    const { escalate: shouldEscalate, text: rawText } = extractEscalation(raw);
    const text = humanizeGenerated(rawText);
    const reply = text || (shouldEscalate
      ? "Ce sujet mérite l'avis d'un humain. Je transmets à Santamaria, qui revient vers toi ici. Si c'est urgent ou médical, parles-en à ton médecin."
      : "");
    if (!reply) return {};

    const { error: insertError } = await admin.from("messages").insert({
      conversation_id: guard.userId,
      sender_id: aiCoachId,
      receiver_id: guard.userId,
      type: "text",
      content: reply,
      is_read: false,
    });
    if (insertError) console.error("triggerAICoachReply insert error:", insertError);

    if (shouldEscalate) {
      const lastClientMessage = textHistory[textHistory.length - 1].content;
      await escalateToHumanCoach(guard.userId, persona.name, lastClientMessage);
    }

    revalidatePath("/dashboard/client/messages");
    return {};
  } catch (e) {
    console.error("triggerAICoachReply error:", e);
    return {};
  }
}
