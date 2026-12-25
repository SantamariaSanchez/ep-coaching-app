import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { notifyUser } from "@/lib/notify";
import { todayInParis, nowInParis, addMinutesToHhmm } from "@/lib/dates";
import { eatenRows } from "@/lib/food-adherence";
import { getTrackingProfiles } from "@/lib/tracking-profile-server";
import { homePaths } from "@/lib/home-paths";
import { cronBearer } from "@/lib/cron-auth";

// Le soir, une seule question à qui n'a presque rien noté : « qu'est-ce que
// t'as mangé aujourd'hui ? ». Une phrase suffit. La tâche passe toutes les
// 15 min et c'est ici qu'on lit l'heure de Paris (été comme hiver).
// 21:15 depuis le 25/12 : à 20:00, elle tombait en même temps que le rappel du
// dîner. L'ancien rappel du bilan de 21:30 est parti : lib/adherence-reminders.ts
// l'envoie déjà, à l'heure de chacune, et on recevait les 2 à 30 min d'écart.
const TARGET_HHMM = "21:15";
const WINDOW_MINUTES = 15;
const TITLE = "Qu'est-ce que t'as mangé aujourd'hui ?";
const BODY = "Une phrase suffit : « 2 œufs, du riz et du poulet ».";

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { hhmm } = nowInParis();
  if (hhmm < TARGET_HHMM || hhmm >= addMinutesToHhmm(TARGET_HHMM, WINDOW_MINUTES)) {
    return NextResponse.json({ ok: true, skipped: true, reason: "hors créneau", hhmm });
  }

  const supabase = createAdminClient();
  const today = todayInParis();
  const { data: targets } = await supabase.from("nutrition_profiles").select("client_id, calories_target").gt("calories_target", 0);
  if (!targets || targets.length === 0) return NextResponse.json({ ok: true, notified: 0 });

  const ids = targets.map((p) => p.client_id as string);
  const [{ data: logs }, { data: checks }, { data: profiles }, tracking] = await Promise.all([
    supabase.from("food_logs").select("client_id, calories, logged_at, meal_slot, diet_plan_meal_id").in("client_id", ids).eq("logged_at", today),
    supabase.from("meal_checks").select("client_id, log_date, meal_slot, status").in("client_id", ids).eq("log_date", today),
    supabase.from("profiles").select("id, role").in("id", ids),
    getTrackingProfiles(ids),
  ]);
  const coaches = new Set((profiles ?? []).filter((p) => p.role === "coach").map((p) => p.id as string));

  let notified = 0;
  for (const target of targets) {
    const id = target.client_id as string;
    // Un suivi léger a déjà son seul rappel du jour, le matin.
    if (tracking.get(id)?.level === "simple") continue;
    // Trouble alimentaire signalé : on ne lui demande jamais ce qu'elle a mangé.
    if (tracking.get(id)?.eatingSafety === "stop") continue;
    // Seulement ce qu'elle a vraiment mangé : une journée remplie toute seule
    // par le plan ne compte pas (lib/food-adherence.ts).
    const eaten = eatenRows((logs ?? []).filter((l) => l.client_id === id), (checks ?? []).filter((c) => c.client_id === id));
    const calories = eaten.reduce((sum, l) => sum + (Number(l.calories) || 0), 0);
    if (calories >= 0.3 * Number(target.calories_target)) continue;
    const url = `${homePaths(coaches.has(id)).nutrition}?noter=1`;
    await notifyUser(id, { type: "nutrition_reminder", title: TITLE, body: BODY, url }).catch(() => {});
    notified++;
  }

  return NextResponse.json({ ok: true, notified, checked: targets.length });
}

// La tâche planifiée Supabase appelle cette route en POST (net.http_post) :
// sans cet alias, elle recevait une 405 et le rappel ne partait jamais
// (constaté le 03/11/2026 dans net._http_response).
export const POST = GET;
