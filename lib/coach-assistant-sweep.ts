import { createAdminClient } from "@/lib/supabase-admin";
import { sendCoachAgentCheckin } from "@/lib/coach-agent-checkin";
import { runHeadCoachAudit } from "@/lib/head-coach-audit";
import { relanceQuietClients } from "@/lib/quiet-client-relance";
import { FOLLOW_UP_DAYS } from "@/lib/lead-followup";
import { leadMorningReminder, type MorningLead } from "@/lib/lead-next-action";
import { parisToday } from "@/lib/staff-stages";
import { notifyFounderNow } from "@/lib/admin-notify";

// Assistant coach réellement récurrent (Axe 10, VISION.md — demande
// directe 2026-08-19 : "je veux que agent IA pour les coach humain soit
// des assistant mais qui prenne quand même des décisions et ont des
// tâche auto récurente"). Appelé une fois par jour par
// app/api/cron/coach-assistant/route.ts pour TOUS les coachs humains
// (jamais les coachs IA, qui gèrent déjà leurs propres réponses via
// triggerAICoachReply) — chaque coach reçoit le même traitement que celui
// déjà disponible manuellement (bouton "Relance agent IA", bouton "Lancer
// l'audit qualité"), mais déclenché automatiquement et cloisonné à SES
// propres clients uniquement.
//
// Confirmé explicitement par l'utilisatrice : action directe, sans
// validation humaine avant envoi (même logique que le Setter sur les
// leads et les coachs IA), fréquence quotidienne.

const CHECKIN_STALE_BILAN_DAYS = 3;
// Ne relance jamais un client qui a déjà reçu un message de son coach
// (humain ou généré par cet assistant) il y a moins de ce nombre de
// jours — sans ce garde-fou, un client resté inactif serait relancé
// CHAQUE JOUR par le cron, perçu à raison comme du spam.
const CHECKIN_MIN_MESSAGE_GAP_DAYS = 3;

export interface CoachAssistantSweepResult {
  coachesProcessed: number;
  checkinsSent: number;
  auditTasksCreated: number;
  quietRelanced: number;
  leadsToFollowUp: number;
  errors: string[];
}

export async function runCoachAssistantSweep(): Promise<CoachAssistantSweepResult> {
  const admin = createAdminClient();
  const result: CoachAssistantSweepResult = {
    coachesProcessed: 0,
    checkinsSent: 0,
    auditTasksCreated: 0,
    quietRelanced: 0,
    leadsToFollowUp: 0,
    errors: [],
  };

  // 0. Leads (16/12/2026, suite intégrée : automatisations CRM) : un rappel
  // par matin au fondateur avec les actions planifiées arrivées à échéance
  // et les leads contactés/intéressés immobiles sans action planifiée.
  // Rien ne part au lead tout seul.
  try {
    const { data: openLeads } = await admin
      .from("leads")
      .select("status, created_at, status_updated_at, next_action, next_action_on")
      .in("status", ["nouveau", "contacte", "interesse"])
      .limit(1000);
    const reminder = leadMorningReminder((openLeads ?? []) as MorningLead[], parisToday(), new Date(), FOLLOW_UP_DAYS);
    result.leadsToFollowUp = reminder ? reminder.due.length + reminder.stale.length : 0;
    if (reminder) await notifyFounderNow({ title: reminder.title, body: reminder.body, url: reminder.url });
  } catch (e) {
    console.error("runCoachAssistantSweep leads follow-up error:", e);
    result.errors.push("leads-follow-up");
  }

  // Alertes automatiques périmées (2026-10-08, retour direct : « il y a 0
  // membre, il n'y a pas censé avoir de tâche sur Rayane ou Zacharia ») :
  // une alerte « bilan à l'arrêt » de plus de 14 jours ne dit plus rien
  // (le membre est revenu, est parti ou n'existe plus). Le prochain audit
  // en recrée une si le problème est toujours réel.
  await admin
    .from("ai_agent_tasks")
    .delete()
    .eq("agent_key", "head-coach")
    .eq("status", "a_faire")
    .lt("created_at", new Date(Date.now() - 14 * 86400000).toISOString());

  const { data: coaches } = await admin
    .from("profiles")
    .select("id")
    .eq("role", "coach")
    .eq("is_ai_coach", false);

  for (const coach of coaches ?? []) {
    const coachId = coach.id as string;
    result.coachesProcessed++;

    try {
      // 1. Audit qualité — décision autonome : ne crée une tâche que si un
      // vrai problème concret est trouvé, jamais un rapport creux. Cloisonné
      // aux clients de CE coach uniquement.
      const audit = await runHeadCoachAudit(coachId, { scopeToCoachId: coachId });
      result.auditTasksCreated += audit.created;

      // 2. Relance des clients "silencieux" de CE coach (Axe 3, VISION.md) —
      // aucune donnée qui cloche, juste une absence de contact humain
      // depuis 30j+. Signal orthogonal au check-in ci-dessous (étape 3).
      const quiet = await relanceQuietClients(coachId);
      result.quietRelanced += quiet.relanced;

      // 3. Relance des clients à risque de CE coach — décision autonome
      // aussi : ne relance que si le bilan est réellement à l'arrêt ET
      // qu'aucun message n'est déjà parti récemment.
      const { data: clients } = await admin
        .from("profiles")
        .select("id")
        .eq("role", "client")
        .eq("coach_id", coachId);

      for (const client of clients ?? []) {
        const clientId = client.id as string;

        const { data: lastLog } = await admin
          .from("daily_logs")
          .select("log_date")
          .eq("client_id", clientId)
          .order("log_date", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!lastLog?.log_date) continue;

        const daysSinceBilan = Math.floor(
          (Date.now() - new Date(lastLog.log_date as string).getTime()) / 86400000
        );
        if (daysSinceBilan < CHECKIN_STALE_BILAN_DAYS) continue;

        const { data: lastCoachMsg } = await admin
          .from("messages")
          .select("created_at")
          .eq("conversation_id", clientId)
          .eq("sender_id", coachId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (lastCoachMsg?.created_at) {
          const daysSinceMsg = Math.floor(
            (Date.now() - new Date(lastCoachMsg.created_at as string).getTime()) / 86400000
          );
          if (daysSinceMsg < CHECKIN_MIN_MESSAGE_GAP_DAYS) continue;
        }

        const checkin = await sendCoachAgentCheckin(clientId);
        if (checkin.sent) result.checkinsSent++;
      }
    } catch (e) {
      console.error("runCoachAssistantSweep coach error:", coachId, e);
      result.errors.push(coachId);
    }
  }

  return result;
}
