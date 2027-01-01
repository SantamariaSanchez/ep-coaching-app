import { getT } from "@/lib/i18n-server";
import { NON_GUIDE_LEAD_LABELS } from "@/lib/lead-followup";
import IconTabs from "@/components/ui/IconTabs";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getUser, getProfile } from "@/utils/auth";
import { getAllLeads, getLeadEvents } from "@/utils/leads";
import { getAllLeadMagnets } from "@/lib/lead-magnets";
import { getLeadOriginReport } from "@/lib/content-leads-tracking";
import { LEAD_ORIGIN_PLATFORMS } from "@/lib/lead-origin";
import LeadsExportButton from "@/components/coach/LeadsExportButton";
import LeadsPipeline from "@/components/coach/LeadsPipeline";
import PrequalInbox, { type AuditCall, type PrequalRow } from "@/components/coach/PrequalInbox";
import { prepLines } from "@/lib/audit-prep";
import { auditFollowUp, auditWhen, auditsWindowStart, prequalAnswerLines, prequalForEmail } from "@/lib/prequal-inbox";
import { LEAD_PERIODS, leadKpiNow, parseLeadPeriod, periodStartIso } from "@/lib/lead-kpi";
import { AUDIT_CLICK_PATH, groupTrackedClicks, withoutPublishingClicks, type TrackedClickRow } from "@/lib/source-links";
import { createAdminClient } from "@/lib/supabase-admin";
import { updateLeadStatus, updateLeadNote, saveLeadPipeline } from "./actions";
import { getLeadPipeline } from "@/lib/lead-pipeline-store";
import CrmRevenueReport from "@/components/coach/CrmRevenueReport";
import { crmBySource, paymentPlans, citedVideos, type CrmBooking } from "@/lib/crm-report";

// Réservé au propriétaire de la plateforme, même garde que
// app/dashboard/coach/admin — les leads captés sur /ressources sont une
// donnée plateforme, pas rattachée à un coach en particulier.
export default async function LeadsAdminPage({ searchParams }: { searchParams: Promise<{ p?: string | string[] }> }) {
  const t = await getT();
  const period = parseLeadPeriod((await searchParams).p);
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (!profile?.is_platform_owner) redirect("/dashboard/coach");
  const coachFirstName = (profile.full_name ?? "").split(" ")[0] || null;

  const PREQUAL_COLS = "id, form_type, first_name, last_name, phone, email, answers, status, created_at";
  const [leads, leadMagnets, prequalRes, bookingRes, eventsByLead, pipeline] = await Promise.all([
    getAllLeads(),
    getAllLeadMagnets(),
    createAdminClient()
      .from("prequalification_responses")
      .select(PREQUAL_COLS)
      .order("created_at", { ascending: false })
      .limit(100),
    // Audits à venir (18/11) : sans closer en poste, une réservation Calendly
    // n'arrivait nulle part dans l'appli (lib/staff-automation.ts, « skipped »).
    // Ici : le RDV, le lien de visio et la candidature de la personne (même
    // email) pour préparer l'appel.
    createAdminClient()
      .from("prospect_bookings")
      .select("event_uri, starts_at, name, email, join_url, prep_answers")
      .eq("status", "active")
      .gte("starts_at", auditsWindowStart())
      .order("starts_at", { ascending: true })
      .limit(10),
    getLeadEvents(),
    getLeadPipeline(user.id),
  ]);
  const prequals = (prequalRes.data ?? []) as PrequalRow[];
  const bookings = (bookingRes.data ?? []) as { event_uri: string; starts_at: string; name: string | null; email: string | null; join_url: string | null; prep_answers?: Record<string, unknown> | null }[];
  // Candidature plus ancienne que les 100 dernières : cherchée par email.
  const missingEmails = bookings
    .map((b) => b.email?.trim().toLowerCase())
    .filter((e): e is string => !!e && !prequalForEmail(e, prequals));
  const olderPrequals = missingEmails.length
    ? (((await createAdminClient().from("prequalification_responses").select(PREQUAL_COLS).or(missingEmails.map((e) => `email.ilike.${e.replace(/[%_,()]/g, "")}`).join(","))).data ?? []) as PrequalRow[])
    : [];
  const audits = bookings.map((b) => ({ ...b, prequal: prequalForEmail(b.email, [...prequals, ...olderPrequals]) }));

  // Clics du lien de bio vers l'audit (/s/<réseau>/audit), sur la période choisie.
  const periodStart = periodStartIso(period);
  let clickQuery = createAdminClient().from("page_visits").select("utm_source").eq("path", AUDIT_CLICK_PATH).limit(50_000);
  if (periodStart !== null) clickQuery = clickQuery.gte("created_at", periodStart);
  const auditClicks = ((await clickQuery).data ?? []) as { utm_source: string | null }[];
  // Clics des liens suivis, page par page : zéro clic = le post ne donne pas
  // envie ; des clics sans lead = la page perd les gens.
  let linkQuery = createAdminClient().from("page_visits").select("path, utm_source, created_at").like("path", "/s/%").neq("path", AUDIT_CLICK_PATH).limit(50_000);
  if (periodStart !== null) linkQuery = linkQuery.gte("created_at", periodStart);
  let postedQuery = createAdminClient().from("content_published_log").select("published_at").eq("coach_id", user.id).eq("platform", "linkedin").limit(10_000);
  if (periodStart !== null) postedQuery = postedQuery.gte("published_at", periodStart);
  const [links, posted] = await Promise.all([linkQuery, postedQuery]);
  const trackedClicks = groupTrackedClicks(withoutPublishingClicks(
    (links.data ?? []) as (TrackedClickRow & { created_at: string })[],
    ((posted.data ?? []) as { published_at: string }[]).map((p) => p.published_at),
  ));
  const kpi = leadKpiNow(leads, period);
  // CRM « Ce qui rapporte » : toutes les réservations d'audit (passées comprises).
  const allBookings = (((await createAdminClient().from("prospect_bookings").select("email, status, prep_answers").limit(5000)).data ?? []) as CrmBooking[]);
  const crmSource = crmBySource(leads, allBookings, LEAD_ORIGIN_PLATFORMS as Record<string, string>);
  const plans = paymentPlans(leads);
  const videos = citedVideos(allBookings, leads);
  const magnetsBySlug = new Map(leadMagnets.map((m) => [m.slug, m]));
  // Origine en un écran (LANCEMENT.md semaine 2) : plateformes, contenus
  // crédités par leur lien suivi, et pistes pour le reste.
  const origin = await getLeadOriginReport(leads);

  const auditCalls: AuditCall[] = audits.map((a) => ({
    id: a.event_uri,
    name: a.name || a.email || t("Prospect"),
    when: auditWhen(a.starts_at),
    joinUrl: a.join_url,
    email: a.email,
    phone: a.prequal?.phone ?? null,
    // Proposer d'avancer l'audit, ou le reprogrammer sans reproche.
    message: auditFollowUp(a.prequal?.first_name ?? a.name?.split(" ")[0], a.starts_at, new Date().getTime(), coachFirstName).message,
    lines: [...prepLines(a.prep_answers), ...(a.prequal ? prequalAnswerLines(a.prequal.answers) : [])],
  }));

  return (
    <div className="ep-page-medium ep-stack px-4 py-4">
      <h1 className="sr-only">{t("Leads")}</h1>
      <div className="ep-big">
        <strong>{kpi.total}</strong>
        <span>{t(kpi.total > 1 ? "nouveaux leads" : "nouveau lead")}{kpi.previous !== null && kpi.previous !== kpi.total && (kpi.total > kpi.previous ? " ↑" : " ↓")}</span>
      </div>
      <nav aria-label={t("Période")} className="ep-chips" style={{ justifyContent: "center" }}>
        {LEAD_PERIODS.map((p) => <Link key={p.id} href={p.id === "30" ? "?" : `?p=${p.id}`} scroll={false} aria-current={p.id === period ? "page" : undefined} className="ep-chip">{t(p.label)}</Link>)}
      </nav>
      <IconTabs tabs={[
        {
          icon: "personnes",
          label: t("Personnes"),
          content: (
            <>
              <PrequalInbox rows={prequals} audits={auditCalls} coachName={coachFirstName} />
              <span id="leads-liste" className="block scroll-mt-24" aria-hidden />
              <LeadsPipeline
                leads={leads}
                eventsByLead={eventsByLead}
                originLabelById={origin.labelById}
                magnetTitleBySlug={{ ...NON_GUIDE_LEAD_LABELS, ...Object.fromEntries(leadMagnets.map((m) => [m.slug, m.title])) }}
                updateLeadStatus={updateLeadStatus}
                updateLeadNote={updateLeadNote}
                pipeline={pipeline}
                savePipeline={saveLeadPipeline}
                coachName={coachFirstName}
              />
            </>
          ),
        },
        {
          icon: "sources",
          label: t("Sources"),
          content: (
            <>
              <CrmRevenueReport bySource={crmSource} plans={plans} videos={videos} t={t} />
              {origin.byContent.length > 0 && (
                <section className="ep-sec">
                  <div className="ep-sec-head"><h2>{t("Contenus")}</h2></div>
                  <div className="ep-group">
                    {origin.byContent.slice(0, 10).map((c) => <div key={c.scriptId} className="ep-group-row"><span className="ep-group-text"><strong>{c.title}</strong></span><span className="ep-group-side">{c.total}</span></div>)}
                  </div>
                </section>
              )}
              {(trackedClicks.length > 0 || auditClicks.length > 0) && (
                <section className="ep-sec">
                  <div className="ep-sec-head"><h2>{t("Clics")}</h2></div>
                  <div className="ep-group">
                    {auditClicks.length > 0 && <div className="ep-group-row"><span className="ep-group-text"><strong>{t("Audit")}</strong></span><span className="ep-group-side">{auditClicks.length}</span></div>}
                    {trackedClicks.slice(0, 12).map((c) => <div key={`${c.source}-${c.path}`} className="ep-group-row"><span className="ep-group-text"><strong>{magnetsBySlug.get(c.path.replace(/^ressources\//, ""))?.title ?? c.path}</strong><small>{c.source}</small></span><span className="ep-group-side">{c.clicks}</span></div>)}
                  </div>
                </section>
              )}
              {leads.length > 0 && <div className="ep-sec flex justify-end"><LeadsExportButton leads={leads} originLabelById={origin.labelById} /></div>}
            </>
          ),
        },
      ]} />
    </div>
  );
}
