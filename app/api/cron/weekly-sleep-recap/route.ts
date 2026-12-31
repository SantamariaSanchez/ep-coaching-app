import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { notifyUser } from "@/lib/notify";
import { nowInParis, addMinutesToHhmm } from "@/lib/dates";
import { formatSleepHours } from "@/lib/weekly-review-helpers";
import { cronBearer } from "@/lib/cron-auth";

// Le sommeil de la semaine, le dimanche à 19:00 (heure de Paris), pour qui a une
// bague connectée. Une durée et une comparaison, jamais une note sur 100.
// pg_cron passe toutes les heures le dimanche et c'est la route qui garde le bon
// créneau : l'heure d'été et d'hiver ne décalent plus rien.
const TARGET_DOW = 7; // dimanche, convention isoDow de nowInParis (1=lundi...7=dimanche)
const TARGET_HHMM = "19:00";
const WINDOW_MINUTES = 60;

function avg(vals: (number | null)[]): number | null {
  const v = vals.filter((x): x is number => x != null);
  return v.length > 0 ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

interface LogRow {
  client_id: string;
  log_date: string;
  sleep_hours: number | null;
}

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
  const now = new Date();
  const weekAgo = new Date(now);
  weekAgo.setDate(now.getDate() - 7);
  const twoWeeksAgo = new Date(now);
  twoWeeksAgo.setDate(now.getDate() - 14);
  const weekAgoStr = weekAgo.toISOString().split("T")[0];

  const { data: logs } = await admin
    .from("biometric_logs")
    .select("client_id, log_date, sleep_hours")
    .gte("log_date", twoWeeksAgo.toISOString().split("T")[0]);

  const byClient = new Map<string, LogRow[]>();
  for (const l of (logs ?? []) as LogRow[]) {
    const arr = byClient.get(l.client_id) ?? [];
    arr.push(l);
    byClient.set(l.client_id, arr);
  }

  const clientIds = [...byClient.keys()];
  const { data: profiles } = clientIds.length
    ? await admin.from("profiles").select("id, role").in("id", clientIds)
    : { data: [] as { id: string; role: string }[] };
  const roleById = new Map((profiles ?? []).map((p) => [p.id, p.role]));

  let notified = 0;
  for (const [clientId, entries] of byClient) {
    const thisWeek = entries.filter((e) => e.log_date >= weekAgoStr);
    const lastWeek = entries.filter((e) => e.log_date < weekAgoStr);
    // Pas assez de nuits loguées cette semaine pour qu'une moyenne ait un
    // sens — mieux vaut se taire qu'envoyer un chiffre bruité sur 1 nuit.
    if (thisWeek.length < 2) continue;

    const avgSleep = avg(thisWeek.map((e) => e.sleep_hours));
    if (avgSleep == null) continue;
    const avgSleepPrev = avg(lastWeek.map((e) => e.sleep_hours));

    const better = avgSleepPrev != null && avgSleep - avgSleepPrev > 0.3 ? ", plus que la semaine d'avant" : "";
    const body = `${formatSleepHours(avgSleep)} de sommeil par nuit en moyenne${better}.`;

    const url = roleById.get(clientId) === "coach" ? "/dashboard/coach/moi/tracking" : "/dashboard/client/tracking";

    await notifyUser(clientId, {
      type: "weekly_sleep_recap",
      title: "🌙 Ton sommeil cette semaine",
      body,
      url,
    });
    notified++;
  }

  return NextResponse.json({ ok: true, notified, checked: byClient.size });
}
