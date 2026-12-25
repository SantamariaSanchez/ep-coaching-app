import { redirect } from "next/navigation";
import { getUser, getProfile, getAccessType } from "@/utils/auth";
import { createServerSupabase } from "@/lib/supabase-server";
import { loadRoadmapPageData } from "@/utils/phase-pilot";
import { todayInParis } from "@/lib/dates";
import { getT } from "@/lib/i18n-server";
import RoadmapSpace from "@/components/roadmap/RoadmapSpace";
import EngagementProgressCard from "@/components/client/EngagementProgress";
import { getEngagementProgress } from "@/lib/engagement-server";

// En autonomie, elle la construit elle-même ; suivie, elle la lit.
export default async function ClientRoadmapPage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach/moi/roadmap");

  const isFree = getAccessType(profile) === "membre_gratuit";
  const [t, data, engagement] = await Promise.all([
    getT(),
    createServerSupabase().then((db) => loadRoadmapPageData(db, user.id, "self")),
    isFree ? null : getEngagementProgress(user.id),
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Ma road map")}</h1>
      <RoadmapSpace ownerId={user.id} today={todayInParis()} data={data} canEdit={isFree} base={{ bilan: "/dashboard/client/bilan", weight: "/dashboard/client/progress" }} />
      {engagement?.status === "active" && <div style={{ marginTop: 24 }}><EngagementProgressCard progress={engagement} /></div>}
    </div>
  );
}
