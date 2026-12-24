import { eatenRows } from "@/lib/food-adherence";
import { readFollowedFood } from "@/lib/followed-food-server";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase-admin";
import { classifyClient, type TrafficLight } from "@/lib/client-traffic-light";
import { reviewDate, reviewState } from "@/lib/engagement";
import { diffDaysIso } from "@/lib/roadmap-weeks";
import { todayInParis } from "@/lib/dates";

// ── Types ─────────────────────────────────────────────────────────────────────

export type AlertSeverity = "high" | "medium" | "low";

export interface ClientAlert {
  type: string;
  severity: AlertSeverity;
  label: string;
  suggestion: string;
  icon: string;
}

export interface ClientHighlight {
  type: string;
  label: string;
  detail?: string;
  icon: string;
}

export interface ClientAnalytics {
  id: string;
  full_name: string | null;
  status: string;
  competition_date: string | null;
  competition_category: string | null;
  alerts: ClientAlert[];
  highlights: ClientHighlight[];
  // Summary stats for the table
  weightVar21d: number | null;
  nutritionAdherence7d: number | null;
  sessionsThisWeek: number;
  lastActivity: string | null;
}

export interface CoachDashboardData {
  clients: ClientAnalytics[];
  totalAlerts: number;
  criticalAlerts: number;
  avgAdherence: number;
  prThisWeek: number;
  activeCount: number;
}

// ── Date helpers ──────────────────────────────────────────────────────────────

function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}
function isoDate(d: Date): string {
  return d.toISOString().split("T")[0];
}

// Ancienneté d'un client depuis son inscription — voir le paramètre
// `accountAgeDays` de getClientAlerts pour pourquoi c'est nécessaire.
// `free_tier_started_at` est renseigné sans condition à l'inscription
// (app/auth/client/actions.ts) et jamais réinitialisé au passage en payant
// (vérifié, aucune occurrence dans app/dashboard/coach/clients/actions.ts) :
// fiable aussi bien pour un membre gratuit que pour un client coaché.
function accountAgeDaysOf(c: { free_tier_started_at: string | null }): number {
  return c.free_tier_started_at
    ? Math.floor((Date.now() - new Date(c.free_tier_started_at).getTime()) / 86400000)
    : Infinity; // pas de date connue : ne jamais bloquer une alerte sur cette seule base
}

// 1 = lundi … 7 = dimanche (même convention que profiles.checkin_day et
// CheckinDaySettings.tsx) — Date.getDay() renvoie 0 = dimanche … 6 = samedi.
function isoWeekday(d: Date): number {
  const jsDay = d.getDay();
  return jsDay === 0 ? 7 : jsDay;
}

// Nombre de jours écoulés depuis la dernière occurrence (aujourd'hui inclus)
// du jour de semaine "checkinDay" par rapport à "from".
function daysSinceLastOccurrence(checkinDay: number, from: Date): number {
  const diff = isoWeekday(from) - checkinDay;
  return diff < 0 ? diff + 7 : diff;
}

const CHECKIN_GRACE_DAYS = 2;

// Date à partir de laquelle un check-in manquant devient une vraie alerte —
// un client dont le jour fixe est samedi n'est jamais "en retard" un jeudi
// juste parce que 7 jours calendaires se sont écoulés depuis son dernier
// check-in (cadence hebdomadaire normale). On laisse une marge de 2 jours
// après le jour prévu avant d'alerter, et si on est encore dans cette marge
// pour l'occurrence la plus récente, on regarde l'occurrence précédente.
function checkinCutoff(checkinDay: number | null | undefined, now: Date): Date {
  if (!checkinDay || checkinDay < 1 || checkinDay > 7) return daysAgo(7);
  const sinceLast = daysSinceLastOccurrence(checkinDay, now);
  const sinceGraceExpired = sinceLast >= CHECKIN_GRACE_DAYS ? sinceLast : sinceLast + 7;
  return daysAgo(sinceGraceExpired);
}

// ── Per-client alert analysis ─────────────────────────────────────────────────

export async function getClientAlerts(
  clientId: string,
  // Ancienneté du client lui-même (jours depuis free_tier_started_at) —
  // requis pour éviter qu'un client tout juste arrivé, qui n'a par
  // définition encore aucun check-in, ne déclenche l'alerte la plus sévère
  // ("Check-in manquant", severity high, affichée sur /dashboard/coach/
  // prioritaires, la vue d'ensemble coach ET les alertes urgentes du jour)
  // dès son premier jour. Même classe de bug que stagnation-escalation/
  // weekly-reengagement/quiet-client-relance (2026-09-16) : "jamais eu de
  // X" n'est un vrai signal que si le client a eu le temps d'en avoir un.
  // Chaque appelant doit explicitement l'assumer plutôt que la retrouver
  // par défaut ici — d'où un paramètre requis, pas optionnel.
  accountAgeDays: number,
  checkinDay?: number | null
): Promise<ClientAlert[]> {
  const supabase = createAdminClient();
  const alerts: ClientAlert[] = [];

  const now = new Date();
  const d7 = daysAgo(7);
  const d21 = daysAgo(21);
  const d3 = daysAgo(3);

  // ── 1. Check-in manquant (par rapport au jour fixe du client, + marge) ───
  const { data: lastCheckin } = await supabase
    .from("check_ins")
    .select("week_start")
    .eq("client_id", clientId)
    .order("week_start", { ascending: false })
    .limit(1)
    .maybeSingle();

  const lastCheckinDate = lastCheckin?.week_start
    ? new Date(lastCheckin.week_start + "T12:00:00")
    : null;
  const cutoff = checkinCutoff(checkinDay, now);
  const neverCheckedInButTooNew = !lastCheckinDate && accountAgeDays < 7;
  if (!neverCheckedInButTooNew && (!lastCheckinDate || lastCheckinDate < cutoff)) {
    alerts.push({
      type: "checkin_missing",
      severity: "high",
      label: "Check-in manquant",
      suggestion: "Envoie un message de rappel au client",
      icon: "AlertTriangle",
    });
  }

  // ── 2. Poids stagné sur 21 jours ──────────────────────────────────────────
  const { data: weightData } = await supabase
    .from("check_ins")
    .select("weight, week_start")
    .eq("client_id", clientId)
    .gte("week_start", isoDate(d21))
    .not("weight", "is", null)
    .order("week_start", { ascending: true });

  if (weightData && weightData.length >= 3) {
    const weights = (weightData as { weight: number }[]).map((d) => d.weight);
    const variation = Math.abs(weights[weights.length - 1] - weights[0]);
    if (variation < 0.3) {
      alerts.push({
        type: "weight_stagnation",
        severity: "medium",
        label: "Poids stagné depuis 3 semaines (variation < 300g)",
        suggestion: "Ajuste les calories ou vérifie l'adhésion nutrition",
        icon: "Minus",
      });
    }
  }

  // ── 3. Adhésion nutrition < 70% sur les 3 derniers jours ─────────────────
  const [{ data: rawLogs }, { data: recentChecks }] = await Promise.all([
    supabase.from("food_logs").select("logged_at, calories, meal_slot, diet_plan_meal_id").eq("client_id", clientId).gte("logged_at", isoDate(d3)),
    supabase.from("meal_checks").select("log_date, meal_slot, status").eq("client_id", clientId).gte("log_date", isoDate(d3)),
  ]);
  const recentLogs = eatenRows((rawLogs ?? []) as { logged_at: string; calories: number | null; meal_slot: string | null; diet_plan_meal_id: string | null }[], recentChecks ?? []);

  const loggedDays = new Set(
    (recentLogs ?? []).map((l: { logged_at: string }) =>
      l.logged_at.split("T")[0]
    )
  ).size;

  // Même garde que le check-in ci-dessus : un client tout juste arrivé a
  // par définition 0 jour loggé, ce n'est un signal qu'à partir du moment
  // où il a eu au moins les 2 jours que l'alerte elle-même mentionne.
  if (loggedDays < 2 && accountAgeDays >= 2) {
    alerts.push({
      type: "nutrition_adherence",
      severity: "high",
      label: "Nutrition non loggée depuis 2+ jours",
      suggestion: "Vérifie si le client a des difficultés avec son plan",
      icon: "Apple",
    });
  }

  // ── 4. Calories trop basses vs objectif (<80%) sur 3 derniers jours ──────
  const { data: nutritionProfile } = await supabase
    .from("nutrition_profiles")
    .select("calories_target")
    .eq("client_id", clientId)
    .maybeSingle();

  if (
    nutritionProfile?.calories_target &&
    recentLogs &&
    recentLogs.length > 0 &&
    loggedDays >= 2
  ) {
    const totalCals = (recentLogs as { calories: number | null }[]).reduce(
      (sum, l) => sum + (l.calories ?? 0),
      0
    );
    const avgCalories = totalCals / loggedDays;
    const ratio = avgCalories / nutritionProfile.calories_target;
    if (ratio < 0.8) {
      alerts.push({
        type: "calories_low",
        severity: "medium",
        label: `Calories moyennes trop basses (${Math.round(ratio * 100)}% de l'objectif)`,
        suggestion:
          "Vérifier si le déficit est trop agressif ou si le client sous-logue",
        icon: "Flame",
      });
    }
  }

  // ── 5. Séances manquées sur 7 jours ──────────────────────────────────────
  const { data: sessions } = await supabase
    .from("sessions")
    .select("is_completed")
    .eq("client_id", clientId)
    .gte("session_date", isoDate(d7));

  const { data: program } = await supabase
    .from("programs")
    .select("frequency")
    .eq("client_id", clientId)
    .eq("is_active", true)
    .maybeSingle();

  if (program?.frequency && sessions) {
    const completed = (sessions as { is_completed: boolean }[]).filter(
      (s) => s.is_completed
    ).length;
    const expected = program.frequency;
    if (completed < expected * 0.6) {
      alerts.push({
        type: "training_missed",
        severity: "medium",
        label: `Séances insuffisantes (${completed}/${expected} cette semaine)`,
        suggestion: "Identifier les obstacles à l'entraînement",
        icon: "Dumbbell",
      });
    }
  }

  // ── 6. Score technique < 3 en moyenne sur 7 jours ────────────────────────
  const { data: recentSessionIds } = await supabase
    .from("sessions")
    .select("id")
    .eq("client_id", clientId)
    .gte("session_date", isoDate(d7));

  if (recentSessionIds && recentSessionIds.length > 0) {
    const ids = (recentSessionIds as { id: string }[]).map((s) => s.id);
    const { data: sets } = await supabase
      .from("session_sets")
      .select("standardization_score")
      .in("session_id", ids)
      .not("standardization_score", "is", null);

    if (sets && sets.length >= 3) {
      const avgScore =
        (sets as { standardization_score: number }[]).reduce(
          (sum, s) => sum + s.standardization_score,
          0
        ) / sets.length;
      if (avgScore < 3) {
        alerts.push({
          type: "technique_low",
          severity: "medium",
          label: `Score technique moyen faible (${avgScore.toFixed(1)}/5)`,
          suggestion: "Revoir les cues d'exécution avec le client",
          icon: "AlertCircle",
        });
      }
    }
  }

  // ── 7. Récupération insuffisante sur 7 jours ─────────────────────────────
  const { data: recoveryData } = await supabase
    .from("check_ins")
    .select("hrv, sleep_hours")
    .eq("client_id", clientId)
    .gte("week_start", isoDate(d7))
    .not("sleep_hours", "is", null);

  if (recoveryData && recoveryData.length > 0) {
    const rows = recoveryData as { hrv: number | null; sleep_hours: number | null }[];
    const avgSleep =
      rows.reduce((s, d) => s + (d.sleep_hours ?? 0), 0) / rows.length;
    const hrvRows = rows.filter((r) => r.hrv != null);
    const avgHrv =
      hrvRows.length > 0
        ? hrvRows.reduce((s, d) => s + (d.hrv ?? 0), 0) / hrvRows.length
        : null;
    if (avgSleep < 6.5 || (avgHrv != null && avgHrv < 50)) {
      alerts.push({
        type: "recovery_poor",
        severity: "high",
        label: `Récupération insuffisante (sommeil: ${avgSleep.toFixed(1)}h${avgHrv != null ? `, HRV: ${Math.round(avgHrv)}ms` : ""})`,
        suggestion: "Réduire le volume ou ajouter un jour de repos",
        icon: "Moon",
      });
    }
  }

  // ── 8. Bilan coach non envoyé depuis 7+ jours ────────────────────────────
  const { data: lastBilan } = await supabase
    .from("check_ins")
    .select("bilan_sent_at")
    .eq("client_id", clientId)
    .not("bilan_sent_at", "is", null)
    .order("bilan_sent_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const lastBilanDate = lastBilan?.bilan_sent_at
    ? new Date(lastBilan.bilan_sent_at)
    : null;
  if (!lastBilanDate || lastBilanDate < d7) {
    alerts.push({
      type: "bilan_missing",
      severity: "low",
      label: "Aucun bilan coach envoyé cette semaine",
      suggestion: "Envoie un retour hebdomadaire au client",
      icon: "FileText",
    });
  }

  // ── 9. Relance anti-stagnation envoyée mais jamais suivie d'un appel ────
  // (voir app/api/cron/stagnation-escalation) — le cron notifie déjà le
  // client ET le coach, mais une notif seule reste ignorable. Ce signal
  // distinct rend visible, ici dans le panneau que le coach consulte
  // réellement, les clients qui n'ont pris aucune action derrière l'alerte
  // automatique : c'est ce signal-là qui doit pousser un contact direct,
  // pas une nouvelle notif de plus.
  const { data: stagnationProfile } = await supabase
    .from("profiles")
    .select("last_stagnation_escalation_at")
    .eq("id", clientId)
    .maybeSingle();

  const escalatedAt = stagnationProfile?.last_stagnation_escalation_at
    ? new Date(stagnationProfile.last_stagnation_escalation_at)
    : null;
  if (escalatedAt && escalatedAt > d21) {
    const { count: bookedSince } = await supabase
      .from("live_events")
      .select("id", { count: "exact", head: true })
      .eq("invited_client_id", clientId)
      .eq("type", "1to1")
      .neq("status", "cancelled")
      .gte("created_at", escalatedAt.toISOString());
    if (!bookedSince) {
      const daysSince = Math.floor((now.getTime() - escalatedAt.getTime()) / (24 * 60 * 60 * 1000));
      alerts.push({
        type: "stagnation_unaddressed",
        severity: "high",
        label: `Relance anti-stagnation envoyée il y a ${daysSince}j, toujours aucun appel réservé`,
        suggestion: "Contacte-le directement, une notification de plus ne suffira pas",
        icon: "PhoneOff",
      });
    }
  }

  // ── 10. Appel bilan d'engagement (1 mois avant la fin) ──────────────────
  // L'engagement type dure 6 mois (lib/engagement.ts). Un mois avant la fin,
  // le coach doit proposer l'appel bilan puis la suite : sans ce signal, la
  // fin d'un accompagnement passait inaperçue. Table absente (migration
  // 20261028 non passée) : aucune alerte, jamais d'erreur.
  try {
    const { data: engagement } = await supabase
      .from("client_engagements")
      .select("end_date, renewal_status")
      .eq("client_id", clientId)
      .maybeSingle();
    if (engagement) {
      const todayIso = todayInParis();
      const end = engagement.end_date as string;
      const state = reviewState(end, todayIso, (engagement.renewal_status as "en_reflexion" | "renouvele" | "arrete" | null) ?? null);
      if (state === "late") {
        alerts.push({
          type: "engagement_review",
          severity: "high",
          label: "Engagement terminé, suite à décider",
          suggestion: "Propose un appel bilan et la suite (renouvellement, nouvel objectif ou pause) : un message modèle est prêt sur la fiche",
          icon: "CalendarClock",
        });
      } else if (state === "due") {
        const left = Math.max(0, diffDaysIso(todayIso, end));
        alerts.push({
          type: "engagement_review",
          severity: "medium",
          label: `Appel bilan à proposer : fin d'engagement dans ${left} jour${left > 1 ? "s" : ""}`,
          suggestion: "Propose l'appel bilan (il reste environ un mois), un message modèle est prêt sur la fiche",
          icon: "CalendarClock",
        });
      } else if (state === "upcoming") {
        alerts.push({
          type: "engagement_review",
          severity: "low",
          label: `Appel bilan à prévoir le ${reviewDate(end).split("-").reverse().join("/")}`,
          suggestion: "Réserve un créneau d'appel bilan, un mois avant la fin d'engagement",
          icon: "CalendarClock",
        });
      }
    }
  } catch {
    // ignoré
  }

  return alerts;
}

// ── Per-client highlights ─────────────────────────────────────────────────────

export async function getClientHighlights(
  clientId: string
): Promise<ClientHighlight[]> {
  const supabase = createAdminClient();
  const highlights: ClientHighlight[] = [];

  const d7 = daysAgo(7);
  const d21 = daysAgo(21);

  // ── 1. PR récents ────────────────────────────────────────────────────────
  const { data: recentPRs } = await supabase
    .from("personal_records")
    .select("exercise_name, weight_kg, reps, achieved_at")
    .eq("client_id", clientId)
    .gte("achieved_at", isoDate(d7))
    .order("achieved_at", { ascending: false });

  if (recentPRs && recentPRs.length > 0) {
    const prs = recentPRs as {
      exercise_name: string;
      weight_kg: number;
      reps: number | null;
    }[];
    highlights.push({
      type: "new_pr",
      label: `${prs.length} PR cette semaine`,
      detail: prs.map((pr) => `${pr.exercise_name} : ${pr.weight_kg}kg`).join(", "),
      icon: "Trophy",
    });
  }

  // ── 2. Adhésion nutrition ≥ 6/7 jours ────────────────────────────────────
  const { data: goodLogs } = await readFollowedFood([clientId], isoDate(d7));

  const loggedDays = new Set(
    (goodLogs ?? []).map((l: { logged_at: string }) => l.logged_at.split("T")[0])
  ).size;
  if (loggedDays >= 6) {
    highlights.push({
      type: "nutrition_excellent",
      label: `Excellente adhésion nutrition (${loggedDays}/7 jours)`,
      icon: "CheckCircle",
    });
  }

  // ── 3. Progression de poids sur 21 jours ─────────────────────────────────
  const { data: weightData } = await supabase
    .from("check_ins")
    .select("weight, week_start")
    .eq("client_id", clientId)
    .gte("week_start", isoDate(d21))
    .not("weight", "is", null)
    .order("week_start", { ascending: true });

  if (weightData && weightData.length >= 3) {
    const ws = (weightData as { weight: number }[]).map((d) => d.weight);
    const variation = ws[ws.length - 1] - ws[0];
    if (Math.abs(variation) > 0.5) {
      highlights.push({
        type: "weight_progress",
        label: `Poids en mouvement sur 21j (${variation > 0 ? "+" : ""}${variation.toFixed(1)} kg)`,
        icon: "TrendingUp",
      });
    }
  }

  // ── 4. Fréquence entraînement parfaite ────────────────────────────────────
  const { data: sessions } = await supabase
    .from("sessions")
    .select("id")
    .eq("client_id", clientId)
    .gte("session_date", isoDate(d7))
    .eq("is_completed", true);

  const { data: program } = await supabase
    .from("programs")
    .select("frequency")
    .eq("client_id", clientId)
    .eq("is_active", true)
    .maybeSingle();

  if (program?.frequency && sessions && sessions.length >= program.frequency) {
    highlights.push({
      type: "training_perfect",
      label: `Fréquence d'entraînement respectée (${sessions.length}/${program.frequency} séances)`,
      icon: "Zap",
    });
  }

  // ── 5. Score technique excellent ─────────────────────────────────────────
  const { data: sessionIds } = await supabase
    .from("sessions")
    .select("id")
    .eq("client_id", clientId)
    .gte("session_date", isoDate(d7));

  if (sessionIds && sessionIds.length > 0) {
    const ids = (sessionIds as { id: string }[]).map((s) => s.id);
    const { data: sets } = await supabase
      .from("session_sets")
      .select("standardization_score")
      .in("session_id", ids)
      .not("standardization_score", "is", null);

    if (sets && sets.length >= 3) {
      const avg =
        (sets as { standardization_score: number }[]).reduce(
          (s, x) => s + x.standardization_score,
          0
        ) / sets.length;
      if (avg >= 4) {
        highlights.push({
          type: "technique_excellent",
          label: `Excellente technique (score ${avg.toFixed(1)}/5 en moyenne)`,
          icon: "Star",
        });
      }
    }
  }

  return highlights;
}

// ── Summary stats for the overview table ─────────────────────────────────────

async function getClientSummaryStats(clientId: string) {
  const supabase = createAdminClient();
  const d7 = daysAgo(7);
  const d21 = daysAgo(21);

  const [weightData, logData, sessionData, lastActivityData] =
    await Promise.all([
      supabase
        .from("check_ins")
        .select("weight, week_start")
        .eq("client_id", clientId)
        .gte("week_start", isoDate(d21))
        .not("weight", "is", null)
        .order("week_start", { ascending: true }),

      readFollowedFood([clientId], isoDate(d7)),

      supabase
        .from("sessions")
        .select("session_date")
        .eq("client_id", clientId)
        .gte("session_date", isoDate(d7))
        .eq("is_completed", true),

      supabase
        .from("check_ins")
        .select("week_start")
        .eq("client_id", clientId)
        .order("week_start", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  // Weight variation 21d
  const weights = (weightData.data ?? []) as { weight: number }[];
  const weightVar21d =
    weights.length >= 2
      ? parseFloat(
          (weights[weights.length - 1].weight - weights[0].weight).toFixed(1)
        )
      : null;

  // Nutrition adherence 7d (% of days with logs)
  const loggedDays = new Set(
    (logData.data ?? []).map((l: { logged_at: string }) =>
      l.logged_at.split("T")[0]
    )
  ).size;
  const nutritionAdherence7d = Math.round((loggedDays / 7) * 100);

  // Sessions this week
  const sessionsThisWeek = (sessionData.data ?? []).length;

  // Last activity
  const lastActivity =
    (lastActivityData.data as { week_start: string } | null)?.week_start ??
    null;

  return { weightVar21d, nutritionAdherence7d, sessionsThisWeek, lastActivity };
}

// ── Full dashboard data ───────────────────────────────────────────────────────

export async function getCoachDashboardData(): Promise<CoachDashboardData> {
  const supabase = createAdminClient();
  const d7 = daysAgo(7);

  const { data: clients } = await supabase
    .from("profiles")
    .select(
      "id, full_name, status, competition_date, competition_category, checkin_day, free_tier_started_at"
    )
    .eq("role", "client")
    .eq("status", "active")
    // Only paying coaching clients are tracked here — free community members
    // have no program/check-ins/nutrition plan set by a coach, so scanning
    // them for "missed check-in" / "nutrition not logged" alerts produces
    // false positives for people who were never meant to be monitored.
    .eq("subscription_status", "active");

  if (!clients || clients.length === 0) {
    return {
      clients: [],
      totalAlerts: 0,
      criticalAlerts: 0,
      avgAdherence: 0,
      prThisWeek: 0,
      activeCount: 0,
    };
  }

  // Process all clients in parallel (alerts + highlights + summary)
  const clientsWithData: ClientAnalytics[] = await Promise.all(
    (
      clients as {
        id: string;
        full_name: string | null;
        status: string;
        competition_date: string | null;
        competition_category: string | null;
        checkin_day: number | null;
        free_tier_started_at: string | null;
      }[]
    ).map(async (client) => {
      const [alerts, highlights, summary] = await Promise.all([
        getClientAlerts(client.id, accountAgeDaysOf(client), client.checkin_day),
        getClientHighlights(client.id),
        getClientSummaryStats(client.id),
      ]);
      return {
        ...client,
        alerts,
        highlights,
        ...summary,
      };
    })
  );

  // Sort by alert count descending
  clientsWithData.sort((a, b) => b.alerts.length - a.alerts.length);

  // Global stats
  const totalAlerts = clientsWithData.reduce(
    (sum, c) => sum + c.alerts.length,
    0
  );
  const criticalAlerts = clientsWithData.reduce(
    (sum, c) => sum + c.alerts.filter((a) => a.severity === "high").length,
    0
  );
  const avgAdherence =
    clientsWithData.length > 0
      ? Math.round(
          clientsWithData.reduce(
            (sum, c) => sum + (c.nutritionAdherence7d ?? 0),
            0
          ) / clientsWithData.length
        )
      : 0;

  // PRs this week across all clients
  const { count: prThisWeek } = await supabase
    .from("personal_records")
    .select("id", { count: "exact", head: true })
    .gte("achieved_at", isoDate(d7));

  return {
    clients: clientsWithData,
    totalAlerts,
    criticalAlerts,
    avgAdherence,
    prThisWeek: prThisWeek ?? 0,
    activeCount: clients.length,
  };
}

// ── Lightweight: top N urgent alerts (for homepage) ──────────────────────────

export interface TopAlert {
  clientId: string;
  clientName: string | null;
  alert: ClientAlert;
}

export async function getTopUrgentAlerts(coachId: string, limit = 3): Promise<TopAlert[]> {
  const supabase = createAdminClient();
  const { data: clients } = await supabase
    .from("profiles")
    .select("id, full_name, checkin_day, free_tier_started_at")
    .eq("role", "client")
    .eq("status", "active")
    .eq("subscription_status", "active")
    .eq("coach_id", coachId);

  if (!clients || clients.length === 0) return [];

  const allAlerts: TopAlert[] = [];
  await Promise.all(
    (
      clients as {
        id: string;
        full_name: string | null;
        checkin_day: number | null;
        free_tier_started_at: string | null;
      }[]
    ).map(async (c) => {
      const alerts = await getClientAlerts(c.id, accountAgeDaysOf(c), c.checkin_day);
      for (const alert of alerts) {
        allAlerts.push({ clientId: c.id, clientName: c.full_name, alert });
      }
    })
  );

  // Sort: high → medium → low, then take top N
  const order: AlertSeverity[] = ["high", "medium", "low"];
  allAlerts.sort(
    (a, b) =>
      order.indexOf(a.alert.severity) - order.indexOf(b.alert.severity)
  );

  return allAlerts.slice(0, limit);
}

// ── Vue consolidée "qui a besoin de moi" (Axe 3, VISION.md) ──────────────────
//
// UrgentAlertsSection (homepage) ne montre que le top 3, pour rester léger.
// Cette vue-ci est la liste complète, pour une vraie page dédiée : tous les
// clients avec au moins une alerte, triés par sévérité, PLUS les clients
// SANS aucune alerte mais sans contact live depuis 30+ jours ("silencieux
// par habitude", pas par signal explicite) — pour ne jamais laisser un
// client sans suivi juste parce qu'il ne déclenche aucun signal négatif.

export interface PrioritizedClient {
  clientId: string;
  clientName: string | null;
  alerts: ClientAlert[];
  /** Feu du suivi : orange (stagne) ou rouge (du mal à suivre), voir lib/client-traffic-light.ts. */
  light: TrafficLight;
}

/** Client sans signal et suivi : feu vert, l'occasion de célébrer sa victoire. */
export interface OnTrackClient {
  clientId: string;
  clientName: string | null;
}

export interface QuietClient {
  clientId: string;
  clientName: string | null;
  lastContactDays: number | null; // null = jamais eu de call avec ce coach
}

export async function getPrioritizedCoachView(
  coachId: string
): Promise<{ flagged: PrioritizedClient[]; quiet: QuietClient[]; onTrack: OnTrackClient[] }> {
  const supabase = createAdminClient();
  const { data: clients } = await supabase
    .from("profiles")
    .select("id, full_name, checkin_day, free_tier_started_at")
    .eq("role", "client")
    .eq("status", "active")
    .eq("subscription_status", "active")
    .eq("coach_id", coachId);

  if (!clients || clients.length === 0) return { flagged: [], quiet: [], onTrack: [] };

  const rows = clients as {
    id: string;
    full_name: string | null;
    checkin_day: number | null;
    free_tier_started_at: string | null;
  }[];

  const [perClientAlerts, liveEventsRes] = await Promise.all([
    Promise.all(
      rows.map(async (c) => ({
        client: c,
        alerts: await getClientAlerts(c.id, accountAgeDaysOf(c), c.checkin_day),
      }))
    ),
    supabase
      .from("live_events")
      .select("invited_client_id, starts_at, status")
      .eq("host_id", coachId)
      .not("invited_client_id", "is", null)
      .neq("status", "cancelled"),
  ]);

  const now = Date.now();
  // Par client : dernier appel PASSÉ (pour "depuis combien de jours") et si
  // un appel FUTUR est déjà programmé (dans ce cas, pas "silencieux" du
  // tout — un suivi est déjà en cours, même si rien ne s'est encore tenu).
  const lastPastCall = new Map<string, number>();
  const hasUpcoming = new Set<string>();
  for (const row of (liveEventsRes.data as { invited_client_id: string; starts_at: string; status: string }[] | null) ?? []) {
    const t = new Date(row.starts_at).getTime();
    if (t > now) {
      hasUpcoming.add(row.invited_client_id);
    } else {
      const prev = lastPastCall.get(row.invited_client_id);
      if (!prev || t > prev) lastPastCall.set(row.invited_client_id, t);
    }
  }

  const order: AlertSeverity[] = ["high", "medium", "low"];
  const flagged: PrioritizedClient[] = [];
  const quiet: QuietClient[] = [];
  const onTrack: OnTrackClient[] = [];
  const QUIET_THRESHOLD_DAYS = 30;

  for (const { client, alerts } of perClientAlerts) {
    if (alerts.length > 0) {
      flagged.push({
        clientId: client.id,
        clientName: client.full_name,
        alerts: [...alerts].sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity)),
        light: classifyClient(alerts),
      });
      continue;
    }
    if (hasUpcoming.has(client.id)) {
      // Déjà un suivi programmé, rien à signaler : feu vert.
      onTrack.push({ clientId: client.id, clientName: client.full_name });
      continue;
    }

    const last = lastPastCall.get(client.id);
    const lastContactDays = last != null ? Math.floor((now - last) / 86400000) : null;
    // "Jamais eu de call" (lastContactDays null) est vrai par construction
    // pour n'importe quel client tout juste arrivé chez ce coach — ce n'est
    // un signal de négligence que si le client est lui-même là depuis au
    // moins QUIET_THRESHOLD_DAYS. Sans cette garde, relanceQuietClients
    // (lib/quiet-client-relance.ts) enverrait "ça fait un moment !" et
    // alerterait le coach ("n'a pas eu de call depuis longtemps") pour un
    // client arrivé le jour même — même classe de bug que
    // stagnation-escalation et weekly-reengagement (2026-09-16).
    const neverContactedButTooNew = lastContactDays === null && accountAgeDaysOf(client) < QUIET_THRESHOLD_DAYS;
    if (!neverContactedButTooNew && (lastContactDays === null || lastContactDays >= QUIET_THRESHOLD_DAYS)) {
      quiet.push({ clientId: client.id, clientName: client.full_name, lastContactDays });
    } else {
      onTrack.push({ clientId: client.id, clientName: client.full_name });
    }
  }

  flagged.sort((a, b) => order.indexOf(a.alerts[0].severity) - order.indexOf(b.alerts[0].severity));
  quiet.sort((a, b) => (b.lastContactDays ?? Infinity) - (a.lastContactDays ?? Infinity));

  return { flagged, quiet, onTrack };
}

// Même liste d'alertes pour la tuile « Qui a besoin de moi » et la section
// « À traiter » de l'accueil : calculée une seule fois par rendu, pour que
// les deux disent toujours la même chose.
export const getCoachAlertsCached = cache((coachId: string) => getTopUrgentAlerts(coachId, 50));
