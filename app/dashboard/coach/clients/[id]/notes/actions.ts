"use server";
import { requireOwnClient } from "@/lib/auth-guards";

import { createAdminClient } from "@/lib/supabase-admin";
import { revalidatePath } from "next/cache";
import type { CoachNoteInput, KeyDecisionInput } from "@/utils/notes";
import { stripProtected } from "@/lib/safe-row";

export async function saveCoachNote(
  clientId: string,
  noteId: string | null,
  data: Partial<CoachNoteInput>
): Promise<{ error?: string; id?: string }> {
  const guard = await requireOwnClient(clientId);
  if (!guard.ok) return { error: guard.error };
  try {
    const supabase = createAdminClient(); // admin bypasses RLS for cross-user writes

    if (noteId) {
      const { error } = await supabase
        .from("coach_notes")
        .update({ ...stripProtected(data), updated_at: new Date().toISOString() })
        .eq("id", noteId)
        .eq("client_id", clientId);
      if (error) return { error: "Erreur lors de la mise à jour." };
      revalidatePath(`/dashboard/coach/clients/${clientId}/notes`);
      return { id: noteId };
    }
    const { data: row, error } = await supabase
      .from("coach_notes")
      .insert({ ...stripProtected(data), client_id: clientId })
      .select("id")
      .single();
    if (error || !row) return { error: "Erreur lors de l'enregistrement." };
    revalidatePath(`/dashboard/coach/clients/${clientId}/notes`);
    return { id: row.id as string };
  } catch {
    return { error: "Erreur inattendue." };
  }
}

export async function saveKeyDecision(
  clientId: string,
  data: KeyDecisionInput,
  id?: string
): Promise<{ error?: string; id?: string }> {
  const guard = await requireOwnClient(clientId);
  if (!guard.ok) return { error: guard.error };
  try {
    const supabase = createAdminClient(); // admin bypasses RLS for cross-user writes
    const table = supabase.from("key_decisions");
    const { data: row, error } = id
      ? await table.update(stripProtected(data)).eq("id", id).eq("client_id", clientId).select("id").maybeSingle()
      : await table.insert({ ...stripProtected(data), client_id: clientId }).select("id").single();
    if (error || !row) return { error: "Erreur lors de l'enregistrement." };

    revalidatePath(`/dashboard/coach/clients/${clientId}/notes`);
    return { id: row.id as string };
  } catch {
    return { error: "Erreur inattendue." };
  }
}

export async function deleteKeyDecision(
  clientId: string,
  decisionId: string
): Promise<{ error?: string }> {
  const guard = await requireOwnClient(clientId);
  if (!guard.ok) return { error: guard.error };
  try {
    const supabase = createAdminClient(); // admin bypasses RLS for cross-user writes
    const { error } = await supabase
      .from("key_decisions")
      .delete()
      .eq("id", decisionId)
      .eq("client_id", clientId);

    if (error) return { error: "Erreur lors de la suppression." };

    revalidatePath(`/dashboard/coach/clients/${clientId}/notes`);
    return {};
  } catch {
    return { error: "Erreur inattendue." };
  }
}
