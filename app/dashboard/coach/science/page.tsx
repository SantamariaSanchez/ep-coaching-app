import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n-server";
import { getUser, getProfile } from "@/utils/auth";
import { getScienceArticles } from "@/utils/science";
import LibraryView from "@/components/science/LibraryView";

export const dynamic = "force-dynamic";

export default async function CoachSciencePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client/science");
  const [t, articles, { q }] = await Promise.all([getT(), getScienceArticles(), searchParams]);
  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Études")}</h1>
      <LibraryView articles={articles} canCurate={profile?.is_platform_owner === true} query={typeof q === "string" ? q.slice(0, 120) : ""} />
    </div>
  );
}
