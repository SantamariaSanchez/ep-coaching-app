"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { composeWeeklyNote, type WeeklyAnswers } from "@/lib/lived-content";

type Result = { error?: string };

/** Enregistre « ma semaine » : une note #vécu avec seulement les réponses données. */
export async function saveWeeklyLivedAction(answers: WeeklyAnswers): Promise<Result> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const cleaned: WeeklyAnswers = {};
  for (const [k, v] of Object.entries(answers ?? {})) if (typeof v === "string") cleaned[k] = v.slice(0, 4000);
  const note = composeWeeklyNote(cleaned);
  if (!note) return { error: "Réponds au moins à une question." };
  const { error } = await createAdminClient()
    .from("notes")
    .insert({ owner_id: guard.userId, title: note.title, body: note.text, tags: note.tags, kind: "note" });
  if (error) {
    console.error("saveWeeklyLivedAction error:", error);
    return { error: "Note impossible à enregistrer." };
  }
  revalidatePath("/dashboard/coach/studio");
  revalidatePath("/dashboard/coach/notes");
  return {};
}
