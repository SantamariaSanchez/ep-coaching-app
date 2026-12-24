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
  duplicateDayBlocks,
  clearDayBlocks,
  saveScheduleBlockTaskCompletion,
  shiftDayFromBlock,
  setBlockSkippedOnDate,
  replaceBlockOnDate,
  saveAgendaWindow,
  saveAgendaPrefs,
  saveDayTemplates,
  setScheduleBlockTimes,
  setScheduleBlockTasks,
  placeColumnBlocks,
} from "./actions";
import PageLinks from "@/components/ui/PageLinks";

export default async function ClientAgendaPage() {
  const user = await getUser();
  if (!user) redirect("/");

  const today = todayInParis();
  const [blocks, completedTaskKeys, agendaSettings, agendaContext] = await Promise.all([
    getScheduleBlocks(user.id),
    getScheduleBlockTaskLog(user.id, today),
    getAgendaSettings(user.id),
    getAgendaContext(user.id),
  ]);

  return (
    <div className="px-4 py-4 max-w-4xl mx-auto pb-24 md:pb-8 page-transition">
      <PushDeliveryAlert />

      <WeeklyAgenda
        blocks={blocks}
        editable
        addScheduleBlock={addScheduleBlock}
        addScheduleBlocksBulk={addScheduleBlocksBulk}
        updateScheduleBlock={updateScheduleBlock}
        deleteScheduleBlock={deleteScheduleBlock}
        duplicateDayBlocks={duplicateDayBlocks}
        clearDayBlocks={clearDayBlocks}
        today={today}
        initialCompletedTaskKeys={completedTaskKeys}
        saveTaskCompletion={saveScheduleBlockTaskCompletion}
        shiftDayFromBlock={shiftDayFromBlock}
        setBlockSkippedOnDate={setBlockSkippedOnDate}
        replaceBlockOnDate={replaceBlockOnDate}
        saveAgendaWindow={saveAgendaWindow}
        saveAgendaPrefs={saveAgendaPrefs}
        saveDayTemplates={saveDayTemplates}
        setScheduleBlockTimes={setScheduleBlockTimes}
        setScheduleBlockTasks={setScheduleBlockTasks}
        placeColumnBlocks={placeColumnBlocks}
        settings={agendaSettings}
        context={agendaContext}
      />
      <div style={{ marginTop: 20 }}>
        <PageLinks links={[{ kind: "roadmap", label: "Road map", href: "/dashboard/client/roadmap" }, { kind: "rappels", label: "Rappels", href: "/dashboard/client/reminders" }, { kind: "semaine", label: "Ma semaine", href: "/dashboard/client/semaine" }]} />
      </div>
    </div>
  );
}
