import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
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
  saveDayTemplates,
  setScheduleBlockTasks,
  placeColumnBlocks,
} from "@/app/dashboard/client/agenda/actions";
import PageLinks from "@/components/ui/PageLinks";

export default async function CoachMoiAgendaPage() {
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client");

  const today = todayInParis();
  const [blocks, completedTaskKeys, agendaSettings, agendaContext] = await Promise.all([
    getScheduleBlocks(user.id),
    getScheduleBlockTaskLog(user.id, today),
    getAgendaSettings(user.id),
    getAgendaContext(user.id),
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
        saveDayTemplates={saveDayTemplates}
        setScheduleBlockTasks={setScheduleBlockTasks}
        placeColumnBlocks={placeColumnBlocks}
        settings={agendaSettings}
        context={agendaContext}
        space="coach"
      />
      <div style={{ marginTop: 20 }}>
        <PageLinks links={[{ kind: "roadmap", label: "Road map", href: "/dashboard/coach/moi/roadmap" }, { kind: "rappels", label: "Rappels", href: "/dashboard/coach/moi/reminders" }, { kind: "semaine", label: "Ma semaine", href: "/dashboard/coach/moi/semaine" }]} />
      </div>
    </div>
  );
}
