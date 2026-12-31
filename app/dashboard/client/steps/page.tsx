import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getStepSettings, getStepRoutineItems, getStepLogs, getStepsSyncStatus } from "@/utils/steps";
import { createAdminClient } from "@/lib/supabase-admin";
import StepsClient from "@/components/steps/StepsClient";
import { isSubscribed } from "@/utils/auth-client";
import { updateStepGoal, addRoutineItem, deleteRoutineItem, logSteps, createReminderFromRoutine, setManualStepsTotal, getTodayStepsLive } from "./actions";

export default async function ClientStepsPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/moi/steps");

  const coached = !!profile?.coach_id && isSubscribed(profile);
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
        ouraTrackingHref="/dashboard/client/tracking"
        syncHref="/dashboard/client/steps/synchro"
        syncStatus={syncStatus}
        setManualStepsTotal={setManualStepsTotal}
        getTodayStepsLive={getTodayStepsLive}
        createReminderFromRoutine={createReminderFromRoutine}
        // Avec un coach, c'est lui qui fixe l'objectif. Sans coach, elle le choisit.
        updateStepGoal={coached ? undefined : updateStepGoal}
        addRoutineItem={addRoutineItem}
        deleteRoutineItem={deleteRoutineItem}
        logSteps={logSteps}
      />
    </div>
  );
}
