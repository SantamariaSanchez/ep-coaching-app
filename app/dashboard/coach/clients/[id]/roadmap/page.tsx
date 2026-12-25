import { redirect, notFound } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { requireOwnClient } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { loadRoadmapPageData } from "@/utils/phase-pilot";
import { todayInParis } from "@/lib/dates";
import { getT } from "@/lib/i18n-server";
import BackLink from "@/components/ui/BackLink";
import RoadmapSpace from "@/components/roadmap/RoadmapSpace";

export default async function ClientRoadmapForCoachPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client");
  const guard = await requireOwnClient(id);
  if (!guard.ok) notFound();

  // Client admin UNIQUEMENT après requireOwnClient : le coach ne lit que sa cliente.
  const [t, client, data] = await Promise.all([getT(), getProfile(id), loadRoadmapPageData(createAdminClient(), id, "coach")]);
  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <BackLink fallback={`/dashboard/coach/clients/${id}`} label={client?.full_name || t("Client")} />
      <h1 className="sr-only">{t("Sa road map")}</h1>
      <RoadmapSpace ownerId={id} today={todayInParis()} data={data} canEdit base={null} />
    </div>
  );
}
