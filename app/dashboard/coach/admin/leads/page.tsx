import { getT } from "@/lib/i18n-server";
import { leadsToFollowUp, NON_GUIDE_LEAD_LABELS } from "@/lib/lead-followup";
import BackButton from "@/components/ui/BackButton";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getUser, getProfile } from "@/utils/auth";
import { getAllLeads, getLeadEvents } from "@/utils/leads";
import { getAllLeadMagnets } from "@/lib/lead-magnets";
import { getLeadOriginReport } from "@/lib/content-leads-tracking";
import { LEAD_ORIGIN_PLATFORMS } from "@/lib/lead-origin";
import LeadsExportButton from "@/components/coach/LeadsExportButton";
import LeadsPipeline from "@/components/coach/LeadsPipeline";
import PrequalInbox, { type PrequalRow } from "@/components/coach/PrequalInbox";
import { prepLines } from "@/lib/audit-prep";
import { auditFollowUp, auditWhen, auditsWindowStart, prequalAnswerLines, prequalForEmail, whatsappNumber } from "@/lib/prequal-inbox";
import { isNextActionDue, needsNextAction } from "@/lib/lead-next-action";
import { todayInParis } from "@/lib/dates";
import { LEAD_PERIODS, leadKpiNow, parseLeadPeriod, periodStartIso } from "@/lib/lead-kpi";
import { AUDIT_CLICK_PATH, groupTrackedClicks, type TrackedClickRow } from "@/lib/source-links";
import { createAdminClient } from "@/lib/supabase-admin";
import { updateLeadStatus, updateLeadNote, saveLeadPipeline } from "./actions";
import { getLeadPipeline } from "@/lib/lead-pipeline-store";
import { Link2 } from "lucide-react";
import CrmRevenueReport from "@/components/coach/CrmRevenueReport";
import { crmByEntry, crmBySource, paymentPlans, citedVideos, type CrmBooking } from "@/lib/crm-report";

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
  const auditClicksBySource = new Map<string, number>();
  for (const c of auditClicks) auditClicksBySource.set(c.utm_source ?? "autre", (auditClicksBySource.get(c.utm_source ?? "autre") ?? 0) + 1);
  // Clics des liens suivis, page par page : zéro clic = le post ne donne pas
  // envie ; des clics sans lead = la page perd les gens.
  let linkQuery = createAdminClient().from("page_visits").select("path, utm_source").like("path", "/s/%").neq("path", AUDIT_CLICK_PATH).limit(50_000);
  if (periodStart !== null) linkQuery = linkQuery.gte("created_at", periodStart);
  const trackedClicks = groupTrackedClicks(((await linkQuery).data ?? []) as TrackedClickRow[]);
  const kpi = leadKpiNow(leads, period);
  // CRM « Ce qui rapporte » : toutes les réservations d'audit (passées comprises).
  const allBookings = (((await createAdminClient().from("prospect_bookings").select("email, status, prep_answers").limit(5000)).data ?? []) as CrmBooking[]);
  const crmSource = crmBySource(leads, allBookings, LEAD_ORIGIN_PLATFORMS as Record<string, string>);
  const crmEntry = crmByEntry(leads, allBookings);
  const plans = paymentPlans(leads);
  const videos = citedVideos(allBookings, leads);
  const magnetsBySlug = new Map(leadMagnets.map((m) => [m.slug, m]));
  // Origine en un écran (LANCEMENT.md semaine 2) : plateformes, contenus
  // crédités par leur lien suivi, et pistes pour le reste.
  const origin = await getLeadOriginReport(leads);
  const maxPlatform = Math.max(1, ...origin.byPlatform.map((p) => p.total));

  // Vitesse de réponse (chantier « réponse instantanée », 09/12, tiré des
  // transcripts business : un lead contacté dans l'heure convertit bien
  // mieux qu'un lead rappelé le lendemain). Leads encore « nouveau » et
  // âge du plus ancien, pour ne jamais en laisser un refroidir.
  const waitingLeads = leads.filter((l) => (l.status ?? "nouveau") === "nouveau");
  const oldestWaitingHours = waitingLeads.length
    ? hoursSinceOldest(waitingLeads.map((l) => l.created_at))
    : 0;
  const toFollowUp = leadsToFollowUp(leads, new Date());
  const todayParis = todayInParis();
  const actionsDue = leads.filter((l) => isNextActionDue(l, todayParis)).length;
  const toPlan = leads.filter((l) => needsNextAction(l)).length;

  return (
    <div className="px-6 py-8 max-w-4xl mx-auto pb-24 md:pb-8 page-transition">
      <BackButton fallbackHref="/dashboard/coach/plus" label={t("Retour")} className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors mb-6" />

      <div className="mb-6 flex items-start justify-between gap-3 flex-wrap">
        <h1 className="sr-only">{t("Leads")}</h1>
        <LeadsExportButton leads={leads} originLabelById={origin.labelById} />
      </div>

      {/* KPI fondateur unique (Notion « Pilotage central ») : nouveaux leads entrants, période au choix. */}
      <section className="ep-card mb-4" style={{ padding: "16px 18px" }} aria-labelledby="kpi-leads">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 id="kpi-leads" className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{t("Nouveaux leads")}</h2>
          <nav aria-label={t("Période")} className="flex gap-1">
            {LEAD_PERIODS.map((p) => (
              <Link
                key={p.id}
                href={p.id === "30" ? "?" : `?p=${p.id}`}
                aria-current={p.id === period ? "page" : undefined}
                className="ep-press rounded-full px-3 py-1 text-[11px] font-semibold"
                style={p.id === period ? { background: "var(--ep-accent)", color: "var(--ep-on-accent)" } : { background: "rgba(var(--ep-ink-rgb),0.06)", color: "rgba(var(--ep-ink-rgb),0.6)" }}
              >
                {t(p.label)}
              </Link>
            ))}
          </nav>
        </div>
        <p className="mt-2 flex items-baseline gap-2">
          <span style={{ fontSize: 44, lineHeight: 1, fontWeight: 600, color: "var(--ep-ink)", fontVariantNumeric: "tabular-nums" }}>{kpi.total}</span>
          {kpi.previous !== null && (
            <span className="text-[12px] text-(--ep-muted)">{t("période d'avant")} : {kpi.previous}</span>
          )}
        </p>
        {kpi.byEntry.length > 0 && (
          <p className="mt-2 text-[12px] text-(--ep-ink)/60">
            {kpi.byEntry.map((e) => `${t(e.label)} ${e.n}`).join(" · ")}
          </p>
        )}
        <p className="mt-1 text-[11px] text-(--ep-muted)">
          {t("Une adresse e-mail = un lead, quel que soit le point d'entrée.")}
          {" "}{t("Clics du lien de bio vers l'audit")} : {auditClicks.length}
          {auditClicks.length > 0 && ` (${[...auditClicksBySource.entries()].map(([src, n]) => `${src} ${n}`).join(", ")})`}
        </p>
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-8">
        <div className="ep-card col-span-2 sm:col-span-1" style={{ padding: "10px 14px" }}>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: actionsDue > 0 ? "var(--ep-orange)" : "var(--ep-ok)" }}>
            {t("Actions du jour")}
          </span>
          <p style={{ fontSize: 17, fontWeight: 600, color: "var(--ep-ink)" }}>
            {actionsDue}
            {toPlan > 0 && (
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--ep-muted)" }}>
                {" "}· {toPlan} {t("sans prochaine action")}
              </span>
            )}
          </p>
        </div>
        <div className="ep-card" style={{ padding: "10px 14px" }}>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: waitingLeads.length > 0 && oldestWaitingHours >= 1 ? "var(--ep-orange)" : "var(--ep-ok)" }}>
            {t("À contacter")}
          </span>
          <p style={{ fontSize: 17, fontWeight: 600, color: "var(--ep-ink)" }}>
            {waitingLeads.length}
            {waitingLeads.length > 0 && (
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--ep-muted)" }}>
                {" "}{oldestWaitingHours < 1 ? t("depuis moins d'1 h") : `${t("le plus ancien")} ${oldestWaitingHours < 48 ? `${oldestWaitingHours} h` : `${Math.floor(oldestWaitingHours / 24)} j`}`}
              </span>
            )}
          </p>
        </div>
        <div className="ep-card" style={{ padding: "10px 14px" }}>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: toFollowUp.length > 0 ? "var(--ep-orange)" : "var(--ep-ok)" }}>
            {t("À relancer")}
          </span>
          <p style={{ fontSize: 17, fontWeight: 600, color: "var(--ep-ink)" }}>
            {toFollowUp.length}
            {toFollowUp.length > 0 && (
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--ep-muted)" }}>
                {" "}{toFollowUp.slice(0, 2).map((l) => l.email).join(", ")}
              </span>
            )}
          </p>
        </div>
      </div>

      <CrmRevenueReport bySource={crmSource} byEntry={crmEntry} plans={plans} videos={videos} t={t} />

      {audits.length > 0 && (
        <section className="ep-card mb-6" style={{ padding: "14px 16px", border: "1px solid rgba(var(--ep-accent-rgb),0.35)" }} aria-labelledby="audits-titre">
          <h2 id="audits-titre" className="text-sm font-semibold uppercase tracking-wide mb-2">{t("Tes audits à venir")}</h2>
          <ul className="flex flex-col gap-3">
            {audits.map((a) => {
              const lines = a.prequal ? prequalAnswerLines(a.prequal.answers) : [];
              return (
                <li key={a.event_uri} className="rounded-xl p-3" style={{ background: "rgba(var(--ep-shade-rgb),0.3)" }}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="flex-1 min-w-0 text-[13.5px] font-semibold text-(--ep-ink)">{a.name || a.email || t("Prospect")}</p>
                    <span className="text-[12px] font-semibold text-(--ep-accent)">{auditWhen(a.starts_at)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {a.join_url && (
                      <a href={a.join_url} target="_blank" rel="noopener noreferrer" className="h-9 px-3 rounded-full inline-flex items-center text-[12px] font-semibold" style={{ background: "var(--ep-accent)", color: "var(--ep-on-accent)" }}>
                        {t("Rejoindre la visio")}
                      </a>
                    )}
                    {(() => {
                      // Proposer d'avancer l'audit, ou le reprogrammer sans reproche si elle n'est pas venue.
                      const f = auditFollowUp(a.prequal?.first_name ?? a.name?.split(" ")[0], a.starts_at, Date.now(), coachFirstName);
                      const wa = whatsappNumber(a.prequal?.phone);
                      const href = wa
                        ? `https://wa.me/${wa}?text=${encodeURIComponent(f.message)}`
                        : a.email ? `mailto:${a.email}?subject=${encodeURIComponent("Ton audit EP Coaching")}&body=${encodeURIComponent(f.message)}` : null;
                      return href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer" className="h-9 px-3 rounded-full inline-flex items-center text-[12px] font-semibold border" style={{ borderColor: "rgba(var(--ep-accent-rgb),0.4)", color: "var(--ep-accent)" }}>
                          {t(f.label)}
                        </a>
                      ) : null;
                    })()}
                    {a.email && <a href={`mailto:${a.email}`} className="h-9 px-3 rounded-full inline-flex items-center text-[12px] font-semibold border" style={{ borderColor: "rgba(var(--ep-ink-rgb),0.14)", color: "var(--ep-ink)" }}>{a.email}</a>}
                  </div>
                  {prepLines(a.prep_answers).length > 0 && (
                    <dl className="mt-2 grid gap-1 rounded-lg p-2" style={{ background: "rgba(var(--ep-accent-rgb),0.08)" }}>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-(--ep-accent)">{t("Préparé par elle")}</p>
                      {prepLines(a.prep_answers).map((l) => (
                        <div key={l.label} className="text-[12px]">
                          <dt className="inline font-semibold text-(--ep-ink)/60">{t(l.label)} : </dt>
                          <dd className="inline text-(--ep-ink)">{l.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {lines.length > 0 ? (
                    <dl className="mt-2 grid gap-1">
                      {lines.map((l) => (
                        <div key={l.label} className="text-[12px]">
                          <dt className="inline font-semibold text-(--ep-ink)/60">{t(l.label)} : </dt>
                          <dd className="inline text-(--ep-ink)">{l.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="mt-2 text-[11.5px] text-(--ep-muted)">{t("Pas de candidature avec cet email : pose les questions de base au début de l'appel.")}</p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="ep-card mb-6" style={{ padding: "14px 16px" }} aria-labelledby="liens-suivis">
        <h2 id="liens-suivis" className="text-sm font-semibold uppercase tracking-wide mb-1">{t("Tes liens suivis")}</h2>
        <p className="text-[11.5px] text-(--ep-muted) mb-2">
          {t("Mets ces liens en bio et dans tes mails : chaque visite est rangée sous le bon réseau. Ajoute une page après, ex. /s/instagram/ressources.")}
        </p>
        <ul className="flex flex-col gap-1 text-[12px]">
          {(["instagram", "tiktok", "linkedin", "youtube", "mail"] as const).map((s) => (
            <li key={s} className="flex gap-2">
              <span className="w-20 text-(--ep-ink)/60">{s}</span>
              <code className="select-all text-(--ep-ink)">ep-coaching.vercel.app/s/{s}</code>
            </li>
          ))}
        </ul>
        <h3 className="mt-4 mb-1 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{t("Clics sur ces liens")}</h3>
        {trackedClicks.length === 0 ? (
          <p className="text-[11.5px] text-(--ep-muted)">{t("Aucun clic compté sur la période (comptage ouvert le 22 décembre 2026).")}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-[12px]">
            {trackedClicks.slice(0, 12).map((c) => (
              <li key={`${c.source}-${c.path}`} className="flex items-baseline gap-2">
                <span className="w-20 flex-shrink-0 text-(--ep-ink)/60">{c.source}</span>
                <span className="flex-1 min-w-0 truncate text-(--ep-ink)">{magnetsBySlug.get(c.path.replace(/^ressources\//, ""))?.title ?? c.path}</span>
                <span className="font-semibold text-(--ep-strong)" style={{ fontVariantNumeric: "tabular-nums" }}>{c.clicks}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PrequalInbox rows={prequals} coachName={(profile.full_name ?? "").split(" ")[0] || null} />

      <section className="ep-card mb-8" style={{ padding: "18px 18px 16px" }} aria-labelledby="leads-origine">
        <h2 id="leads-origine" className="text-sm font-semibold uppercase tracking-wide mb-1">{t("D'où viennent tes leads")}</h2>
        <p className="text-[11.5px] text-(--ep-muted) mb-4">
          {t("Plateforme d'arrivée, et contenu exact si le visiteur vient d'un lien suivi du Studio.")}
        </p>

        {leads.length === 0 ? (
          <p className="text-xs text-(--ep-muted)">{t("Aucun lead pour l'instant.")}</p>
        ) : (
          <>
            <div className="space-y-1.5 mb-5">
              {origin.byPlatform.map((p) => (
                <div key={p.platform} className="flex items-center gap-3">
                  <span className="text-[11px] font-semibold text-(--ep-ink)/70 w-32 flex-shrink-0 truncate">{p.label}</span>
                  <div className="flex-1 h-2 rounded-full bg-(--ep-ink)/5 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.round((p.total / maxPlatform) * 100)}%`,
                        background: p.platform === "inconnue" ? "rgba(var(--ep-ink-rgb),0.2)" : "linear-gradient(90deg, var(--ep-line), var(--ep-accent))",
                        boxShadow: p.platform === "inconnue" ? "none" : "0 0 8px rgba(var(--ep-accent-rgb),0.35)",
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-(--ep-strong) w-8 text-right">{p.total}</span>
                  <span className="text-[11px] text-(--ep-muted) w-16 text-right hidden sm:inline">{p.last30Days} / 30 j</span>
                </div>
              ))}
            </div>

            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-yellow) mb-2">{t("Contenus qui amènent des leads (lien suivi)")}</p>
            {origin.byContent.length === 0 ? (
              <p className="text-xs text-(--ep-muted) mb-4">
                {t("Aucun lead encore arrivé par un lien suivi. Copie le lien d'un script dans")}{" "}
                <Link href="/dashboard/coach/studio" className="text-(--ep-accent) font-semibold">{t("Studio")}</Link>{" "}{t("et colle-le sous ta prochaine vidéo : les leads s'afficheront ici, contenu par contenu.")}
              </p>
            ) : (
              <ol className="space-y-1.5 mb-4">
                {origin.byContent.slice(0, 10).map((c, i) => {
                  const pl = c.platform ? (LEAD_ORIGIN_PLATFORMS as Record<string, string>)[c.platform] ?? null : null;
                  return (
                    <li key={c.scriptId} className="flex items-center gap-3 rounded-lg bg-(--ep-s1) border border-(--ep-line)/20 px-3 py-2">
                      <span className="text-[11px] font-semibold text-(--ep-muted) w-4">{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-(--ep-strong) truncate">{c.title}</p>
                        <p className="text-[11px] text-(--ep-muted)">
                          {pl}
                          {pl && " · "}
                          {c.last30Days}{" "}{t("sur 30 jours")}{c.converted > 0 && ` · ${c.converted} converti${c.converted > 1 ? "s" : ""}`}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-(--ep-strong)">{c.total}</span>
                    </li>
                  );
                })}
              </ol>
            )}

            {origin.untrackedTotal > 0 && (
              <details className="group">
                <summary className="cursor-pointer text-[11px] font-semibold text-(--ep-muted) flex items-center gap-1.5">
                  <Link2 size={12} /> {origin.untrackedTotal}{" "}{t("lead")}{origin.untrackedTotal > 1 ? "s" : ""}{" "}{t("sans lien suivi : pistes par guide")}
                </summary>
                <p className="text-[11px] text-(--ep-muted) mt-2 mb-2">
                  {t("Scripts dont le CTA cite le même guide. Ce sont des pistes, pas une attribution : plusieurs contenus peuvent citer le même numéro.")}
                </p>
                <ul className="space-y-2">
                  {origin.untracked.map((u) => (
                    <li key={u.slug} className="text-[11px]">
                      <span className="font-semibold text-(--ep-strong)">{magnetsBySlug.get(u.slug)?.title ?? u.slug}</span>
                      <span className="text-(--ep-muted)"> · {u.total}{" "}{t("lead")}{u.total > 1 ? "s" : ""}</span>
                      <p className="text-[11px] text-(--ep-muted) mt-0.5">
                        {u.candidateScripts.length > 0
                          ? u.candidateScripts.map((s) => s.title).join(" · ")
                          : t("Aucun script ne cite ce guide (arrivée directe, partage ou recherche).")}
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </section>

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
    </div>
  );
}

/** Heures écoulées depuis la date la plus ancienne (hors rendu : lit l'horloge). */
function hoursSinceOldest(dates: string[]): number {
  return Math.floor((Date.now() - Math.min(...dates.map((d) => new Date(d).getTime()))) / 3_600_000);
}
