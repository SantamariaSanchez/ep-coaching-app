import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getAppSetup } from "@/lib/app-setup-server";
import { defaultAnswers } from "@/lib/app-setup-defaults";
import { getClientIntake } from "@/utils/client-intake";
import AppSetupList from "@/components/setup/AppSetupList";
import TrackingLevelPicker from "@/components/tracking/TrackingLevelPicker";
import { getTrackingProfile } from "@/lib/tracking-profile-server";
import { setTrackingLevelAction } from "@/app/actions/tracking";

export const dynamic = "force-dynamic";

// "Mon appli" côté membre / client : ce qu'il veut suivre, rien de plus.
export default async function ClientAppSetupPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/mon-appli");
  const [setup, intake, coachSetup, tracking] = await Promise.all([
    getAppSetup(user.id),
    getClientIntake(user.id),
    profile?.coach_id ? getAppSetup(profile.coach_id) : Promise.resolve(null),
    getTrackingProfile(user.id),
  ]);
  const coachNiches = Array.isArray(coachSetup?.answers?.niches) ? (coachSetup.answers.niches as string[]) : [];
  const initial = defaultAnswers(setup, { role: "client", gender: intake?.gender, trainingAccess: intake?.training_access, coachNiches });
  return (
    <div className="page-transition ep-page-medium ep-stack px-4 py-4">
      <h1 className="sr-only">{t("Mon appli")}</h1>
      <div style={{ marginBottom: 14 }}>
        <TrackingLevelPicker level={tracking.level} source={tracking.source} suggestion={tracking.suggestion} onPick={setTrackingLevelAction} />
      </div>
      <AppSetupList role="client" initialAnswers={initial} isMan={intake?.gender === "Homme"} />
    </div>
  );
}
