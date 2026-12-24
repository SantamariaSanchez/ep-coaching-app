import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n-server";
import { getUser, getProfile } from "@/utils/auth";
import { getAllLeads, type Lead } from "@/utils/leads";
import { getMySalesCalls } from "@/lib/sales-calls";
import { isNextActionDue, isOpenLead } from "@/lib/lead-next-action";
import { getLeadPipeline } from "@/lib/lead-pipeline-store";
import { stageLabel } from "@/lib/lead-pipeline";
import { todayInParis } from "@/lib/dates";
import { getAppSetup } from "@/lib/app-setup-server";
import { cleanBook } from "@/lib/script-book";
import SalesCallTabs from "@/components/coach/SalesCallTabs";
import type { SettingLead } from "@/components/coach/SettingBoard";

// Setting, appels, closing. Les appels sont ceux du coach (RLS) ; les leads
// sont une donnée de la plateforme : seul son propriétaire les voit.
export default async function SalesCallsPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (profile?.role !== "coach") redirect("/dashboard/client");
  const owner = !!profile.is_platform_owner;
  const [calls, leads, pipeline, setup] = await Promise.all([getMySalesCalls(), owner ? getAllLeads() : Promise.resolve([] as Lead[]), getLeadPipeline(user.id), getAppSetup(user.id)]);

  const today = todayInParis();
  const seen = new Set<string>();
  const setting: SettingLead[] = leads
    .filter((l) => {
      const who = (l.email ?? l.phone ?? l.id).toLowerCase();
      if (!isOpenLead(l) || seen.has(who)) return false;
      seen.add(who);
      return true;
    })
    .map((l) => {
      const name = l.email?.split("@")[0] ?? l.phone ?? t("Sans nom");
      const due = (l.status ?? "nouveau") === "nouveau" || isNextActionDue(l, today);
      return { id: l.id, name, firstName: null, status: l.status ?? "nouveau", due, line: l.next_action?.trim() || t(stageLabel(pipeline, l.status)) };
    })
    .sort((a, b) => Number(b.due) - Number(a.due))
    .slice(0, 30);

  return (
    <div className="ep-page-medium ep-stack px-4 py-4">
      <h1 className="sr-only">{t("Ventes")}</h1>
      <SalesCallTabs calls={calls} leads={setting} book={cleanBook(setup.answers.script_book)} />
    </div>
  );
}
