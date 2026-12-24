import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { todayInParis } from "@/lib/dates";
import { hashStepsToken, isWellFormedStepsToken, sameHash, upsertStepTotal } from "@/lib/steps-sync";
import { fillEmptyLog, parseHealthDays } from "@/lib/health-ingest";
import { getEatingRelation } from "@/lib/eating-safety-server";
import { eatingSafetyLevel } from "@/lib/eating-safety";

// Appelé par l'appli Android (native/twa), en arrière-plan, avec la clé eps_
// créée sur le téléphone. Mêmes protections que /api/steps/ingest : la clé ne
// sait qu'écrire ses propres mesures, et rien n'est jamais renvoyé.

export const dynamic = "force-dynamic";

const no = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  if (!(await checkRateLimit(`health-ingest:ip:${clientIp(req)}`, 60, 600)).allowed) return no(429, "Trop de requêtes.");
  const raw = await req.text().catch(() => "");
  if (raw.length > 4096) return no(413, "Requête trop volumineuse.");
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!isWellFormedStepsToken(token)) return no(401, "Clé invalide.");

  const admin = createAdminClient();
  const hash = hashStepsToken(token);
  const { data, error } = await admin.from("step_sync_tokens").select("user_id, token_hash").eq("token_hash", hash).maybeSingle();
  if (error) return no(500, "Erreur serveur.");
  const owner = data as { user_id: string; token_hash: string } | null;
  if (!owner || !sameHash(owner.token_hash, hash)) return no(401, "Clé inconnue.");
  if (!(await checkRateLimit(`health-ingest:user:${owner.user_id}`, 60, 3600)).allowed) return no(429, "Trop de synchros.");

  let body: { days?: unknown } | null = null;
  try { body = JSON.parse(raw); } catch { /* refusé juste après */ }
  const days = parseHealthDays(body?.days, todayInParis());
  if (!days) return no(400, "Données invalides.");

  // Relation à l'alimentation signalée : la balance ne parle pas à sa place.
  const withWeight = await getEatingRelation(owner.user_id).then((r) => eatingSafetyLevel(r) === "clear", () => false);
  const dates = days.map((d) => d.date);
  const [logs, steps] = await Promise.all([
    admin.from("daily_logs").select("log_date, sleep_hours, bedtime_actual, wake_time_actual, resting_hr, hrv, weight_morning").eq("client_id", owner.user_id).in("log_date", dates),
    admin.from("step_logs").select("log_date, steps_actual, source").eq("client_id", owner.user_id).in("log_date", dates),
  ]);
  if (logs.error || steps.error) return no(500, "Erreur serveur.");

  let failed = false;
  for (const d of days) {
    const patch = fillEmptyLog((logs.data ?? []).find((l) => l.log_date === d.date) ?? null, d, withWeight);
    if (Object.keys(patch).length > 0) {
      const res = await admin.from("daily_logs").upsert({ client_id: owner.user_id, log_date: d.date, updated_at: new Date().toISOString(), ...patch }, { onConflict: "client_id,log_date" });
      failed ||= !!res.error;
    }
    // Des pas tapés à la main restent ; sinon le compteur ne fait que monter.
    const now = (steps.data ?? []).find((s) => s.log_date === d.date);
    const typed = now?.steps_actual != null && (now.source === "manuel" || now.source === "bilan");
    if (d.steps != null && !typed && d.steps > (now?.steps_actual ?? 0)) {
      failed ||= !!(await upsertStepTotal(admin, owner.user_id, d.date, d.steps, "android")).error;
    }
  }
  if (failed) return no(500, "Une partie n'a pas été enregistrée.");
  await admin.from("step_sync_tokens").update({ last_used_at: new Date().toISOString(), last_source: "android" }).eq("user_id", owner.user_id);
  return NextResponse.json({ ok: true });
}
