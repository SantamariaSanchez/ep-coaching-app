import { todayInParis } from "@/lib/dates";
import { awayUntil } from "@/lib/away";
import { readFollowedFood } from "@/lib/followed-food-server";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { notifyUser } from "@/lib/notify";
import { getWeekStart } from "@/utils/checkins";
import { nowInParis, addMinutesToHhmm } from "@/lib/dates";
import { cronBearer } from "@/lib/cron-auth";

// Lutte active contre la stagnation : contrairement aux rappels existants
// (nutrition-reminder, missed-session-check, nag-tasks...) qui relancent le
// jour même sur un oubli ponctuel, celui-ci regarde l'accumulation sur
// plusieurs jours et, si ça ne bouge toujours pas, propose un appel avec le
// coach au lieu de continuer à notifier dans le vide — ET prévient le coach
// pour qu'il aille vers le client plutôt que d'attendre que ce dernier se
// manifeste. Tourne une fois par jour, mais chaque client n'est escaladé
// qu'une fois par semaine maximum (last_stagnation_escalation_at).
//
// Un appel se réserve déjà en libre-service dans les disponibilités du
// coach (bookAvailabilitySlot, app/dashboard/client/live/actions.ts) et
// crée directement le live_event : l'agenda du coach se met donc à jour
// tout seul dès que le client réserve, sans action de sa part — c'est
// exactement ce qu'on veut, pas besoin de réinventer un mécanisme séparé.

const LOGBOOK_STALE_DAYS = 7;
const NUTRITION_STALE_DAYS = 3;
const TASK_STALE_DAYS = 7;
const CHECKIN_GRACE_DAYS = 2; // laisse 2 jours après le jour de check-in avant de considérer que c'est raté
const ESCALATION_COOLDOWN_DAYS = 7;

// Cible 19h00 (Europe/Paris), volontairement avant le rappel nutrition du
// soir (nutrition-reminder, 20h Paris) pour ne pas noyer le client sous
// deux notifications coup sur coup. Ancien fonctionnement : cron pg_cron
// déclenché une seule fois par jour à un décalage UTC fixe ('0 17 * * *'),
// qui ne tombait sur 19h Paris qu'en heure d'été (UTC+2) — en heure
// d'hiver (UTC+1) ça sonnait à 18h Paris, pg_cron ne suivant aucun fuseau
// horaire et ne s'ajustant jamais seul au changement d'heure. Correctif
// structurel (voir migration 20260916_fix_dst_drift_notification_crons.sql) :
// le cron tourne désormais toutes les 15 min, toute la journée, et c'est
// cette route qui décide dynamiquement si on est dans le bon créneau, en
// heure de Paris réelle (Intl, gère automatiquement l'heure d'été/hiver).
const TARGET_HHMM = "19:00";
const WINDOW_MINUTES = 15;

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
}

function isoWeekday(date: Date): number {
  const d = date.getDay();
  return d === 0 ? 7 : d;
}

interface ClientRow {
  id: string;
  full_name: string | null;
  coach_id: string | null;
  checkin_day: number | null;
  last_stagnation_escalation_at: string | null;
  onboarding_completed_at: string;
  notification_preferences: unknown;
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

  const supabase = createAdminClient();
  const now = new Date();
  const cooldownCutoff = daysAgo(ESCALATION_COOLDOWN_DAYS);

  const { data: clients } = await supabase
    .from("profiles")
    .select("id, full_name, coach_id, checkin_day, last_stagnation_escalation_at, onboarding_completed_at, notification_preferences")
    .eq("role", "client")
    // Seulement les clientes accompagnées : une membre gratuite n'a pas de coach
    // à appeler, et sa séquence à elle s'arrête (weekly-reengagement).
    .eq("subscription_status", "active")
    .not("onboarding_completed_at", "is", null)
    .or(`last_stagnation_escalation_at.is.null,last_stagnation_escalation_at.lt.${cooldownCutoff}`);

  let escalated = 0;
  // « Je pars » : elle a prévenu, ni elle ni son coach ne sont alertés.
  const checked = ((clients as ClientRow[] | null) ?? []).filter((c) => !awayUntil(c.notification_preferences, todayInParis()));

  for (const client of checked) {
    const reasons: string[] = [];
    // "0 occurrence dans les N derniers jours" n'est un vrai signal de
    // stagnation que si le compte a lui-même au moins N jours depuis la fin
    // de l'onboarding — sinon un client onboardé il y a 2h a par définition
    // 0 session et 0 repas loggé dans les 3/7 derniers jours, pas parce
    // qu'il décroche mais parce qu'il vient d'arriver. Sans cette garde, ce
    // cron escaladait vers le coach ("⚠️ décroche") des clients en pleine
    // première journée (même classe de bug que weekly-reengagement, Axe DH,
    // corrigé le même jour).
    const daysSinceOnboarding =
      (now.getTime() - new Date(client.onboarding_completed_at).getTime()) / (24 * 60 * 60 * 1000);

    if (daysSinceOnboarding >= LOGBOOK_STALE_DAYS) {
      const { count: recentSessions } = await supabase
        .from("sessions")
        .select("id", { count: "exact", head: true })
        .eq("client_id", client.id)
        .eq("is_completed", true)
        .gte("session_date", daysAgo(LOGBOOK_STALE_DAYS).split("T")[0]);
      if ((recentSessions ?? 0) === 0) reasons.push("logbook");
    }

    if (daysSinceOnboarding >= NUTRITION_STALE_DAYS) {
      const { data: recentFood } = await readFollowedFood([client.id], daysAgo(NUTRITION_STALE_DAYS));
      if (recentFood.length === 0) reasons.push("nutrition");
    }

    const { count: staleTasks } = await supabase
      .from("client_tasks")
      .select("id", { count: "exact", head: true })
      .eq("client_id", client.id)
      .eq("status", "pending")
      .lt("created_at", daysAgo(TASK_STALE_DAYS));
    if ((staleTasks ?? 0) > 0) reasons.push("tasks");

    if (client.checkin_day) {
      const daysSinceCheckinDay = (isoWeekday(now) - client.checkin_day + 7) % 7;
      if (daysSinceCheckinDay >= CHECKIN_GRACE_DAYS) {
        const { count: thisWeekCheckin } = await supabase
          .from("check_ins")
          .select("id", { count: "exact", head: true })
          .eq("client_id", client.id)
          .eq("week_start", getWeekStart());
        if ((thisWeekCheckin ?? 0) === 0) reasons.push("checkin");
      }
    }

    if (reasons.length === 0) continue;

    const REASON_LABELS: Record<string, string> = {
      logbook: "le logbook d'entraînement",
      nutrition: "le suivi nutrition",
      tasks: "une tâche en attente depuis un moment",
      checkin: "le check-in de la semaine",
    };
    const reasonText = reasons.map((r) => REASON_LABELS[r]).join(", ");

    await notifyUser(client.id, {
      type: "stagnation_escalation",
      title: "On fait le point ?",
      body: "Ta semaine a peut-être été chargée. Réserve un appel, et on adapte ton plan à ce que t'arrives à faire.",
      url: "/dashboard/client/live/reserver",
    });

    if (client.coach_id) {
      await notifyUser(client.coach_id, {
        type: "stagnation_escalation_coach",
        title: `⚠️ ${client.full_name ?? "Un client"} décroche`,
        body: `Signal(aux) : ${reasonText}. Une relance directe a été envoyée, mais un contact de ta part vaut mieux qu'une notif de plus.`,
        url: `/dashboard/coach/clients/${client.id}`,
      });
    }

    await supabase
      .from("profiles")
      .update({ last_stagnation_escalation_at: now.toISOString() })
      .eq("id", client.id);

    escalated++;
  }

  return NextResponse.json({ ok: true, checked: checked.length, escalated });
}
