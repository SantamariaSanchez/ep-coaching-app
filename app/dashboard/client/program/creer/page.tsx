import { redirect } from "next/navigation";
import { getProfile, getUser } from "@/utils/auth";
import { getAccessType } from "@/utils/auth-client";
import { getActiveProgram } from "@/utils/programs";
import { getScheduleBlocks } from "@/utils/agenda";
import { getTrainingGyms } from "@/utils/training-gyms";
import { getClientIntake } from "@/utils/client-intake";
import { getMemberPreferences } from "@/utils/member-preferences";
import { getSessionRhythm } from "@/utils/session-rhythm";
import { getAppSetup } from "@/lib/app-setup-server";
import { priorityMusclesFrom } from "@/lib/onboarding-map";
import { levelFromExperience } from "@/lib/plan-generator";
import { PRESET_PROGRAMS, recommendPreset } from "@/lib/preset-programs";
import { trainingStyleFromPractices } from "@/lib/training-styles";
import { equipmentFilterFor, exerciseFeasible } from "@/lib/gym-equipment";
import { placeFrom } from "@/lib/exercise-view";
import { movementOf } from "@/lib/exercise-catalogue";
import ProgramBuilder from "@/components/program-builder/ProgramBuilder";
import { removeOwnProgram, saveOwnProgram } from "../actions";

export const dynamic = "force-dynamic";

// L'espace plein écran où une personne sans coach crée son programme.
export default async function CreerMonProgrammePage({ searchParams }: { searchParams: Promise<{ seance?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/moi/programme/creer");
  if (getAccessType(profile) !== "membre_gratuit") redirect("/dashboard/client/program");
  const [{ seance }, program, scheduleBlocks, gyms, intake, prefs, setup, rhythm] = await Promise.all([
    searchParams,
    getActiveProgram(user.id, { raw: true }),
    getScheduleBlocks(user.id),
    getTrainingGyms(user.id),
    getClientIntake(user.id),
    getMemberPreferences(user.id),
    getAppSetup(user.id),
    getSessionRhythm(user.id),
  ]);
  const practices = Array.isArray(setup.answers?.pratique) ? (setup.answers.pratique as string[]) : [];
  // Le programme conseillé d'après son arrivée passe en tête.
  const best = recommendPreset(prefs, trainingStyleFromPractices(practices), intake?.training_access)?.preset;
  // Chez soi, seulement ce qui se fait chez soi.
  const here = equipmentFilterFor(gyms[0] ?? placeFrom(intake?.training_access));
  const doable = PRESET_PROGRAMS.filter((p) => p.id !== best?.id && p.input.days.every((d) => d.exercises.every((e) => exerciseFeasible({ name: e.name, equipment: movementOf(e.name)?.equipment ?? null }, here))));
  const presets = best ? [best, ...doable] : doable;
  return (
    <ProgramBuilder
      mode="self"
      simple
      clientId={user.id}
      clientName="moi"
      program={program}
      intake={intake}
      priorityMuscles={priorityMusclesFrom(setup.answers)}
      experienceLevel={levelFromExperience(prefs?.experience_level)}
      gyms={gyms}
      presets={presets.map((p) => ({ id: p.id, name: p.name, input: p.input }))}
      scheduleBlocks={scheduleBlocks}
      rhythm={rhythm}
      startDay={Number(seance) || 0}
      saveProgram={saveOwnProgram}
      removeProgram={removeOwnProgram}
      programHref="/dashboard/client/program"
    />
  );
}
