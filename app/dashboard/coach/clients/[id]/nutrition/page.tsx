import { redirect, notFound } from "next/navigation";
import { getUser, getProfile, getClientById } from "@/utils/auth";
import { todayInParis } from "@/lib/dates";
import {
  getNutritionProfile,
  getTodayLogs,
  getLast30DaysLogs,
  getAllFoods,
  getActiveDietPlan,
} from "@/utils/nutrition";
import { getClientSupplements } from "@/utils/supplements";
import {
  suggestSupplement,
  setSupplementStatus,
  deleteSupplement,
} from "./actions";
import CoachClientNutritionTabs from "@/components/ui/CoachClientNutritionTabs";
import SeasonModeBadge from "@/components/ui/SeasonModeBadge";

export default async function CoachClientNutritionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const user = await getUser();
  if (!user) redirect("/");

  const [profile, client] = await Promise.all([
    getProfile(user.id),
    getClientById(id, user.id),
  ]);

  if (profile?.role === "client") redirect("/dashboard/client");
  if (!client) notFound();

  const today = todayInParis();

  const [nutritionProfile, todayLogs, historyLogs, foods, activePlan, supplements] = await Promise.all([
    getNutritionProfile(id),
    getTodayLogs(id, today),
    getLast30DaysLogs(id),
    getAllFoods(),
    getActiveDietPlan(id),
    getClientSupplements(id),
  ]);

  return (
    <div className="px-4 py-5 ep-page-medium page-transition">
      <h1 className="ep-h1 mb-4" style={{ fontSize: 24 }}>{client.full_name}{client.competition_category && <SeasonModeBadge mode={client.season_mode} />}</h1>
      <CoachClientNutritionTabs
        clientId={id}
        nutritionProfile={nutritionProfile}
        todayLogs={todayLogs}
        historyLogs={historyLogs}
        foods={foods}
        activePlan={activePlan}
        today={today}
        supplements={supplements}
        suggestSupplement={suggestSupplement}
        setSupplementStatus={setSupplementStatus}
        deleteSupplement={deleteSupplement}
      />
    </div>
  );
}
