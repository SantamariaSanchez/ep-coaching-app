import type { SupabaseClient } from "@supabase/supabase-js";
import type { Roadmap, RoadmapPhase, RoadmapObjective } from "@/utils/roadmap";
import { computePhasePilot, type PhasePilot, type PilotPerspective } from "@/lib/phase-pilot";
import { addDaysIso, isValidIsoDate } from "@/lib/roadmap-weeks";
import { eatingSafetyLevel, parseEatingRelation } from "@/lib/eating-safety";
import { todayInParis } from "@/lib/dates";

// La road map et où elle en est, pour les 3 vues : la sienne, celle du coach,
// et celle d'une cliente lue par son coach. Le client Supabase est fourni par
// l'appelant APRÈS vérification des droits (getUser, requireOwnClient).
//
// Une erreur de lecture n'est JAMAIS maquillée en « pas de road map » : le
// formulaire de création vide s'afficherait, et l'enregistrer écraserait la
// vraie (panne Supabase de septembre).

export interface RoadmapPageData {
  roadmap: Roadmap | null;
  phases: RoadmapPhase[];
  objectives: RoadmapObjective[];
  /** La road map n'a pas pu être lue : ne rien afficher comme « vide ». */
  error: boolean;
  pilot: PhasePilot | null;
  /** Relation compliquée à la nourriture : ses poids ne s'affichent pas chez elle. */
  hideWeight: boolean;
}

export async function loadRoadmapPageData(supabase: SupabaseClient, clientId: string, perspective: PilotPerspective): Promise<RoadmapPageData> {
  const empty: RoadmapPageData = { roadmap: null, phases: [], objectives: [], error: false, pilot: null, hideWeight: false };
  const today = todayInParis();
  try {
    const { data, error } = await supabase.from("roadmaps").select("*").eq("client_id", clientId).maybeSingle();
    if (error) throw error;
    if (!data) return empty;
    const roadmap = data as Roadmap;
    // 1 000 jours au plus pour une longue phase peu pesée, sous le plafond de PostgREST.
    const from = isValidIsoDate(roadmap.start_date) && roadmap.start_date > addDaysIso(today, -900) ? roadmap.start_date : addDaysIso(today, -900);
    const since = from < addDaysIso(today, -56) ? from : addDaysIso(today, -56);
    const [phasesRes, objectivesRes, weightsRes, profileRes] = await Promise.all([
      supabase.from("roadmap_phases").select("*").eq("roadmap_id", roadmap.id).order("position"),
      supabase.from("roadmap_objectives").select("*").eq("roadmap_id", roadmap.id).order("target_date"),
      supabase.from("daily_logs").select("log_date, weight_morning").eq("client_id", clientId).not("weight_morning", "is", null).gte("log_date", since).lte("log_date", today).order("log_date").limit(1000),
      supabase.from("profiles").select("competition_date, eating_relationship").eq("id", clientId).maybeSingle(),
    ]);
    if (phasesRes.error) throw phasesRes.error;
    if (objectivesRes.error) throw objectivesRes.error;
    // Sans les pesées, la road map s'affiche quand même : il manque une phrase.
    if (weightsRes.error || profileRes.error) console.error("loadRoadmapPageData:", weightsRes.error ?? profileRes.error);
    const phases = (phasesRes.data ?? []) as RoadmapPhase[];
    const objectives = (objectivesRes.data ?? []) as RoadmapObjective[];
    const profile = profileRes.data as { competition_date: string | null; eating_relationship: string | null } | null;
    const day = profile?.competition_date?.slice(0, 10) ?? null;
    const hideWeight = perspective === "self" && (!!profileRes.error || eatingSafetyLevel(parseEatingRelation(profile?.eating_relationship)) === "stop");
    const weights = ((weightsRes.data ?? []) as { log_date: string; weight_morning: number | string }[])
      .map((r) => ({ date: r.log_date, kg: Number(r.weight_morning) }))
      .filter((w) => w.kg > 0);
    const pilot = computePhasePilot({ roadmap, phases, objectives, today, weights: hideWeight ? [] : weights, competitionDate: isValidIsoDate(day) ? day : null, perspective });
    return { roadmap, phases, objectives, error: false, pilot, hideWeight };
  } catch (e) {
    console.error("loadRoadmapPageData error:", e);
    return { ...empty, error: true };
  }
}
