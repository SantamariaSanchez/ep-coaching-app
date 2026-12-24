import { getT } from "@/lib/i18n-server";
import { getTrainingGyms } from "@/utils/training-gyms";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getAccessType } from "@/utils/auth-client";
import { getActiveProgram } from "@/utils/programs";
import { getClientCorrections } from "@/utils/corrections";
import ClientCorrectionsSection from "@/components/ui/ClientCorrectionsSection";
import ProgramPresetSelector from "@/components/ui/ProgramPresetSelector";
import ProgramBuilder from "@/components/program-builder/ProgramBuilder";
import { levelFromExperience } from "@/lib/plan-generator";
import ProgramWeekView from "@/components/ui/ProgramWeekView";
import { getProgramWeekContext } from "@/utils/program-week";
import { getProgramFit } from "@/utils/program-fit";
import ProgramFitCard from "@/components/ui/ProgramFitCard";
import CollapsibleSection from "@/components/ui/CollapsibleSection";
import { getMemberPreferences } from "@/utils/member-preferences";
import { recommendPreset } from "@/lib/preset-programs";
import { getAppSetup } from "@/lib/app-setup-server";
import { trainingStyleFromPractices } from "@/lib/training-styles";
import { saveOwnProgram } from "./actions";
import Link from "next/link";
import { Dumbbell, Play, MessageCircle } from "lucide-react";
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
    // Programme conseillé d'après le quiz d'onboarding, mis en avant et
    // présélectionné dans la liste (voir recommendPreset).
    const setup = await getAppSetup(user.id);
    const practices = Array.isArray(setup.answers?.pratique) ? (setup.answers.pratique as string[]) : [];
    const prefs = await getMemberPreferences(user.id);
    const recommendation = recommendPreset(prefs, trainingStyleFromPractices(practices));
    const presets = <ProgramPresetSelector clientId={user.id} currentProgramName={program?.name ?? null} saveProgram={saveOwnProgram} recommendation={recommendation} />;
    const builder = (
      <ProgramBuilder
        mode="self"
        simple
        clientId={user.id}
        clientName="moi"
        program={program}
        experienceLevel={levelFromExperience(prefs?.experience_level)}
        gyms={await getTrainingGyms(user.id)}
        saveProgram={saveOwnProgram}
        programHref="/dashboard/client/program"
      />
    );
    return (
      <div className="px-4 pt-5 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
        {/* Refonte 2026-10-20 (retour direct : jour, heure, salle, matériel,
            exos, sans longueur inutile) : voir components/ui/ProgramWeekView.
            Séries par muscle dans la vue, plus de jauges MEV/MRV. */}
        {program && weekCtx ? (
          <>
            <ProgramWeekView
              program={program}
              ctx={weekCtx}
              sessionBasePath={SESSION_BASE_PATH}
              gymsHref="/dashboard/client/exercises?tab=mine"
              agendaHref="/dashboard/client/agenda"
              canMove
              eyebrow={t("Training")}
              topCard={<ProgramFitCard program={program} fit={fit} own />}
            />
          </>
        ) : (
          <h1 className="ep-title-xl" style={{ marginBottom: 24 }}>{t("Ton programme")}</h1>
        )}

        {/* Retour direct 2026-09-01 : "dans programme c'est encore tout la
            création alors que la prog est déjà créée, faut montrer la prog
            quoi" — la création/changement de programme reste disponible,
            mais repliée par défaut dès qu'un programme existe déjà. Ouverte
            d'office seulement s'il n'y a encore rien à montrer. */}
        {hasProgram ? (
          <div className="mt-6">
            <CollapsibleSection plain title={t("Modifier mon programme")}>{builder}</CollapsibleSection>
            <CollapsibleSection plain title={t("Choisir un programme tout prêt")}>{presets}</CollapsibleSection>
          </div>
        ) : (
          <>
            {builder}
            <div className="mt-8"><CollapsibleSection plain title={t("Choisir un programme tout prêt")}>{presets}</CollapsibleSection></div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="page-transition px-4 pt-5 pb-24 md:pb-8 max-w-2xl lg:max-w-4xl mx-auto">
      <h1 className="ep-title-xl" style={{ marginBottom: 20 }}>{t("Programme")}</h1>
      <PageLinks links={[{ kind: "logbook", label: "Logbook", href: "/dashboard/client/logbook" }, { kind: "performances", label: "Performances", href: "/dashboard/client/performances" }]} />
      {(!program || !weekCtx) && (
        <h1 className="sr-only">{t("Mon programme")}</h1>
      )}

      {!program || !weekCtx ? (
        <div style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "60px 20px",
          textAlign: "center",
          gap: 12,
        }}>
          <div style={{
            width: 56,
            height: 56,
            borderRadius: 18,
            background: "rgba(var(--ep-line-rgb),0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}>
            <Dumbbell size={22} style={{ color: "var(--ep-muted)" }} strokeWidth={1.5} />
          </div>
          <p style={{ fontSize: 13, fontWeight: 600, color: "var(--ep-muted)", margin: 0 }}>
            {t("Aucun programme disponible")}
          </p>
          <p style={{ fontSize: 11, color: "var(--ep-muted)", margin: 0, maxWidth: 320, lineHeight: 1.5 }}>
            {t("Ton coach prépare ton programme. En attendant, note une séance libre : tes charges sont gardées.")}
          </p>
          {/* Cet écran était un cul-de-sac (aucune action possible) : les
              deux gestes utiles en attendant le programme, à un tap. */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 8 }}>
            <Link
              href={SESSION_BASE_PATH}
              className="inline-flex items-center gap-2 rounded-xl bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent) text-[11px] font-semibold uppercase tracking-widest px-4 py-2.5 transition-colors"
            >
              <Play size={12} fill="currentColor" />{" "}{t("Séance libre")}
            </Link>
            <Link
              href="/dashboard/client/messages"
              className="inline-flex items-center gap-2 rounded-xl border border-(--ep-line)/40 hover:border-(--ep-accent)/60 text-(--ep-ink)/80 text-[11px] font-semibold uppercase tracking-widest px-4 py-2.5 transition-colors"
            >
              <MessageCircle size={12} />{" "}{t("Écrire à mon coach")}
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Refonte 2026-10-20 : semaine en un coup d'œil, séance du jour en
              héros (jour, heure, salle, matériel, exos, dernière perf et
              objectif), séries par muscle, voir components/ui/ProgramWeekView. */}
          <ProgramWeekView
            program={program}
            ctx={weekCtx}
            sessionBasePath={SESSION_BASE_PATH}
            gymsHref="/dashboard/client/exercises?tab=mine"
            agendaHref="/dashboard/client/agenda"
            canMove
            eyebrow={t("Entraînement")}
            topCard={<ProgramFitCard program={program} fit={fit} own={false} messagesHref="/dashboard/client/messages" />}
          />
        </>
      )}

      {/* Corrections & Questions */}
      <ClientCorrectionsSection corrections={corrections} />
    </div>
  );
}
