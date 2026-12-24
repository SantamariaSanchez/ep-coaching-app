import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile, isSubscribed } from "@/utils/auth";
import { getScienceStudies, getScienceCounts } from "@/utils/science";
import { getTotalPoints } from "@/lib/gamification";
import { hasUnlocked } from "@/lib/gamification-types";
import { FlaskConical } from "lucide-react";
import ScienceSubNav from "@/components/science/ScienceSubNav";
import StudiesView from "@/components/science/StudiesView";
import { createStudy, updateStudy, deleteStudy, joinStudy, leaveStudy } from "@/app/dashboard/client/science/actions";

export const dynamic = "force-dynamic";

export default async function ClientScienceEtudesPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/science/etudes");

  const [studies, points, counts] = await Promise.all([
    getScienceStudies(profile?.coach_id ?? "", user.id),
    getTotalPoints(user.id),
    getScienceCounts(profile?.coach_id ?? ""),
  ]);
  const participationUnlocked = hasUnlocked("study_participation", points, isSubscribed(profile));

  return (
    <div className="px-6 py-8 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <div className="mb-2">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
          {t("Contenu")}
        </p>
        <h1 className="text-3xl font-semibold uppercase tracking-tight flex items-center gap-3">
          <FlaskConical size={26} className="text-(--ep-accent)" strokeWidth={1.8} />
          {t("Science")}
        </h1>
      </div>

      <ScienceSubNav base="/dashboard/client/science" counts={counts} />

      <StudiesView
        studies={studies}
        isCoach={false}
        participationUnlocked={participationUnlocked}
        createStudy={createStudy}
        updateStudy={updateStudy}
        deleteStudy={deleteStudy}
        joinStudy={joinStudy}
        leaveStudy={leaveStudy}
      />
    </div>
  );
}
