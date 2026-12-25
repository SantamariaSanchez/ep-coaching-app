import { NextResponse } from "next/server";
import { syncCalendly, syncCatchUp, syncPrequalifications } from "@/lib/staff-automation";
import { cronBearer } from "@/lib/cron-auth";

// Déclenché toutes les 15 minutes par pg_cron (migrations
// 20260925b_staff_automation.sql et 20261225_crons_seulement_si_utile.sql). Fait entrer dans l'espace équipe ce qui
// arrive d'ailleurs : préqualifications (écrites par ep-coaching-formulaires)
// vers le CRM d'un setter, RDV Calendly vers l'agenda d'un closer.
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const prequalifications = await syncPrequalifications().catch(() => 0);
  const catchUp = await syncCatchUp().catch(() => 0);
  const calendly = await syncCalendly().catch((e) => ({ ok: false, reason: String(e), created: 0, canceled: 0 }));
  return NextResponse.json({ ok: true, prequalifications, catchUp, calendly });
}
