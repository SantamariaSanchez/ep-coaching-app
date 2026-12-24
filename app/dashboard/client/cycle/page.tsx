import { getT } from "@/lib/i18n-server";
export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase-server";
import { getClientIntake } from "@/utils/client-intake";
import { getPeriodLogs, computeCycleStats } from "@/utils/period-tracking";
import ClientPeriodTracking from "@/components/ui/ClientPeriodTracking";
import { addPeriodLog, deletePeriodLog } from "./actions";

export default async function ClientCyclePage() {
  const t = await getT();
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/client");

  const intake = await getClientIntake(user.id);
  // Onglet réservé au suivi du cycle menstruel — pas de sens pour un client
  // dont la fiche indique un autre genre, ou pas encore de fiche du tout.
  if (intake?.gender !== "Femme") redirect("/dashboard/client");

  const logs = await getPeriodLogs(user.id);
  const stats = computeCycleStats(logs);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <h1 className="ep-page-title">{t("Mon cycle")}</h1>
      <ClientPeriodTracking
        clientId={user.id}
        logs={logs}
        stats={stats}
        addPeriodLog={addPeriodLog}
        deletePeriodLog={deletePeriodLog}
      />
    </div>
  );
}
