import { NextResponse } from "next/server";
import { isBlockOnDate } from "@/lib/agenda-day";
import { createAdminClient } from "@/lib/supabase-admin";
import { notifyUser } from "@/lib/notify";
import { nowInParis, addMinutesToHhmm } from "@/lib/dates";
import { cronBearer } from "@/lib/cron-auth";
import { onTrackThisWeek, trainingAdherence } from "@/lib/training-adherence";
import { homePaths } from "@/lib/home-paths";

// Relance en douceur si une séance était prévue dans l'agenda aujourd'hui
// (bloc icon="salle", voir lib/agenda-presets.ts) et qu'elle n'a jamais été
// loggée dans le logbook — avant, rien ne reliait "séance planifiée" et
// "séance réellement faite". Cible 21h00 (Europe/Paris), assez tard pour
// laisser le temps de s'entraîner, sans attendre le lendemain matin où le
// rappel n'aurait plus aucun sens.
// Ancien fonctionnement : cron pg_cron déclenché une seule fois par jour à
// un décalage UTC fixe ('0 20 * * *'), qui ne tombait sur 21h Paris qu'en
// heure d'hiver (UTC+1) — en heure d'été (UTC+2) ça sonnait à 22h Paris,
// pg_cron ne suivant aucun fuseau horaire et ne s'ajustant jamais seul au
// changement d'heure. Correctif structurel (voir migration
// 20260916_fix_dst_drift_notification_crons.sql) : le cron tourne
// désormais toutes les 15 min, toute la journée, et c'est cette route qui
// décide dynamiquement si on est dans le bon créneau, en heure de Paris
// réelle (Intl, gère automatiquement l'heure d'été/hiver).
const TARGET_HHMM = "21:00";
const WINDOW_MINUTES = 15;

interface ScheduleBlockRow {
  owner_id: string;
  label: string;
  end_time: string;
  day_of_week: number;
  specific_date: string | null;
  skipped_dates: string[] | null;
}

function parisDateStr(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(date);
}

function parisIsoWeekday(date: Date): number {
  const w = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", weekday: "short" }).format(date);
  const map: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return map[w] ?? 1;
}

function parisTimeStr(date: Date): string {
  return (
    new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Europe/Paris",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(date) + ":00"
  );
}

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { hhmm } = nowInParis();
  const windowEnd = addMinutesToHhmm(TARGET_HHMM, WINDOW_MINUTES);
  if (hhmm < TARGET_HHMM || hhmm >= windowEnd) {
    return NextResponse.json({ ok: true, skipped: true, reason: "hors créneau", hhmm });
  }

  const now = new Date();
  const today = parisDateStr(now);
  const todayDow = parisIsoWeekday(now);
  const nowTime = parisTimeStr(now);

  const supabase = createAdminClient();

  const { data: blocks } = await supabase
    .from("schedule_blocks")
    .select("owner_id, label, end_time, day_of_week, specific_date, skipped_dates")
    .eq("day_of_week", todayDow)
    .eq("icon", "salle")
    .lte("end_time", nowTime);

  // Une séance décalée ou retirée de ce jour n'est pas une séance manquée.
  const planned = ((blocks as ScheduleBlockRow[] | null) ?? []).filter((b) => isBlockOnDate(b, today, todayDow));
  // Un seul rappel par personne même si plusieurs blocs "salle" le même jour.
  const byOwner = new Map<string, ScheduleBlockRow>();
  for (const b of planned) if (!byOwner.has(b.owner_id)) byOwner.set(b.owner_id, b);

  let sent = 0;
  for (const [ownerId, block] of byOwner) {
    const { count } = await supabase
      .from("sessions")
      .select("id", { count: "exact", head: true })
      .eq("client_id", ownerId)
      .eq("session_date", today)
      .eq("is_completed", true);

    if ((count ?? 0) > 0) continue; // déjà loggée, rien à faire

    const { data: profile } = await supabase.from("profiles").select("role, start_date, onboarding_completed_at").eq("id", ownerId).maybeSingle();
    const p = profile as { role: string; start_date: string | null; onboarding_completed_at: string | null } | null;
    // Arrivée aujourd'hui : sa séance est proposée dès le premier jour, on ne la lui réclame pas le soir même.
    if (p?.onboarding_completed_at && parisDateStr(new Date(p.onboarding_completed_at)) === today) continue;
    const paths = homePaths(p?.role === "coach");

    // Le rappel s'adapte à ce qui a vraiment été fait sur 14 jours (26/11) :
    // séances prévues par semaine = jours avec un bloc « salle » dans l'agenda.
    const since14 = parisDateStr(new Date(now.getTime() - 13 * 86_400_000));
    const monday = parisDateStr(new Date(now.getTime() - (todayDow - 1) * 86_400_000));
    const [{ data: weekBlocks }, { count: done14 }, { count: doneWeek }] = await Promise.all([
      supabase.from("schedule_blocks").select("day_of_week").eq("owner_id", ownerId).eq("icon", "salle").is("specific_date", null),
      supabase.from("sessions").select("id", { count: "exact", head: true }).eq("client_id", ownerId).eq("is_completed", true).gte("session_date", since14),
      supabase.from("sessions").select("id", { count: "exact", head: true }).eq("client_id", ownerId).eq("is_completed", true).gte("session_date", monday),
    ]);
    const weekDows = ((weekBlocks ?? []) as { day_of_week: number }[]).map((b) => b.day_of_week);
    if (onTrackThisWeek(weekDows, doneWeek ?? 0, todayDow)) continue; // déjà faite un autre jour
    const plannedPerWeek = new Set(weekDows).size;
    const weeksSinceStart = p?.start_date ? Math.floor((now.getTime() - new Date(`${p.start_date}T12:00:00Z`).getTime()) / (7 * 86_400_000)) : null;
    const adherence = trainingAdherence({ plannedPerWeek, done14d: done14 ?? 0, weeksSinceStart, label: block.label });

    // Elle ne tient plus le rythme : une proposition par semaine, qui ouvre
    // « Mon programme » où la version plus courte se choisit. Le redire chaque
    // soir (9 fois en 14 jours) ne ramène personne à la salle.
    const lighter = adherence.level === "decroche";
    if (lighter) {
      const { count: recent } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", ownerId)
        .eq("type", "missed_session_reminder")
        .gte("created_at", new Date(now.getTime() - 6.5 * 86_400_000).toISOString());
      if ((recent ?? 0) > 0) continue;
    }

    await notifyUser(ownerId, {
      type: "missed_session_reminder",
      title: lighter ? "🏋️ On repart doucement" : "🏋️ Séance pas encore notée",
      body: adherence.reminder,
      url: lighter ? paths.program : paths.logbook,
    });
    sent++;
  }

  return NextResponse.json({ ok: true, checked: byOwner.size, sent });
}
