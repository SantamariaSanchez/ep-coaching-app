import { redirect } from "next/navigation";
import { getProfile, getUser } from "@/utils/auth";
import { getActiveProgram } from "@/utils/programs";
import { getCoachProgramTemplates } from "@/utils/program-templates";
import { getScheduleBlocks } from "@/utils/agenda";
import { getTrainingGyms } from "@/utils/training-gyms";
import { getSessionRhythm } from "@/utils/session-rhythm";
import { saveCurrentProgramAsTemplate } from "@/app/dashboard/coach/clients/[id]/program/actions";
import ProgramBuilder from "@/components/program-builder/ProgramBuilder";
import { PRESET_PROGRAMS } from "@/lib/preset-programs";
import { removeOwnCoachProgram, saveOwnCoachProgram } from "../actions";

export const dynamic = "force-dynamic";

// L'espace plein écran où le coach crée son propre programme.
export default async function CreerMonProgrammePage({ searchParams }: { searchParams: Promise<{ seance?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/auth/coach");
  if ((await getProfile(user.id))?.role !== "coach") redirect("/dashboard/client");
  const [{ seance }, program, templates, scheduleBlocks, gyms, rhythm] = await Promise.all([
    searchParams,
    // Ses propres notes de conception, et les jours du modèle (sans les décalages de la semaine).
    getActiveProgram(user.id, { includeCoachNotes: true, raw: true }),
    getCoachProgramTemplates(user.id),
    getScheduleBlocks(user.id),
    getTrainingGyms(user.id),
    getSessionRhythm(user.id),
  ]);
  return (
    <ProgramBuilder
      mode="self"
      simple
      clientId={user.id}
      clientName="moi"
      program={program}
      gyms={gyms}
      templates={templates}
      presets={PRESET_PROGRAMS.map((p) => ({ id: p.id, name: p.name, input: p.input }))}
      scheduleBlocks={scheduleBlocks}
      rhythm={rhythm}
      startDay={Number(seance) || 0}
      saveProgram={saveOwnCoachProgram}
      saveAsTemplate={saveCurrentProgramAsTemplate}
      removeProgram={removeOwnCoachProgram}
      programHref="/dashboard/coach/moi/programme"
    />
  );
}
