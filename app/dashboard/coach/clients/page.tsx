import { redirect } from "next/navigation";
import { getUser, getProfile, getClients, isSubscribed } from "@/utils/auth";
import { getPointsMap } from "@/lib/gamification";
import { isEligibleForLegendReward } from "@/lib/gamification-types";
import { getCoachingPhaseOverview } from "@/lib/coaching-phase";
import { getClientsLastActivity } from "@/lib/client-activity";
import { getClientsIntakeCompletion } from "@/utils/client-intake";
import { relaunchMember } from "@/app/dashboard/coach/communaute/membres/actions";
import ClientsSection from "@/components/ui/ClientsSection";
import Link from "next/link";
import { ClipboardCheck, Dumbbell, Camera, ChevronRight } from "lucide-react";
import { getT } from "@/lib/i18n-server";
import ClientsHubBar from "@/components/coach/ClientsHubBar";
import { getCoachInbox } from "@/lib/coach-inbox";
import { createServerSupabase } from "@/lib/supabase-server";

const TYPE_ICON = { checkin: ClipboardCheck, correction: Dumbbell, photo: Camera } as const;

export default async function ClientsPage() {
  const user = await getUser();
  if (!user) redirect("/");

  const [profile, allClients] = await Promise.all([
    getProfile(user.id),
    getClients(user.id),
  ]);

  if (profile?.role === "client") redirect("/dashboard/client");

  // Le coach rattaché à lui-même suit sa journée dans « Moi », pas dans sa liste.
  const clients = allClients.filter((c) => c.id !== user.id);
  const clientIds = clients.map((c) => c.id);
  const t = await getT();
  const supabase = await createServerSupabase();
  // Boîte de réception et signaux clients lus ensemble (perf 2026-11-14).
  const [inbox, unread, pointsMap, phaseOverview, activity, intakeComplete] = await Promise.all([
    getCoachInbox(user.id),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("receiver_id", user.id).eq("is_read", false),
    getPointsMap(clientIds),
    // Coach exclusivement — repère qui décroche ou est prêt à changer de
    // phase sans avoir à ouvrir chaque fiche (voir ClientCard alerts).
    getCoachingPhaseOverview(clientIds),
    // Silence depuis combien de temps (entraînement/nutrition/bilan) —
    // distinct des suggestions de phase ci-dessus, voir ClientCard.
    getClientsLastActivity(clientIds),
    // Entonnoir d'onboarding (item 14) : qui n'a jamais fini sa fiche client.
    getClientsIntakeCompletion(clientIds),
  ]);
  const ouraEligibleIds = clients
    .filter((c) => isEligibleForLegendReward(pointsMap[c.id] ?? 0, isSubscribed(c)))
    .map((c) => c.id);

  return (
    <div className="page-transition ep-page-wide" style={{ padding: "16px 16px 48px" }}>
      <ClientsHubBar inviteCode={profile?.invite_code ?? null} coachFirstName={profile?.full_name?.split(" ")[0] ?? null} unread={unread.count ?? 0} />

      {/* À traiter : bilans, corrections et photos en attente (ex-Boîte de réception). */}
      {inbox.length > 0 && (
        <section style={{ marginBottom: 26 }}>
          <div className="ep-sec-head">
            <h2>{t("À faire")}</h2>
            {inbox.length > 5 && <Link href="/dashboard/coach/inbox">{t("Voir tout")}</Link>}
          </div>
          <div className="ep-group">
            {inbox.slice(0, 5).map((item) => {
              const Icon = TYPE_ICON[item.type];
              return (
                <Link key={`${item.type}-${item.id}`} href={item.href} className="ep-group-row">
                  <Icon size={20} strokeWidth={1.8} className="ep-group-icon" aria-hidden />
                  <span className="ep-group-text"><strong>{item.clientName}</strong><small>{item.detail}</small></span>
                  <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <ClientsSection
        hideTitle
        clients={clients}
        ouraEligibleIds={ouraEligibleIds}
        phaseOverview={phaseOverview}
        activity={activity}
        intakeComplete={intakeComplete}
        relaunchMember={relaunchMember}
      />
    </div>
  );
}
