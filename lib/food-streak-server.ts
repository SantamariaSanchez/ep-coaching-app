import { cache } from "react";
import { createAdminClient } from "@/lib/supabase-admin";
import { todayInParis } from "@/lib/dates";
import { followedFoodDays, type FoodLogRow } from "@/lib/food-adherence";
import { foodFlame, type FoodFlame } from "@/lib/food-streak";
import { getEatingRelation } from "@/lib/eating-safety-server";
import { eatingSafetyLevel } from "@/lib/eating-safety";

const PAGE = 1000;

/**
 * La flamme d'une personne. Absente si sa relation à l'alimentation est
 * signalée : compter les jours où l'on compte n'aide personne dans ce cas.
 * Module serveur : l'appelant a déjà vérifié à qui appartient `userId`.
 */
export const getFoodFlame = cache(async (userId: string): Promise<FoodFlame | null> => {
  try {
    if (eatingSafetyLevel(await getEatingRelation(userId)) !== "clear") return null;
    const admin = createAdminClient();
    const logs = (page: number) =>
      admin.from("food_logs").select("logged_at, diet_plan_meal_id").eq("client_id", userId).is("diet_plan_meal_id", null)
        .order("logged_at", { ascending: false }).range(page * PAGE, (page + 1) * PAGE - 1);
    const [a, b, checks] = await Promise.all([
      logs(0), logs(1),
      admin.from("meal_checks").select("log_date").eq("client_id", userId).order("log_date", { ascending: false }).limit(PAGE),
    ]);
    const days = followedFoodDays([...(a.data ?? []), ...(b.data ?? [])] as FoodLogRow[], checks.data ?? []);
    return foodFlame(days, todayInParis());
  } catch {
    return null;
  }
});
