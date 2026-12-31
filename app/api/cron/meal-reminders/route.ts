import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { notifyUser } from "@/lib/notify";
import { DOW_MAP, MEAL_SLOT_TITLES, timeToMinutes } from "@/lib/meal-slots";
import { sanitizeWindow } from "@/lib/agenda-engine";
import { mealsToRemind, type ReminderBlock } from "@/lib/meal-reminders";
import { localParts } from "@/lib/schedule-time";
import { getTrackingProfiles } from "@/lib/tracking-profile-server";
import { homePaths } from "@/lib/home-paths";
import { isOn, type Modules } from "@/lib/app-setup";
import { runAdherenceReminders } from "@/lib/adherence-reminders";
import { cronBearer } from "@/lib/cron-auth";

// Rappel d'un repas prévu par le plan, à l'heure de la personne : celle de son
// agenda et de son fuseau. Quels repas, et quand : lib/meal-reminders.ts. La
// notification ouvre ce repas, prêt à valider en un tap. Passage toutes les
// 15 min : chaque repas tombe dans un seul passage.

const BODY = "Ton repas est déjà prêt dans ton plan, un tap pour le valider.";

interface PlanRow {
  client_id: string;
  structure: string;
  diet_plan_meals: { meal_slot: string; day_of_week: string | null }[];
}

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rappels d'adhérence (bilan du matin, bilan du soir, check-in), même pas
  // de 15 min et à l'heure de chaque personne : voir lib/adherence-reminders.ts.
  // Jamais bloquant pour les rappels de repas.
  const adherence = await runAdherenceReminders().catch(() => null);

  const admin = createAdminClient();
  const { data: plans } = await admin
    .from("diet_plans")
    .select("client_id, structure, diet_plan_meals(meal_slot, day_of_week)")
    .eq("is_active", true);
  const rows = (plans ?? []) as unknown as PlanRow[];
  if (rows.length === 0) return NextResponse.json({ ok: true, notified: 0, adherence });

  const ids = [...new Set(rows.map((p) => p.client_id))];
  const [{ data: blocks }, { data: settings }, { data: setups }, { data: profiles }, tracking] = await Promise.all([
    admin.from("schedule_blocks").select("owner_id, day_of_week, specific_date, skipped_dates, start_time, label, icon, link_ref, notify").in("owner_id", ids),
    admin.from("user_settings").select("user_id, timezone, agenda_day_start, agenda_day_end").in("user_id", ids),
    admin.from("user_app_setup").select("user_id, modules").in("user_id", ids),
    admin.from("profiles").select("id, role").in("id", ids),
    getTrackingProfiles(ids),
  ]);
  const blocksOf = new Map<string, ReminderBlock[]>();
  for (const b of (blocks ?? []) as unknown as (ReminderBlock & { owner_id: string })[]) {
    blocksOf.set(b.owner_id, [...(blocksOf.get(b.owner_id) ?? []), b]);
  }
  const tzOf = new Map((settings ?? []).map((s) => [s.user_id as string, s.timezone as string | null]));
  const windowOf = new Map((settings ?? []).map((s) => [s.user_id as string, s.agenda_day_start == null ? undefined : sanitizeWindow(s.agenda_day_start, s.agenda_day_end)]));
  const modulesOf = new Map((setups ?? []).map((s) => [s.user_id as string, (s.modules as Modules) ?? {}]));
  const coaches = new Set((profiles ?? []).filter((p) => p.role === "coach").map((p) => p.id as string));

  const now = new Date();
  const due: { clientId: string; date: string; slots: string[] }[] = [];
  for (const plan of rows) {
    const id = plan.client_id;
    if (!isOn({ answers: {}, modules: modulesOf.get(id) ?? {}, completed: true }, "nutrition")) continue;
    const { date, time, isoDow } = localParts(now, tzOf.get(id) ?? "Europe/Paris");
    const dow = DOW_MAP[isoDow % 7];
    const planned = plan.diet_plan_meals.filter((m) => plan.structure !== "weekly" || m.day_of_week === dow).map((m) => m.meal_slot);
    const slots = mealsToRemind({
      planned, blocks: blocksOf.get(id) ?? [], date, minutes: timeToMinutes(time), level: tracking.get(id)?.level ?? "standard", window: windowOf.get(id),
    });
    if (slots.length) due.push({ clientId: id, date, slots });
  }
  if (due.length === 0) return NextResponse.json({ ok: true, notified: 0, adherence });

  // Jamais un repas déjà coché ou noté aujourd'hui. Une journée remplie toute
  // seule par le plan ne prouve rien (lib/food-adherence.ts).
  const dueIds = due.map((d) => d.clientId);
  const dates = [...new Set(due.map((d) => d.date))];
  const [{ data: logs }, { data: checks }] = await Promise.all([
    admin.from("food_logs").select("client_id, meal_slot, logged_at").in("logged_at", dates).in("client_id", dueIds).is("diet_plan_meal_id", null),
    admin.from("meal_checks").select("client_id, meal_slot, log_date").in("log_date", dates).in("client_id", dueIds),
  ]);
  const done = new Set([
    ...(logs ?? []).map((l) => `${l.client_id}:${l.logged_at}:${l.meal_slot}`),
    ...(checks ?? []).map((c) => `${c.client_id}:${c.log_date}:${c.meal_slot}`),
  ]);

  let notified = 0;
  for (const { clientId, date, slots } of due) {
    for (const slot of slots) {
      if (done.has(`${clientId}:${date}:${slot}`)) continue;
      const title = MEAL_SLOT_TITLES[slot] ?? "C'est l'heure de manger";
      const url = `${homePaths(coaches.has(clientId)).nutrition}?repas=${slot}`;
      // Par notifyUser : couper « Mon coaching » dans les réglages coupe aussi ce rappel.
      await notifyUser(clientId, { type: "meal_reminder", title, body: BODY, url }).catch(() => {});
      notified++;
    }
  }

  return NextResponse.json({ ok: true, notified, targeted: due.length, adherence });
}
