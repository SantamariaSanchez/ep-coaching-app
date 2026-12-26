import { redirect } from "next/navigation";
import { getUser } from "@/utils/auth";
import { getScheduleBlocks, getScheduleBlockTaskLog, getAgendaSettings } from "@/utils/agenda";
import { getAgendaContext } from "@/utils/agenda-context";
import { todayInParis } from "@/lib/dates";
import WeeklyAgenda from "@/components/ui/WeeklyAgenda";
import PushDeliveryAlert from "@/components/settings/PushDeliveryAlert";
import {
  addScheduleBlock,
  addScheduleBlocksBulk,
  updateScheduleBlock,
  deleteScheduleBlock,
  saveScheduleBlockTaskCompletion,
  applyAgendaOps,
  saveAgendaWindow,
  saveAgendaPrefs,
  setScheduleBlockTasks,
} from "./actions";
import PageLinks from "@/components/ui/PageLinks";
import AwayRow from "@/components/settings/AwayRow";
import { awayUntil } from "@/lib/away";
import { createServerSupabase } from "@/lib/supabase-server";

export default async function ClientAgendaPage() {
  const user = await getUser();
  if (!user) redirect("/");

  const today = todayInParis();
  const supabase = await createServerSupabase();
  const [blocks, completedTaskKeys, agendaSettings, agendaContext, { data: row }] = await Promise.all([
    getScheduleBlocks(user.id),
    getScheduleBlockTaskLog(user.id, today),
    getAgendaSettings(user.id),
    getAgendaContext(user.id),
    supabase.from("profiles").select("notification_preferences").eq("id", user.id).maybeSingle(),
  ]);

  return (
    <div className="px-4 py-4 ep-ag-page mx-auto pb-24 md:pb-8 page-transition">
      <PushDeliveryAlert />

      <WeeklyAgenda
        blocks={blocks}
        editable
        addScheduleBlock={addScheduleBlock}
        addScheduleBlocksBulk={addScheduleBlocksBulk}
        updateScheduleBlock={updateScheduleBlock}
        deleteScheduleBlock={deleteScheduleBlock}
        today={today}
        initialCompletedTaskKeys={completedTaskKeys}
        saveTaskCompletion={saveScheduleBlockTaskCompletion}
        applyAgendaOps={applyAgendaOps}
        saveAgendaWindow={saveAgendaWindow}
        saveAgendaPrefs={saveAgendaPrefs}
        setScheduleBlockTasks={setScheduleBlockTasks}
        settings={agendaSettings}
        context={agendaContext}
        menuExtra={<AwayRow initial={awayUntil(row?.notification_preferences, today)} today={today} />}
      />
      <div style={{ marginTop: 20 }}>
        <PageLinks links={[{ kind: "roadmap", label: "Road map", href: "/dashboard/client/roadmap" }, { kind: "rappels", label: "Rappels", href: "/dashboard/client/reminders" }, { kind: "semaine", label: "Ma semaine", href: "/dashboard/client/semaine" }]} />
      </div>
    </div>
  );
}
