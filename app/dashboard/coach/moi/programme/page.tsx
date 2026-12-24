import { getT } from "@/lib/i18n-server";
import { getTrainingGyms } from "@/utils/training-gyms";
export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase-server";
import { getActiveProgram } from "@/utils/programs";
import { getCoachProgramTemplates } from "@/utils/program-templates";
import { getScheduleBlocks } from "@/utils/agenda";
import { saveCurrentProgramAsTemplate } from "@/app/dashboard/coach/clients/[id]/program/actions";
import ProgramBuilder from "@/components/program-builder/ProgramBuilder";
import ProgramWeekView from "@/components/ui/ProgramWeekView";
import CollapsibleSection from "@/components/ui/CollapsibleSection";
import { getProgramWeekContext } from "@/utils/program-week";
import { saveOwnCoachProgram } from "./actions";
import { getProgramFit } from "@/utils/program-fit";
import ProgramFitCard from "@/components/ui/ProgramFitCard";
import PageLinks from "@/components/ui/PageLinks";

export default async function CoachMonProgrammePage() {
  const t = await getT();
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/coach");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "coach") redirect("/dashboard/client");

  const [program, templates, scheduleBlocks] = await Promise.all([
    // Le coach est ici sur son propre programme : ses notes de conception
    // sont les siennes, aucune raison de les masquer.
    getActiveProgram(user.id, { includeCoachNotes: true }),
    getCoachProgramTemplates(user.id),
    getScheduleBlocks(user.id),
  ]);
  const weekCtx = program && program.days.length > 0 ? await getProgramWeekContext(user.id, program) : null;

  const fit = program && program.days.length > 0 ? await getProgramFit(user.id, program) : null;

  const hasProgram = !!program && program.days.length > 0;
  const builder = (
    <ProgramBuilder
      mode="self"
      simple
      clientId={user.id}
      clientName="moi"
      program={program}
      gyms={await getTrainingGyms(user.id)}
      saveProgram={saveOwnCoachProgram}
      templates={templates}
      saveAsTemplate={saveCurrentProgramAsTemplate}
      scheduleBlocks={scheduleBlocks}
      programHref="/dashboard/coach/moi/programme"
    />
  );

  return (
    <div className="px-4 pt-5 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <PageLinks links={[{ kind: "logbook", label: "Logbook", href: "/dashboard/coach/moi/logbook" }, { kind: "performances", label: "Performances", href: "/dashboard/coach/moi/performances" }]} />
      {/* Refonte 2026-10-20 (retour direct : « qu'on voie bien le jour,
          l'heure, les accessoires, quelle salle et quels exos ») : même vue
          que le client, voir components/ui/ProgramWeekView (séries par muscle
          incluses). Édition repliée en bas. */}
      {program && weekCtx ? (
        <ProgramWeekView
          program={program}
          ctx={weekCtx}
          sessionBasePath="/dashboard/coach/moi/logbook"
          gymsHref="/dashboard/coach/exercises?tab=mine"
          agendaHref="/dashboard/coach/moi/agenda"
          canMove
          eyebrow={t("Mon entraînement")}
          topCard={<ProgramFitCard program={program} fit={fit} own />}
        />
      ) : (
        <h1 className="ep-title-xl" style={{ marginBottom: 24 }}>{t("Ton programme")}</h1>
      )}

      {hasProgram ? <div className="mt-6"><CollapsibleSection plain title={t("Modifier mon programme")}>{builder}</CollapsibleSection></div> : builder}
    </div>
  );
}
