import { redirect } from "next/navigation";
import { getUser, getProfile, getClients } from "@/utils/auth";
import { createServerSupabase } from "@/lib/supabase-server";
import type { RoadmapHorizon } from "@/lib/coach-roadmap";
import { getBusinessGoals, currentMonthRevenue } from "@/lib/coach-business-goals";
import { getBusinessCanvas } from "@/lib/coach-business-canvas";
import { getNetworkContacts } from "@/lib/coach-network";
import { getHabitDays, getWeeklyBusinessStats } from "@/lib/business-non-negotiables";
import { emptyDay, isDayRespected } from "@/lib/business-habits";
import { todayInParis } from "@/lib/dates";
import StrategyPage from "@/components/coach/business/StrategyPage";
import type { RoadmapMilestone, Visions } from "@/components/coach/business/VisionSheet";

// La stratégie du coach en un écran : sa journée, ses 7 derniers jours, ses
// objectifs, et le long terme derrière 4 lignes. Remplace les 7 onglets et la
// page Pilotage (24/12/2026).
export default async function CoachBusinessPage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (!profile || profile.role === "client") redirect("/dashboard/client");

  const today = todayInParis();
  const supabase = await createServerSupabase();
  const [{ data: checklist }, { data: visionRows }, { data: milestones }, goals, canvas, contacts, clients, profit, days, week] = await Promise.all([
    supabase.from("coach_business_checklist").select("item_key").eq("coach_id", user.id).eq("done", true),
    supabase.from("coach_business_roadmap").select("horizon, vision").eq("coach_id", user.id),
    supabase.from("coach_roadmap_milestones").select("id, horizon, label, done").eq("coach_id", user.id).order("position"),
    getBusinessGoals(user.id),
    getBusinessCanvas(user.id),
    getNetworkContacts(user.id),
    getClients(user.id),
    currentMonthRevenue(user.id),
    getHabitDays(user.id, today),
    getWeeklyBusinessStats(user.id, today, !!profile.is_platform_owner),
  ]);

  const visions: Visions = {};
  for (const row of visionRows ?? []) if (row.vision) visions[row.horizon as RoadmapHorizon] = row.vision as string;

  return (
    <StrategyPage
      day={days.find((d) => d.logDate === today) ?? emptyDay(today)}
      otherDays={days.filter((d) => d.logDate !== today && isDayRespected(d)).map((d) => d.logDate)}
      week={week}
      goals={goals}
      clients={clients.filter((c) => c.subscription_status === "active").length}
      profit={profit}
      visions={visions}
      milestones={(milestones ?? []) as RoadmapMilestone[]}
      canvas={canvas}
      contacts={contacts}
      checklist={(checklist ?? []).map((r) => r.item_key as string)}
    />
  );
}
