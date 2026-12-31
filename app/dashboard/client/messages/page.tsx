import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile, isClientCapable, roleBadge } from "@/utils/auth";
import { canWriteCoach } from "@/utils/coach-writing";
import CoachingOffer from "@/components/client/CoachingOffer";
import { createAdminClient } from "@/lib/supabase-admin";
import { PushPermission } from "@/components/messaging/PushPermission";
import ConversationView from "@/components/messaging/ConversationView";
import RoleBadge from "@/components/ui/RoleBadge";
import { Bot } from "lucide-react";

export default async function ClientMessagesPage({ searchParams }: { searchParams: Promise<{ texte?: string }> }) {
  const [t, user, { texte }] = await Promise.all([getT(), getUser(), searchParams]);
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (!isClientCapable(profile)) redirect("/dashboard/coach");

  // Le coach affiché est toujours celui rattaché au profil (profile.coach_id),
  // jamais "le premier coach trouvé" — indispensable en multi-coach, et pour
  // un compte coach lui-même suivi par un autre coach (double rôle).
  const coachId = profile?.coach_id ?? null;
  if (!coachId || !(await canWriteCoach(profile))) return <CoachingOffer userId={user.id} profile={profile} ask />;

  const { data: coachProfile } = await createAdminClient()
    .from("profiles")
    .select("full_name, is_platform_owner, role, subscription_status, is_ai_coach")
    .eq("id", coachId)
    .maybeSingle();
  const coachIsAI = coachProfile?.is_ai_coach === true;
  const coachName: string = coachProfile?.full_name ?? "Ton coach";
  const coachInitials = coachName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const coachBadge = roleBadge(
    coachProfile as {
      role: "coach" | "client";
      subscription_status: "free" | "active" | "canceled";
      is_platform_owner: boolean;
    } | null
  );

  // conversation_id is always the client's ID
  const conversationId = user.id;

  return (
    <div className="max-w-2xl mx-auto page-transition">
      {/* Push permission requested silently */}
      <PushPermission userId={user.id} />

      {/* Header */}
      <div className="px-5 py-4 border-b border-(--ep-line)/20 flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-(--ep-ink)/6 flex items-center justify-center flex-shrink-0">
          <span className="text-xs font-semibold text-(--ep-accent)">{coachInitials}</span>
        </div>
        <div>
          <p className="text-sm font-semibold text-(--ep-strong) flex items-center gap-1.5">
            {coachName}
            <RoleBadge label={coachBadge} />
            {coachIsAI && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/35">
                <Bot size={9} />{" "}{t("Coach IA")}
              </span>
            )}
          </p>
          {coachIsAI && (
            <p className="text-[11px] text-(--ep-muted) mt-0.5">
              {t("Réponses automatiques par IA, disponible 24/7.")}
            </p>
          )}

        </div>
      </div>

      <ConversationView
        userId={user.id}
        peerId={coachId}
        peerName={coachName}
        selfName={profile?.full_name ?? undefined}
        conversationId={conversationId}
        isCoach={false}
        pushUrl="/dashboard/coach/messages"
        isPeerAICoach={coachIsAI}
        initialText={typeof texte === "string" ? texte.slice(0, 300) : ""}
      />
    </div>
  );
}
