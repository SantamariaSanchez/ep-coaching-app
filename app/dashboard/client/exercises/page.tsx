import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getExerciseLibrary } from "@/utils/exercise-library";
import { getClientIntake } from "@/utils/client-intake";
import { getClientPersonalRecords } from "@/utils/sessions";
import { getTrainingGyms } from "@/utils/training-gyms";
import { bestByMovement, placeFrom } from "@/lib/exercise-view";
import ExerciseList from "@/components/exercises/ExerciseList";
import ExercisesHub from "@/components/exercises/ExercisesHub";
import TrainingGymsManager from "@/components/gyms/TrainingGymsManager";
import { archiveExercise, createExercise, updateExercise } from "./actions";

export const dynamic = "force-dynamic";

export default async function ClientExercisesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/exercises");

  const [{ tab }, exercises, intake, gyms, records] = await Promise.all([
    searchParams,
    getExerciseLibrary(),
    getClientIntake(user.id),
    getTrainingGyms(user.id),
    getClientPersonalRecords(user.id),
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <div className="ep-page-head"><h1 className="ep-page-title">{t("Exercices")}</h1></div>
      <ExercisesHub
        start={tab === "mine" || tab === "gyms" ? "gyms" : "list"}
        list={<ExerciseList exercises={exercises} gyms={gyms} place={placeFrom(intake?.training_access)} bests={bestByMovement(records)} isCoach={false} canEditAll={false} userId={user.id} actions={{ create: createExercise, update: updateExercise, archive: archiveExercise }} />}
        gyms={<TrainingGymsManager ownerId={user.id} gyms={gyms} suggest={intake?.gym_name ?? undefined} />}
      />
    </div>
  );
}
