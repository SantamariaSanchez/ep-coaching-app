import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getAccessType } from "@/utils/auth-client";
import { getActiveProgram } from "@/utils/programs";
import { getClientCorrections } from "@/utils/corrections";
import ClientCorrectionsSection from "@/components/ui/ClientCorrectionsSection";
import ProgramWeekView from "@/components/ui/ProgramWeekView";
import { getProgramWeekContext } from "@/utils/program-week";
import { getProgramFit, getProgramPain } from "@/utils/program-fit";
import ProgramFitCard from "@/components/ui/ProgramFitCard";
import ProgramChanges from "@/components/ui/ProgramChanges";
import ProgramPainCard from "@/components/ui/ProgramPainCard";
import Link from "next/link";
import Pic from "@/components/ui/Pic";
import PageLinks from "@/components/ui/PageLinks";

const SESSION_BASE_PATH = "/dashboard/client/logbook";

export default async function ClientProgramPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const [profile, program, corrections] = await Promise.all([
    getProfile(user.id),
    getActiveProgram(user.id),
    getClientCorrections(user.id),
  ]);

  // Retombait sur le dashboard générique au lieu de son propre programme
  // (app/dashboard/coach/moi/programme existe déjà) — même trou trouvé sur
  // plusieurs pages client en auditant public/manifest.json.
  if (profile?.role === "coach") redirect("/dashboard/coach/moi/programme");

  const hasProgram = !!program && program.days.length > 0;
  // Salle, créneaux d'agenda, matériel, séances faites cette semaine.
  const weekCtx = hasProgram ? await getProgramWeekContext(user.id, program) : null;
  const fit = hasProgram ? await getProgramFit(user.id, program) : null;

  // Espace gratuit — programmes prédéfinis au choix, ou création d'un
  // programme sur mesure de zéro via ProgramFromScratchSection.
  // getAccessType() est la seule source de vérité du statut (voir
  // utils/auth-client.ts) : le coach est déjà redirigé juste au-dessus.
  if (getAccessType(profile) === "membre_gratuit") {
    const pain = hasProgram ? await getProgramPain(user.id, program) : null;
    return (
      <div className="px-4 pt-5 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
        {program && weekCtx ? (
          <>
            <ProgramWeekView
              program={program}
              ctx={weekCtx}
              sessionBasePath={SESSION_BASE_PATH}
              gymsHref="/dashboard/client/exercises?tab=mine"
              agendaHref="/dashboard/client/agenda"
              canMove
              editHref="/dashboard/client/program/creer"
              eyebrow={t("Training")}
              topCard={<><ProgramFitCard program={program} fit={fit} own editHref="/dashboard/client/program/creer" answersHref="/dashboard/client/science?q=flemme-ou-fatigue" gazeHref="/dashboard/client/science?q=regard" />{pain && <ProgramPainCard program={program} zones={pain.zones} beforeId={pain.beforeId} />}</>}
            />
          </>
        ) : (
          <div className="ep-empty"><Pic name="haltere" size={140} /><Link href="/dashboard/client/program/creer" className="ep-btn-primary">{t("Créer mon programme")}</Link></div>
        )}
      </div>
    );
  }

  return (
    <div className="page-transition px-4 pt-5 pb-24 md:pb-8 max-w-2xl lg:max-w-4xl mx-auto">
      <h1 className="sr-only">{t("Programme")}</h1>
      <PageLinks links={[{ kind: "logbook", label: "Logbook", href: "/dashboard/client/logbook" }, { kind: "performances", label: "Performances", href: "/dashboard/client/performances" }]} />

      {!program || !weekCtx ? (
        <div className="ep-empty"><Pic name="haltere" size={140} /><Link href={SESSION_BASE_PATH} className="ep-btn-primary">{t("Séance libre")}</Link></div>
      ) : (
        <>
          {/* Refonte 2026-10-20 : semaine en un coup d'œil, séance du jour en
              héros (jour, heure, salle, matériel, exos, dernière perf et
              objectif), séries par muscle, voir components/ui/ProgramWeekView. */}
          <ProgramChanges program={program} />
          <ProgramWeekView
            program={program}
            ctx={weekCtx}
            sessionBasePath={SESSION_BASE_PATH}
            gymsHref="/dashboard/client/exercises?tab=mine"
            agendaHref="/dashboard/client/agenda"
            canMove
            eyebrow={t("Entraînement")}
            topCard={<ProgramFitCard program={program} fit={fit} own={false} messagesHref="/dashboard/client/messages" gazeHref="/dashboard/client/science?q=regard" />}
          />
        </>
      )}

      {/* Corrections & Questions */}
      <ClientCorrectionsSection corrections={corrections} />
    </div>
  );
}
