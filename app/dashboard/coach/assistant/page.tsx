import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getAgentTasks } from "@/utils/ai-agents";
import AssistantTaskList from "@/components/coach/AssistantTaskList";
import BackLink from "@/components/ui/BackLink";

// "Mon assistant" (Axe 10, VISION.md — demande directe 2026-08-19 : "je
// veux que agent IA pour les coach humain soit des assistant mais qui
// prenne quand même des décisions et ont des tâche auto récurente").
// Accessible à TOUT coach, contrairement au chat des 19 agents internes
// (Organisation, réservé au propriétaire — ce sont les rôles internes
// d'EP Coaching elle-même, pas un outil à dupliquer par coach tiers).
// Tourne automatiquement chaque jour (voir app/api/cron/coach-assistant
// et lib/coach-assistant-sweep.ts) : relance les clients à risque,
// signale les problèmes trouvés ici — jamais besoin de le déclencher
// manuellement, mais un clic direct depuis la conversation d'un client
// ("Relance agent IA") reste toujours possible.
export default async function CoachAssistantPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client");

  const tasks = await getAgentTasks(user.id, "head-coach");

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <BackLink fallback="/dashboard/coach/clients" />
      <h1 className="ep-page-title" style={{ margin: "6px 0 6px" }}>{t("Mon assistant")}</h1>
      <p style={{ margin: "0 0 20px", fontSize: 15, lineHeight: 1.45, color: "var(--ep-muted)" }}>
        {t("Il écrit à une cliente qui n'a pas fait son bilan depuis 3 jours, et te dit ici ce qui coince.")}
      </p>
      <AssistantTaskList initialTasks={tasks} />
    </div>
  );
}
