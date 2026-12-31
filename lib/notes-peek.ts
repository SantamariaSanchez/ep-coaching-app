import { requireAuth } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { noteBody, noteTitle, type Note } from "@/lib/note-text";
import { getClientIntake, type ClientIntake } from "@/utils/client-intake";

// Ce que la personne a écrit sur elle, sous les yeux pendant qu'elle crée son
// programme ou sa diète : sa fiche, ses réglages de machines et ses notes.

export interface NotesPeekData {
  facts: { k: string; v: string }[];
  machines: { k: string; v: string }[];
  notes: { id: string; title: string; body: string }[];
}

const TRAINING: [string, keyof ClientIntake][] = [
  ["Objectif", "goal_3_months"], ["Dans un an", "goal_12_months"], ["Blessures", "injuries"], ["Santé", "health_issues"],
  ["Ce qui marche", "exercises_that_work"], ["Ce qui fait mal", "exercises_problematic"], ["Machines à éviter", "disliked_equipment"],
  ["Séances", "sessions_desired"], ["Durée", "session_duration"], ["Organisation", "current_routine"], ["Salle", "gym_name"], ["Cardio", "cardio_preference"], ["À savoir", "additional_notes"],
];
const FOOD: [string, keyof ClientIntake][] = [
  ["Objectif", "goal_3_months"], ["Dans un an", "goal_12_months"], ["Calories", "known_calories"], ["Protéines", "known_protein"], ["Glucides", "known_carbs"], ["Lipides", "known_fat"],
  ["Repas", "meals_ideal"], ["Journée type", "typical_day"], ["Aime", "liked_foods"], ["N'aime pas", "disliked_foods"], ["À éviter", "dietary_restrictions"], ["Santé", "health_issues"], ["Horaires", "work_hours"], ["À savoir", "additional_notes"],
];
const EMPTY = /^(non|aucune?|rien|tout|ras|-|0)\.?$/i;

export async function getNotesPeek(topic: string, self: boolean): Promise<NotesPeekData> {
  const guard = await requireAuth();
  if (!guard.ok) return { facts: [], machines: [], notes: [] };
  const admin = createAdminClient();
  const [intake, machines, notes] = await Promise.all([
    self ? getClientIntake(guard.userId).catch(() => null) : null,
    self && topic === "programme"
      ? admin.from("client_exercise_notes").select("exercise_name, note").eq("client_id", guard.userId).limit(60).then(({ data }) => data ?? [])
      : [],
    admin.from("notes").select("id, title, body, attachment_path, created_at").eq("owner_id", guard.userId).order("pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(60)
      .then(({ data }) => (data ?? []) as Pick<Note, "id" | "title" | "body" | "attachment_path" | "created_at">[]),
  ]);
  const facts = (topic === "programme" ? TRAINING : FOOD)
    .map(([k, col]) => ({ k, v: String(intake?.[col] ?? "").trim() }))
    .filter((f) => f.v && !EMPTY.test(f.v));
  return {
    facts,
    machines: (machines as { exercise_name: string; note: string }[]).filter((m) => m.note?.trim()).map((m) => ({ k: m.exercise_name, v: m.note.trim() })),
    notes: notes.map((n) => ({ id: n.id, title: noteTitle(n), body: noteBody(n).slice(0, 4000) })),
  };
}
