import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { sendBrevoEmail } from "@/utils/brevo";
import { wrapBrandedEmail } from "@/lib/mailing-audience";
import { expiryStep, freeTierStatus, FREE_TIER_DAYS } from "@/lib/free-tier";
import { cronBearer } from "@/lib/cron-auth";
import { escapeHtml } from "@/lib/sanitize";
import { APP_URL } from "@/lib/app-url";
import { trialRecapLines } from "@/lib/trial-recap";
import { getTrialRecap } from "@/lib/trial-recap-server";

// Prévient un membre gratuit ACTIF avant que son accès se verrouille — voir
// lib/free-tier.ts. Distinct de app/api/cron/free-tier-inactivity, qui cible
// celui qui ne s'est jamais reconnecté : ici la personne utilise l'appli,
// elle a juste besoin de savoir que le compteur tourne avant d'être surprise
// par le verrou.
//
// Pose aussi locked_at une fois l'échéance dépassée : le verrou lui-même ne
// dépend pas de cette colonne (freeTierStatus() le recalcule en direct à
// chaque rendu), mais la garder à jour donne une date fiable pour le support
// et pour ne plus renvoyer d'avertissement une fois verrouillé.
const appUrl = APP_URL;

interface CandidateRow {
  id: string;
  full_name: string | null;
  email: string | null;
  free_tier_started_at: string | null;
  locked_at: string | null;
  free_tier_warned_at: string | null;
}

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = Date.now();

  const { data: candidates } = await admin
    .from("profiles")
    .select("id, full_name, email, free_tier_started_at, locked_at, free_tier_warned_at")
    .eq("role", "client")
    .neq("subscription_status", "active")
    .not("free_tier_started_at", "is", null);

  const rows = (candidates as CandidateRow[] | null) ?? [];
  let lockedNow = 0;
  let warnedFirst = 0;
  let warnedFinal = 0;

  for (const row of rows) {
    const status = freeTierStatus(row, "membre_gratuit", new Date(now));
    if (!status.applies) continue;

    if (status.expired) {
      if (!row.locked_at) {
        await admin.from("profiles").update({ locked_at: new Date(now).toISOString() }).eq("id", row.id);
        lockedNow++;
      }
      continue;
    }

    const step = expiryStep(status, row.free_tier_warned_at, new Date(now));
    if (!step || !row.email) continue;

    const recap = trialRecapLines(await getTrialRecap(row.id));
    const recapHtml = recap.length ? `<p style="margin:0 0 12px;font-weight:600;">${recap.map(escapeHtml).join("<br>")}</p>` : "";

    if (step === "dernier") {
      // 1 jour restant : dernière ligne droite avant le verrou.
      const subject = "Demain, ton accès gratuit se verrouille";
      const sent = await sendBrevoEmail({
        to: row.email,
        subject,
        htmlContent: wrapBrandedEmail(`
          <h2 style="color:#29141E;margin:0 0 12px;font-size:18px;">${subject}</h2>
          <p style="margin:0 0 12px;">Salut ${escapeHtml(row.full_name?.split(" ")[0] ?? "")},</p>
          ${recapHtml}
          <p style="margin:0 0 16px;">
            Tes ${FREE_TIER_DAYS} jours se terminent demain, et l'appli se met en pause. Tes séances et tes
            charges restent là. Avec un coach, tu repars exactement de là.
          </p>
          <a href="${appUrl}/dashboard/client/abonnement"
             style="background:#C43D6E;color:white;padding:12px 24px;border-radius:999px;text-decoration:none;display:inline-block;font-weight:600;">
            Voir l'accompagnement
          </a>
        `),
      });
      if (sent) {
        warnedFinal++;
        await admin.from("profiles").update({ free_tier_warned_at: new Date(now).toISOString() }).eq("id", row.id);
      }
    } else {
      // 7 jours restants : premier avertissement, encore le temps de réfléchir.
      const subject = `Il te reste ${status.daysLeft} jours d'accès gratuit`;
      const sent = await sendBrevoEmail({
        to: row.email,
        subject,
        htmlContent: wrapBrandedEmail(`
          <h2 style="color:#29141E;margin:0 0 12px;font-size:18px;">${subject}</h2>
          <p style="margin:0 0 12px;">Salut ${escapeHtml(row.full_name?.split(" ")[0] ?? "")},</p>
          ${recapHtml}
          <p style="margin:0 0 12px;">
            Dans ${status.daysLeft} jours, l'appli se met en pause. Tes séances et tes charges restent là, tu perds rien.
          </p>
          <p style="margin:0 0 16px;">
            Si tu veux continuer avec un coach, on s'appelle 30 minutes, sans frais. Tu racontes où t'en es,
            et on te dit franchement si on peut t'aider.
          </p>
          <a href="${appUrl}/dashboard/client/abonnement"
             style="background:#C43D6E;color:white;padding:12px 24px;border-radius:999px;text-decoration:none;display:inline-block;font-weight:600;">
            Voir l'accompagnement
          </a>
        `),
      });
      if (sent) {
        warnedFirst++;
        await admin.from("profiles").update({ free_tier_warned_at: new Date(now).toISOString() }).eq("id", row.id);
      }
    }
  }

  return NextResponse.json({ ok: true, candidates: rows.length, lockedNow, warnedFirst, warnedFinal });
}
