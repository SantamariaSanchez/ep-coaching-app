import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser } from "@/utils/auth";
import { loadPerformance } from "@/lib/performance-server";
import PerformanceHub from "@/components/performance/PerformanceHub";

export const dynamic = "force-dynamic";

// Performances par discipline (course, Hyrox, CrossFit, force, rééducation,
// santé) : seulement celles que la personne a choisies dans Mon appli.
export default async function ClientPerformancesPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/auth/client");
  const perf = await loadPerformance(user.id);
  return (
    <div className="page-transition" style={{ maxWidth: 720, margin: "0 auto", padding: "20px 16px 96px" }}>
      <h1 className="ep-page-title" style={{ marginBottom: 20 }}>{t("Performances")}</h1>
      <PerformanceHub disciplines={perf.disciplines} entries={perf.entries} bodyweightKg={perf.bodyweightKg} isWoman={perf.isWoman} isMan={perf.isMan} currentPractices={perf.practices} logbook={perf.logbook} />
    </div>
  );
}
