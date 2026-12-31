import { getT } from "@/lib/i18n-server";
export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase-server";
import { getActiveProgram } from "@/utils/programs";
import ProgramWeekView from "@/components/ui/ProgramWeekView";
import { getProgramWeekContext } from "@/utils/program-week";
import { getProgramFit } from "@/utils/program-fit";
import ProgramFitCard from "@/components/ui/ProgramFitCard";
import Link from "next/link";
import Pic from "@/components/ui/Pic";
import PageLinks from "@/components/ui/PageLinks";

export default async function CoachMonProgrammePage() {
  const t = await getT();
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/coach");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "coach") redirect("/dashboard/client");

  const program = await getActiveProgram(user.id);
  const weekCtx = program && program.days.length > 0 ? await getProgramWeekContext(user.id, program) : null;

  const fit = program && program.days.length > 0 ? await getProgramFit(user.id, program) : null;

  return (
    <div className="px-4 pt-5 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <PageLinks links={[{ kind: "logbook", label: "Logbook", href: "/dashboard/coach/moi/logbook" }, { kind: "performances", label: "Performances", href: "/dashboard/coach/moi/performances" }]} />
      {program && weekCtx ? (
        <ProgramWeekView
          program={program}
          ctx={weekCtx}
          sessionBasePath="/dashboard/coach/moi/logbook"
          gymsHref="/dashboard/coach/exercises?tab=mine"
          agendaHref="/dashboard/coach/moi/agenda"
          canMove
          editHref="/dashboard/coach/moi/programme/creer"
          eyebrow={t("Mon entraînement")}
          topCard={<ProgramFitCard program={program} fit={fit} own editHref="/dashboard/coach/moi/programme/creer" />}
        />
      ) : (
        <div className="ep-empty"><Pic name="haltere" size={140} /><Link href="/dashboard/coach/moi/programme/creer" className="ep-btn-primary">{t("Créer mon programme")}</Link></div>
      )}
    </div>
  );
}
