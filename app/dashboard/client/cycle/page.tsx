import { getT } from "@/lib/i18n-server";
export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase-server";
import { getClientIntake } from "@/utils/client-intake";
import { getAppSetup } from "@/lib/app-setup-server";
import { showsCycle } from "@/lib/app-setup";
import { getPeriodLogs, computeCycleStats } from "@/utils/period-tracking";
import ClientPeriodTracking from "@/components/ui/ClientPeriodTracking";
import { addPeriodLog, deletePeriodLog } from "./actions";

export default async function ClientCyclePage() {
  const t = await getT();
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/client");

  const [intake, setup] = await Promise.all([getClientIntake(user.id), getAppSetup(user.id)]);
  // La même règle que l'onglet : jamais un onglet qui renvoie à l'accueil.
  if (!showsCycle(setup, intake?.gender)) redirect("/dashboard/client");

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
