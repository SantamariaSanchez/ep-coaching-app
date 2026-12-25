import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import Link from "next/link";
import Figures from "@/components/ui/Figures";
import Pic from "@/components/ui/Pic";
import { getUser, getProfile, getAllCoaches, getAllActiveClientsSystemWide } from "@/utils/auth";
import { getCoachBillingInfo, type CoachBillingInfo } from "@/lib/coach-billing";
import { createAdminClient } from "@/lib/supabase-admin";
import { todayInParis } from "@/lib/dates";
import { frNumber } from "@/lib/fr-number";

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}

function eur(n: number): string {
  return frNumber(n, { maximumFractionDigits: 0 }) + " €";
}

function mrrOf(billing: (CoachBillingInfo | null)[]): number {
  return billing.reduce((sum, b) => {
    if (!b || !b.amount || !b.intervalMonths) return sum;
    if (b.status !== "active" && b.status !== "trialing") return sum;
    return sum + b.amount / b.intervalMonths;
  }, 0);
}

export default async function CoachFinancePage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (!profile?.is_platform_owner) redirect("/dashboard/coach");

  const [coaches, activeClients] = await Promise.all([
    getAllCoaches(),
    getAllActiveClientsSystemWide(),
  ]);

  const [coachBilling, clientBilling] = await Promise.all([
    Promise.all(coaches.map((c) => getCoachBillingInfo(c.platform_stripe_customer_id, c.platform_stripe_subscription_id))),
    Promise.all(activeClients.map((c) => getCoachBillingInfo(c.stripe_customer_id, c.stripe_subscription_id))),
  ]);

  const coachMrr = mrrOf(coachBilling);
  const clientMrr = mrrOf(clientBilling);
  const totalMrr = coachMrr + clientMrr;

  const coachesActive = coachBilling.filter((b) => b?.status === "active").length;
  const coachesTrialing = coachBilling.filter((b) => b?.status === "trialing").length;

  // Historique récent : changements de statut d'abonnement client, journalisés
  // à chaque bascule manuelle par un coach (voir SubscriptionToggle) — la
  // seule trace d'historique déjà disponible sans re-solliciter Stripe.
  const admin = createAdminClient();
  const { data: recentEvents } = await admin
    .from("subscription_events")
    .select("id, status, plan, note, created_at, client_id")
    .order("created_at", { ascending: false })
    .limit(12);

  const clientIds = [...new Set((recentEvents ?? []).map((e) => e.client_id))];
  const { data: eventProfiles } = clientIds.length > 0
    ? await admin.from("profiles").select("id, full_name").in("id", clientIds)
    : { data: [] as { id: string; full_name: string | null }[] };
  const nameById = new Map((eventProfiles ?? []).map((p) => [p.id, p.full_name ?? "Client"]));

  // Nouveau (retour direct 2026-09-09, "ajoute des fonctionnalités auxquelles
  // on n'a pas encore pensé" sur Finance) : un chiffre de MRR sans repère ne
  // dit rien de la direction — même logique de tendance déjà utilisée sur
  // le tableau de bord (DashboardStats, Check-ins/sem.). Stripe ne donne que
  // l'état ACTUEL d'un abonnement, jamais son historique par mois ; le
  // journal subscription_events (déjà déclenché à chaque bascule) sert donc
  // de proxy fiable pour "combien d'activations ce mois vs le mois dernier".
  const thisMonthPrefix = todayInParis().slice(0, 7);
  const lastMonthDate = new Date(thisMonthPrefix + "-01T12:00:00");
  lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
  const lastMonthPrefix = lastMonthDate.toISOString().slice(0, 7);
  const { data: activationEvents } = await admin
    .from("subscription_events")
    .select("created_at")
    .eq("status", "active")
    .gte("created_at", `${lastMonthPrefix}-01`);
  const activationsThisMonth = (activationEvents ?? []).filter((e) => (e.created_at as string).startsWith(thisMonthPrefix)).length;
  const activationsLastMonth = (activationEvents ?? []).filter((e) => (e.created_at as string).startsWith(lastMonthPrefix)).length;
  const activationsDelta = activationsThisMonth - activationsLastMonth;

  // Nouveau : un essai qui va expirer est un signal d'action (relancer avant
  // le churn), pas juste une statistique — rien ne le mettait en évidence
  // jusqu'ici, noyé dans la simple liste "En essai" ci-dessous.
  const now = Date.now();
  const expiringTrials = coaches
    .map((c, i) => ({ coach: c, billing: coachBilling[i] }))
    .filter((x) => x.billing?.status === "trialing" && x.billing.trialEnd)
    .map((x) => ({ ...x, daysLeft: Math.ceil((new Date(x.billing!.trialEnd!).getTime() - now) / 86_400_000) }))
    .filter((x) => x.daysLeft <= 7)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  const names = [...coaches.map((c, i) => ({ id: c.id, name: c.full_name, b: coachBilling[i] })), ...activeClients.map((c, i) => ({ id: c.id, name: c.full_name, b: clientBilling[i] }))];
  const paying = names.map((x) => ({ ...x, monthly: mrrOf([x.b]) })).filter((x) => x.monthly > 0).sort((a, b) => b.monthly - a.monthly);
  const nobody = paying.length === 0 && !recentEvents?.length && expiringTrials.length === 0;

  return (
    <div className="ep-page-medium ep-stack px-4 py-4">
      <h1 className="sr-only">{t("Revenus")}</h1>
      <div className="ep-big">
        <strong>{eur(totalMrr)}</strong>
        <span>{t("par mois")}</span>
      </div>
      <Figures items={[
        { value: String(coachesActive + activeClients.length), label: t(coachesActive + activeClients.length > 1 ? "abonnés" : "abonné") },
        { value: String(coachesTrialing), label: t(coachesTrialing > 1 ? "essais" : "essai") },
        { value: `${activationsThisMonth}${activationsDelta === 0 ? "" : activationsDelta > 0 ? " ↑" : " ↓"}`, label: t("ce mois-ci"), tone: activationsDelta > 0 ? "good" : undefined },
      ]} />

      {expiringTrials.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Essais qui finissent")}</h2></div>
          <div className="ep-group">
            {expiringTrials.map(({ coach, daysLeft }) => (
              <Link key={coach.id} href="/dashboard/coach/admin" className="ep-group-row">
                <span className="ep-initial">{(coach.full_name ?? "?").charAt(0).toUpperCase()}</span>
                <span className="ep-group-text"><strong>{coach.full_name ?? t("Sans nom")}</strong></span>
                <span className="ep-group-side" data-tone={daysLeft <= 2 ? "bad" : undefined}>{daysLeft <= 0 ? t("Aujourd'hui") : daysLeft === 1 ? t("Demain") : `${daysLeft} j`}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {paying.length > 0 && (
        <div className="ep-group">
          {paying.map((x) => (
            <div key={x.id} className="ep-group-row">
              <span className="ep-initial">{(x.name ?? "?").charAt(0).toUpperCase()}</span>
              <span className="ep-group-text"><strong>{x.name ?? t("Sans nom")}</strong></span>
              <span className="ep-group-side">{eur(x.monthly)}</span>
            </div>
          ))}
        </div>
      )}

      {!!recentEvents?.length && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Derniers changements")}</h2></div>
          <div className="ep-group">
            {recentEvents.map((e) => (
              <div key={e.id} className="ep-group-row">
                <span className="ep-group-text"><strong>{nameById.get(e.client_id) ?? t("Client")}</strong><small>{formatDate(e.created_at)}</small></span>
                <span className="ep-group-side" data-tone={e.status === "active" ? "good" : undefined}>{t(e.status === "active" ? "Activé" : e.status === "canceled" ? "Résilié" : "Gratuit")}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {nobody && <div className="ep-empty"><Pic name="portefeuille" size={120} /><Link href="/dashboard/coach/admin/ventes" className="ep-btn-primary">{t("Trouver une cliente")}</Link></div>}
      <a href="https://dashboard.stripe.com" target="_blank" rel="noopener noreferrer" className="ep-btn-secondary" style={{ alignSelf: "center" }}>Stripe</a>
    </div>
  );
}
