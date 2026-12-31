import { createServerSupabase } from "@/lib/supabase-server";
import type { Db } from "@/lib/db-types";
import { todayInParis } from "@/lib/dates";
import { addDaysIso, diffDaysIso } from "@/lib/roadmap-weeks";
import { trainingAdherence, type AdherenceLevel } from "@/lib/training-adherence";
import { fullProgramName } from "@/lib/lighter-program";
import { createAdminClient } from "@/lib/supabase-admin";
import { painZonesIn, programBeforePain, type PainZone } from "@/lib/pain-program";
import { SKIP_TIMES, skippedExercise } from "@/lib/skipped-exercise";
import type { ProgramWithDays } from "@/utils/programs";

// Le programme colle-t-il à ce que la personne tient vraiment ? Lu sur les
// deux dernières semaines, affiché en haut de Mon programme.

export interface ProgramFit {
  level: AdherenceLevel;
  done14: number;
  planned14: number;
  suggested: number | null;
  /** Programme complet à remettre, quand celui-ci est une version allégée. */
  fullId: string | null;
  /** Un exercice jamais fait les 3 dernières fois où il était prévu. */
  skipped: string | null;
}

/** Les dernières séances terminées de ce programme, et ce qui y a été fait. */
async function findSkipped(db: Db, userId: string, program: ProgramWithDays): Promise<string | null> {
  const { data } = await db.from("sessions").select("id, day_label").eq("client_id", userId).eq("is_completed", true)
    .gte("created_at", program.created_at).order("created_at", { ascending: false }).limit(16);
  const sessions = (data as { id: string; day_label: string | null }[] | null) ?? [];
  if (sessions.length < SKIP_TIMES) return null;
  const { data: sets, error } = await db.from("session_sets").select("session_id, exercise_name").in("session_id", sessions.map((s) => s.id)).limit(1000);
  // Lecture ratée ou coupée : un exercice fait passerait pour un exercice sauté.
  if (error || !sets || sets.length >= 1000) return null;
  const names = new Map<string, string[]>();
  for (const r of sets as { session_id: string; exercise_name: string }[]) names.set(r.session_id, [...(names.get(r.session_id) ?? []), r.exercise_name]);
  return skippedExercise(program.days, sessions.map((s) => ({ day_label: s.day_label, names: names.get(s.id) ?? [] })));
}

/** Ses zones douloureuses, et le programme à remettre quand des exercices sont de côté. */
export async function getProgramPain(userId: string, program: ProgramWithDays): Promise<{ zones: PainZone[]; beforeId: string | null }> {
  const admin = createAdminClient();
  const before = programBeforePain(program.name);
  const [{ data: intake }, { data: old }] = await Promise.all([
    admin.from("client_intake").select("injuries").eq("client_id", userId).maybeSingle(),
    before ? admin.from("programs").select("id").eq("client_id", userId).eq("name", before).eq("is_active", false).order("created_at", { ascending: false }).limit(1) : Promise.resolve({ data: null }),
  ]);
  return { zones: painZonesIn((intake as { injuries: string | null } | null)?.injuries), beforeId: (old as { id: string }[] | null)?.[0]?.id ?? null };
}

export async function getProgramFit(userId: string, program: ProgramWithDays, db?: Db): Promise<ProgramFit | null> {
  try {
    const supabase = db ?? (await createServerSupabase());
    const today = todayInParis();
    const base = fullProgramName(program.name);
    const [{ count }, { data: full }, skipped] = await Promise.all([
      supabase.from("sessions").select("id", { count: "exact", head: true }).eq("client_id", userId).eq("is_completed", true).gte("session_date", addDaysIso(today, -13)),
      base ? supabase.from("programs").select("id").eq("client_id", userId).eq("name", base).eq("is_active", false).order("created_at", { ascending: false }).limit(1) : Promise.resolve({ data: null }),
      findSkipped(supabase as Db, userId, program).catch(() => null),
    ]);
    const done14 = count ?? 0;
    const planned = program.days.length;
    const a = trainingAdherence({ plannedPerWeek: planned, done14d: done14, weeksSinceStart: Math.floor(diffDaysIso(program.created_at.slice(0, 10), today) / 7) });
    return { level: a.level, done14, planned14: planned * 2, suggested: a.suggestedPerWeek, fullId: (full as { id: string }[] | null)?.[0]?.id ?? null, skipped };
  } catch {
    return null;
  }
}
