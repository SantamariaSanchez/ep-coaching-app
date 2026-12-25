import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { createServerSupabase } from "@/lib/supabase-server";
import { loadRoadmapPageData } from "@/utils/phase-pilot";
import { todayInParis } from "@/lib/dates";
import { getT } from "@/lib/i18n-server";
import RoadmapSpace from "@/components/roadmap/RoadmapSpace";

export default async function CoachRoadmapPage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role !== "coach") redirect("/dashboard/client");

  const [t, data] = await Promise.all([getT(), createServerSupabase().then((db) => loadRoadmapPageData(db, user.id, "self"))]);
  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Ma road map")}</h1>
      <RoadmapSpace ownerId={user.id} today={todayInParis()} data={data} canEdit base={{ bilan: "/dashboard/coach/moi/bilan", weight: "/dashboard/coach/moi/progression" }} />
    </div>
  );
}
