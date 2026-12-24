import { getT } from "@/lib/i18n-server";
import BackButton from "@/components/ui/BackButton";
import { redirect, notFound } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getAgentByKey } from "@/lib/ai-agents";
import { getAgentMessages, getAgentTasks } from "@/utils/ai-agents";
import AgentChatView from "@/components/coach/AgentChatView";
import HeadCoachAuditButton from "@/components/coach/HeadCoachAuditButton";

// Chat avec un agent IA (demande explicite 2026-08-17). Réservé au
// propriétaire de la plateforme, comme le reste du groupe Administration >
// Organisation d'où cette page est toujours atteinte.
export default async function AgentChatPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const t = await getT();
  const { key } = await params;
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (!profile?.is_platform_owner) redirect("/dashboard/coach");

  const agent = getAgentByKey(key);
  if (!agent) notFound();

  const [messages, tasks] = await Promise.all([
    getAgentMessages(user.id, key),
    getAgentTasks(user.id, key),
  ]);

  return (
    <div className="px-6 py-8 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <BackButton fallbackHref="/dashboard/coach/admin/organisation" expect="/dashboard/coach/admin/organisation" label={t("Organisation")} />

      <div className="mb-6">
        <h1 className="ep-page-title">{agent.name}</h1>
      </div>

      {/* Axe 10 (VISION.md) : action réellement autonome, pas juste du
          chat — voir lib/head-coach-audit.ts. */}
      {agent.key === "head-coach" && <HeadCoachAuditButton />}

      <AgentChatView agent={agent} initialMessages={messages} initialTasks={tasks} />
    </div>
  );
}
