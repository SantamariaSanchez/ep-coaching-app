import { readFollowedFood } from "@/lib/followed-food-server";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { notifyUser } from "@/lib/notify";
import { weeklyRecapLine } from "@/lib/weekly-recap-format";
import { nowInParis, addMinutesToHhmm, todayInParis } from "@/lib/dates";
import { addDaysToDate, countDistinctSessions } from "@/lib/weekly-review-helpers";
import { cronBearer } from "@/lib/cron-auth";

// Le récap du dimanche, 18:00 à Paris : ce que la personne a fait dans la
// semaine, en une phrase (lib/weekly-recap-format.ts), qui ouvre « Ma semaine ».
// pg_cron passe toutes les heures le dimanche et c'est la route qui garde le bon
// créneau : l'heure d'été et d'hiver ne décalent plus rien. Pour tout le monde,
// membre gratuite comme cliente coachée. Toute la base est lue en quelques
// requêtes groupées, jamais personne par personne.
const TARGET_DOW = 7; // dimanche, convention isoDow de nowInParis (1=lundi...7=dimanche)
const TARGET_HHMM = "18:00";
const WINDOW_MINUTES = 60;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { isoDow, hhmm } = nowInParis();
  const windowEnd = addMinutesToHhmm(TARGET_HHMM, WINDOW_MINUTES);
  if (isoDow !== TARGET_DOW || hhmm < TARGET_HHMM || hhmm >= windowEnd) {
    return NextResponse.json({ ok: true, skipped: true, reason: "hors créneau", isoDow, hhmm });
  }

  const admin = createAdminClient();
  // Bornes en dates de Paris (audit 2026-09-29) : 7 jours AUJOURD'HUI
  // INCLUS, donc du lundi au dimanche puisque ce cron tourne le dimanche.
  // L'ancien calcul (new Date() - 7 jours, en UTC) débordait sur le
  // dimanche précédent et regroupait les repas par date UTC.
  const today = todayInParis();
  const weekAgoDateStr = addDaysToDate(today, -6);

  const [sessionsRes, workoutsRes, foodRes, profilesRes] = await Promise.all([
    admin.from("sessions").select("id, client_id, session_date").eq("is_completed", true).gte("session_date", weekAgoDateStr).lte("session_date", today),
    admin.from("workout_logs").select("client_id, session_id, logged_at").gte("logged_at", weekAgoDateStr).lte("logged_at", today),
    readFollowedFood(null, weekAgoDateStr, today),
    admin.from("profiles").select("id, role"),
  ]);
  // Un récap faux est pire que pas de récap : si une requête échoue, on
  // n'envoie rien plutôt qu'un "0 séance" à toute la base.
  const firstError = sessionsRes.error ?? workoutsRes.error ?? foodRes.error ?? profilesRes.error;
  if (firstError) {
    console.error("weekly-progress-recap query error:", firstError);
    return NextResponse.json({ error: "Lecture des données impossible" }, { status: 500 });
  }
  const roleOf = new Map(((profilesRes.data ?? []) as { id: string; role: string }[]).map((p) => [p.id, p.role]));

  // Séances : workout_logs contient UNE LIGNE PAR EXERCICE, les compter
  // une par une annonçait "32 séances" pour 2 ou 3 réelles. On regroupe par
  // client puis on compte les séances distinctes (countDistinctSessions,
  // même règle que la carte "Ta semaine" et la page Ma semaine).
  const completedByClient = new Map<string, { id: string; session_date: string | null }[]>();
  for (const s of (sessionsRes.data ?? []) as { id: string; client_id: string; session_date: string | null }[]) {
    const arr = completedByClient.get(s.client_id) ?? [];
    arr.push(s);
    completedByClient.set(s.client_id, arr);
  }
  const logsByClient = new Map<string, { session_id: string | null; logged_at: string | null }[]>();
  for (const w of (workoutsRes.data ?? []) as { client_id: string; session_id: string | null; logged_at: string | null }[]) {
    const arr = logsByClient.get(w.client_id) ?? [];
    arr.push(w);
    logsByClient.set(w.client_id, arr);
  }
  const sessionsThisWeek = new Map<string, number>();
  for (const clientId of new Set([...completedByClient.keys(), ...logsByClient.keys()])) {
    const n = countDistinctSessions(completedByClient.get(clientId) ?? [], logsByClient.get(clientId) ?? []);
    if (n > 0) sessionsThisWeek.set(clientId, n);
  }

  const foodDaysByClient = new Map<string, Set<string>>();
  for (const f of (foodRes.data ?? []) as { client_id: string; logged_at: string }[]) {
    const set = foodDaysByClient.get(f.client_id) ?? new Set<string>();
    set.add(f.logged_at.slice(0, 10));
    foodDaysByClient.set(f.client_id, set);
  }

  const clientIds = new Set([...sessionsThisWeek.keys(), ...foodDaysByClient.keys()]);
  let notified = 0;
  for (const clientId of clientIds) {
    const role = roleOf.get(clientId);
    if (!role) continue;
    const body = weeklyRecapLine({
      sessions: sessionsThisWeek.get(clientId) ?? 0,
      foodDays: foodDaysByClient.get(clientId)?.size ?? 0,
    });
    if (!body) continue;
    await notifyUser(clientId, {
      type: "weekly_progress_recap",
      title: "📊 Ta semaine en un coup d'œil",
      body,
      url: role === "coach" ? "/dashboard/coach/moi/semaine" : "/dashboard/client/semaine",
    });
    notified++;
  }

  return NextResponse.json({ ok: true, notified, checked: clientIds.size });
}
