import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { createAdminClient } from "@/lib/supabase-admin";
import { getUser, getProfile, getClients, getAllMessageableMembers } from "@/utils/auth";
import { getPendingReplies } from "@/utils/checkins";
import { getClientHomeDay } from "@/utils/client-home";
import { Suspense } from "react";
import { getAppSetup } from "@/lib/app-setup-server";
import { isOn } from "@/lib/app-setup";
import { getHomeQuickData } from "@/lib/tracking-home-server";
import { createServerSupabase } from "@/lib/supabase-server";
import { todayInParis, parisDateOf } from "@/lib/dates";
import { addDaysToDate } from "@/lib/weekly-review-helpers";
import { leadsToWrite } from "@/lib/lead-followup";
import { auditWhen } from "@/lib/prequal-inbox";
import { homePaths, selfHomeDay } from "@/lib/home-paths";
import { getLocale, getT } from "@/lib/i18n-server";
import UrgentAlertsSection from "@/components/coach/UrgentAlertsSection";
import BusinessLoopCard from "@/components/coach/BusinessLoopCard";
import { loadBusinessLoop } from "@/utils/business-loop";
import { messagePreview } from "@/components/messaging/message-format";
import VitalRings from "@/components/client/home/VitalRings";
import { dateLabel, HomeQuick, HomeFlame } from "@/components/client/home/ClientHome";
import { HomeAutoRefresh, HomeHeaderTools } from "@/components/client/home/HomeClient";
import Pic from "@/components/ui/Pic";
import type { PicName } from "@/lib/pics";
import { DayList, HomeHeader, NutritionTile, TrainingHero, WeekRow } from "@/components/client/home/HomeToday";
import { upsertCoachDailyLog } from "@/app/dashboard/coach/moi/bilan/actions";

// Accueil du coach (refonte 24/12/2026). Emmanuel s'entraîne et mange avec son
// appli : sa séance, ses repas et sa journée viennent en premier, avec les
// mêmes cartes que ses clientes. Ensuite ce qui attend une réponse, puis le
// business. Les chiffres et la liste complète vivent dans l'onglet Clients.

type LeadToWrite = { status: string | null; email: string | null; created_at: string; status_updated_at: string | null; lead_magnet_slug: string | null };
type Row = { key: string; href: string; pic: PicName; label: string; sub?: string | null; side?: string };

export default async function CoachDashboard() {
  const user = await getUser();
  if (!user) redirect("/");

  const [profile, clients] = await Promise.all([
    getProfile(user.id),
    getClients(user.id),
  ]);

  if (profile?.role === "client") redirect("/dashboard/client");

  // Onboarding coach (Axe 9, VISION.md — gap confirmé 2026-08-19 : seul
  // le membre/client avait un vrai parcours d'accueil). Seulement pour un
  // coach tiers dont l'abonnement plateforme est déjà actif (paiement
  // Stripe confirmé, voir app/api/webhooks/stripe/route.ts) — jamais le
  // fondateur (déjà "onboardé" par définition), jamais avant paiement.
  if (
    profile?.role === "coach" &&
    !profile.is_platform_owner &&
    profile.platform_subscription_status === "active" &&
    !profile.onboarding_completed_at
  ) {
    redirect("/onboarding/coach");
  }

  const todayStr = todayInParis();
  const owner = !!profile?.is_platform_owner;
  const supabase = await createServerSupabase();
  const appSetupP = getAppSetup(user.id);
  const [t, locale, appSetup, rawDay, quick, unread, pendingReplies, prequalOpen, audits, leadsWaiting, businessLoop] = await Promise.all([
    getT(),
    getLocale(),
    appSetupP,
    getClientHomeDay(user.id, { coached: false, checkinDone: true }),
    appSetupP.then((a) => getHomeQuickData(user.id, a)),
    supabase
      .from("messages")
      .select("id, conversation_id, content, type, created_at")
      .eq("receiver_id", user.id)
      .eq("is_read", false)
      .order("created_at", { ascending: false })
      .then((r) => (r.data ?? []) as { id: string; conversation_id: string; content: string | null; type: string }[], () => []),
    clients.length > 0 ? getPendingReplies() : Promise.resolve([]),
    // Candidatures pas encore rappelées : sans setter, c'est au fondateur de
    // les traiter (lib/prequal-inbox.ts).
    owner
      ? createAdminClient().from("prequalification_responses").select("id", { count: "exact", head: true }).eq("status", "nouveau").then((r) => r.count ?? 0, () => 0)
      : Promise.resolve(0),
    // Audits réservés aujourd'hui (fuseau Paris, marge d'un jour UTC filtrée ensuite).
    owner
      ? createAdminClient()
          .from("prospect_bookings")
          .select("starts_at, name")
          .eq("status", "active")
          .gte("starts_at", `${todayStr}T00:00:00+02:00`)
          .lte("starts_at", `${todayStr}T23:59:59+01:00`)
          .order("starts_at")
          .then((r) => ((r.data ?? []) as { starts_at: string; name: string | null }[]).filter((a) => parisDateOf(a.starts_at) === todayStr), () => [])
      : Promise.resolve([] as { starts_at: string; name: string | null }[]),
    owner
      ? createAdminClient()
          .from("leads")
          .select("status, email, created_at, status_updated_at, lead_magnet_slug")
          .gte("created_at", `${addDaysToDate(todayStr, -90)}T00:00:00Z`)
          .limit(1000)
          .then((r) => leadsToWrite((r.data ?? []) as LeadToWrite[], new Date()).length, () => 0)
      : Promise.resolve(0),
    owner ? loadBusinessLoop(user.id).catch(() => null) : Promise.resolve(null),
  ]);

  const day = selfHomeDay(rawDay);
  const paths = homePaths(true);
  const showTraining = isOn(appSetup, "entrainement");
  const showNutrition = isOn(appSetup, "nutrition");

  // Une ligne par conversation, la plus récente d'abord. Membres gratuits
  // compris, sinon leur nom manque.
  const names = new Map<string, string>();
  if (unread.length > 0) {
    const members = await getAllMessageableMembers(user.id).catch(() => []);
    for (const c of [...members, ...clients]) if (c.full_name) names.set(c.id, c.full_name);
  }
  const talks = [...new Map([...unread].reverse().map((m) => [m.conversation_id, m])).values()].reverse();

  const rows: Row[] = [
    ...audits.map((a, i) => ({
      key: `audit-${i}`, href: "/dashboard/coach/admin/leads", pic: "telephone" as const,
      label: a.name ? `${t("Audit avec")} ${a.name.split(" ")[0]}` : t("Audit"), sub: t("Aujourd'hui"), side: auditWhen(a.starts_at).split(", ").pop(),
    })),
    ...(prequalOpen > 0
      ? [{ key: "prequal", href: "/dashboard/coach/admin/leads#candidatures", pic: "megaphone" as const, label: `${prequalOpen} ${prequalOpen > 1 ? t("candidatures à rappeler") : t("candidature à rappeler")}` }]
      : []),
    ...(leadsWaiting > 0
      ? [{ key: "leads", href: "/dashboard/coach/admin/leads#leads-liste", pic: "enveloppe" as const, label: `${leadsWaiting} ${leadsWaiting > 1 ? t("personnes à qui écrire") : t("personne à qui écrire")}`, sub: t("Le message est prêt") }]
      : []),
    ...talks.slice(0, 3).map((m) => ({
      key: m.id, href: `/dashboard/coach/messages/${m.conversation_id}`, pic: "messages" as const,
      label: names.get(m.conversation_id) ?? t("Membre"), sub: messagePreview(m.type, m.content, 60),
    })),
    ...(talks.length > 3 ? [{ key: "talks", href: "/dashboard/coach/messages", pic: "messages" as const, label: t("Voir tous les messages") }] : []),
    ...pendingReplies.slice(0, 3).map((c) => ({
      key: c.id, href: `/dashboard/coach/clients/${c.client_id}/checkins`, pic: "bilan" as const,
      label: `${t("Check-in de")} ${(c.profiles?.full_name ?? t("Client")).split(" ")[0]}`, sub: `${t("Semaine")} ${c.week_number}`,
    })),
  ];

  return (
    <div className="page-transition ep-page-wide" style={{ padding: "20px 16px 100px", position: "relative" }}>
      <HomeAutoRefresh />
      <HomeHeader
        date={dateLabel(day.date, locale)}
        tools={<HomeHeaderTools base="/dashboard/coach"><Suspense><HomeFlame userId={user.id} on={isOn(appSetup, "nutrition")} /></Suspense></HomeHeaderTools>}
      />

      <div className="ep-cols-main">
        <div className="ep-stack">
          <VitalRings day={day} quick={quick ?? null} show={{ nutrition: showNutrition, training: showTraining }} self />
          {showTraining && <TrainingHero day={day} coached={false} self />}
          {showTraining && <WeekRow day={day} />}
          {quick && <HomeQuick quick={quick} action={upsertCoachDailyLog} bilanHref={paths.bilan} trackerHref={paths.nutrition} />}
          {showNutrition && <NutritionTile day={day} habits={!!quick?.nutritionHabits} self />}
        </div>
        <div className="ep-stack">
          {rows.length > 0 && (
            <section className="ep-sec animate-fade-up stagger-2">
              <div className="ep-sec-head"><h2>{t("À faire")}</h2></div>
              <div className="ep-group" data-pics>
                {rows.map(({ key, href, pic, label, sub, side }) => (
                  <Link key={key} href={href} className="ep-group-row">
                    <Pic name={pic} size={44} />
                    <span className="ep-group-text">
                      <strong>{label}</strong>
                      {sub && <small>{sub}</small>}
                    </span>
                    {side && <span className="ep-group-side">{side}</span>}
                    <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
                  </Link>
                ))}
              </div>
            </section>
          )}
          <DayList day={day} agendaHref={paths.agenda} />
          {clients.length > 0 && <UrgentAlertsSection />}
          <section className="ep-sec animate-fade-up stagger-4">
            <div className="ep-sec-head"><h2>{t("Ton business")}</h2></div>
            <div className="ep-group" data-pics>
              {businessLoop && <BusinessLoopCard report={businessLoop} />}
              <Link href="/dashboard/coach/clients" className="ep-group-row">
                <Pic name="personnes" size={44} />
                <span className="ep-group-text"><strong>{t("Clients")}</strong></span>
                <span className="ep-group-side">{clients.length}</span>
                <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
              </Link>
              <Link href="/dashboard/coach/studio" className="ep-group-row">
                <Pic name="clap" size={44} />
                <span className="ep-group-text"><strong>{t("Studio")}</strong></span>
                <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
