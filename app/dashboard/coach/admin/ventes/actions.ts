"use server";

import { revalidatePath } from "next/cache";
import { deriveTitle, insertNote } from "@/lib/notes";
import { requireCoach } from "@/lib/auth-guards";
import { createServerSupabase } from "@/lib/supabase-server";
import { checkRateLimit, PRESETS } from "@/lib/rate-limit";
import { todayInParis } from "@/lib/dates";
import { SALES_CALL_KIND_LABEL, type SalesCallKind } from "@/lib/sales-call-kinds";
import { createAdminClient } from "@/lib/supabase-admin";
import { stripProtected } from "@/lib/safe-row";
import { TRANSCRIPT_MAX, transcriptSideEffects } from "@/lib/sales-call-transcript";

const PATH = "/dashboard/coach/admin/ventes";

export async function addSalesCall(input: {
  leadName: string;
  callDate: string; // "YYYY-MM-DD"
  kind?: SalesCallKind;
}): Promise<{ error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const limited = await checkRateLimit(`sales-call-create:${guard.userId}`, PRESETS.write.limit, PRESETS.write.windowSeconds);
  if (!limited.allowed) return { error: "Trop de tentatives, réessaie dans un instant." };

  const leadName = input.leadName.trim();
  if (!leadName) return { error: "Le nom du lead est requis." };

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("sales_calls").insert({
    coach_id: guard.userId,
    lead_name: leadName,
    // MASTERCLASS.md Axe L : todayInParis(), pas new Date().toISOString().
    call_date: input.callDate || todayInParis(),
    call_kind: input.kind && input.kind in SALES_CALL_KIND_LABEL ? input.kind : "decouverte",
  });
  if (error) return { error: "Erreur lors de l'enregistrement." };

  revalidatePath(PATH);
  return {};
}

// Un seul point d'entrée pour les 3 mises à jour ponctuelles (show up,
// closing, CA) plutôt que 3 actions quasi identiques : la table se met à
// jour ligne par ligne au fil des appels, jamais en masse.
export async function updateSalesCall(
  id: string,
  patch: Partial<{
    show_up: boolean | null;
    closed: boolean | null;
    revenue_amount: number | null;
    notes: string;
    call_kind: SalesCallKind;
    recording_url: string | null;
    recording_consent: boolean | null;
    followup_url: string | null;
    prospect_questions: string | null;
    transcript: string | null;
  }>
): Promise<{ error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const clean = { ...stripProtected(patch) } as typeof patch;
  // Liens d'enregistrement et de retour d'appel : https uniquement.
  for (const key of ["recording_url", "followup_url"] as const) {
    const v = clean[key];
    if (typeof v === "string" && v.trim()) {
      if (!/^https:\/\/[^\s]+$/i.test(v.trim()) || v.length > 500) return { error: "Le lien doit commencer par https://." };
      clean[key] = v.trim();
    } else if (key in clean) {
      clean[key] = null;
    }
  }
  if (clean.call_kind && !(clean.call_kind in SALES_CALL_KIND_LABEL)) return { error: "Type d'appel inconnu." };
  if (typeof clean.prospect_questions === "string") clean.prospect_questions = clean.prospect_questions.slice(0, 4000) || null;
  if (typeof clean.notes === "string") clean.notes = clean.notes.slice(0, 4000);
  if (typeof clean.transcript === "string") clean.transcript = clean.transcript.slice(0, TRANSCRIPT_MAX).trim() || null;

  const supabase = await createServerSupabase();
  // Un transcript collé = l'appel a eu lieu ; ses questions deviennent des
  // notes à relire (seulement si le champ questions est vide).
  if (clean.transcript) {
    const { data: current } = await supabase
      .from("sales_calls")
      .select("show_up, prospect_questions")
      .eq("id", id)
      .eq("coach_id", guard.userId)
      .maybeSingle();
    if (current) Object.assign(clean, transcriptSideEffects(clean.transcript, current as { show_up: boolean | null; prospect_questions: string | null }));
  }
  const { error } = await supabase
    .from("sales_calls")
    .update({ ...clean, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("coach_id", guard.userId); // RLS couvre déjà ça, ceinture et bretelles

  if (error) return { error: "Erreur lors de la mise à jour." };

  revalidatePath(PATH);
  return {};
}

export async function deleteSalesCall(id: string): Promise<{ error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("sales_calls").delete().eq("id", id).eq("coach_id", guard.userId);
  if (error) return { error: "Erreur lors de la suppression." };

  revalidatePath(PATH);
  return {};
}

// Chaque question posée par une personne en appel est un contenu qu'on n'a
// pas encore fait (Mastermind, vente) : elles partent dans les notes, à côté
// des scripts, jamais en doublon.
export async function saveProspectQuestionsAsNote(id: string): Promise<{ error?: string; added?: number }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const supabase = await createServerSupabase();
  const { data: call } = await supabase
    .from("sales_calls")
    .select("prospect_questions, lead_name")
    .eq("id", id)
    .eq("coach_id", guard.userId)
    .maybeSingle();
  const raw = (call?.prospect_questions as string | null) ?? "";
  const questions = raw.split(/\n+/).map((q) => q.trim().replace(/^[-*\d.)\s]+/, "")).filter((q) => q.length >= 8).slice(0, 20);
  if (questions.length === 0) return { error: "Aucune question à envoyer (une par ligne)." };

  // Une note par appel (#question), jamais deux fois le même texte.
  const body = `Questions posées en appel :\n${questions.map((q) => `- ${q.slice(0, 300)}`).join("\n")}`;
  const { data: same } = await createAdminClient().from("notes").select("id").eq("owner_id", guard.userId).eq("body", body).limit(1).maybeSingle();
  if (same) return { added: 0 };
  const noteId = await insertNote(guard.userId, { text: body, title: deriveTitle(questions[0]), tags: ["question"] });
  if (!noteId) return { error: "Note impossible à enregistrer." };

  revalidatePath("/dashboard/coach/notes");
  revalidatePath("/dashboard/coach/studio");
  return { added: questions.length };
}
