import { getT } from "@/lib/i18n-server";
export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getStepSettings, getStepRoutineItems, getStepLogs, getStepsSyncStatus } from "@/utils/steps";
import StepsClient from "@/components/steps/StepsClient";
import { updateStepGoal, addRoutineItem, deleteRoutineItem, logSteps, createReminderFromRoutine, setManualStepsTotal, getTodayStepsLive } from "@/app/dashboard/client/steps/actions";

export default async function CoachMoiStepsPage() {
  const t = await getT();
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/coach");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "coach") redirect("/dashboard/client");

  const admin = createAdminClient();
  const [settings, routineItems, logs, { data: ouraConnection }, syncStatus] = await Promise.all([
    getStepSettings(user.id),
    getStepRoutineItems(user.id),
    getStepLogs(user.id, 35),
    admin.from("oura_connections").select("client_id").eq("client_id", user.id).maybeSingle(),
    getStepsSyncStatus(user.id),
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <div className="ep-page-head"><h1 className="ep-page-title">{t("Pas")}</h1></div>

      <StepsClient
        settings={settings}
        routineItems={routineItems}
        logs={logs}
        hasOura={!!ouraConnection}
        ouraTrackingHref="/dashboard/coach/moi/tracking"
        bilanHref="/dashboard/coach/moi/bilan"
        syncHref="/dashboard/coach/moi/steps/synchro"
        syncStatus={syncStatus}
        setManualStepsTotal={setManualStepsTotal}
        getTodayStepsLive={getTodayStepsLive}
        updateStepGoal={updateStepGoal}
        addRoutineItem={addRoutineItem}
        deleteRoutineItem={deleteRoutineItem}
        logSteps={logSteps}
        createReminderFromRoutine={createReminderFromRoutine}
      />
    </div>
  );
}
