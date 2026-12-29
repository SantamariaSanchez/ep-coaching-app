import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getAppSetup } from "@/lib/app-setup-server";
import { coachPlatforms } from "@/lib/app-setup";
import { getCoachScripts } from "@/lib/coach-ideation";
import { listBin } from "@/lib/script-bin";
import { cleanStudio } from "@/lib/studio-cats";
import { getNotes } from "@/lib/notes";
import { getBusinessCanvas } from "@/lib/coach-business-canvas";
import { getRealLeadsByScriptId, getLeadMagnetSlugByScriptId, getTrackedLeadsByScriptId, getDmLinkByScriptId } from "@/lib/content-leads-tracking";
import IdeationHub from "@/components/coach/IdeationHub";
import { getClientVoice } from "@/lib/client-voice-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { startOfTodayInParis } from "@/lib/dates";
import { countByPlatform } from "@/lib/written-content";
import { cleanProductionTime, targetsFromAnswers } from "@/lib/content-targets";
import { REEL_CAPTION_INTRO } from "@/lib/reel-caption";
import { APP_URL } from "@/lib/app-url";

// Studio de contenu du coach : scripts, posts écrits, notes et générateur.
// Voir components/coach/IdeationHub.tsx.
export default async function CoachStudioPage({
  searchParams,
}: {
  searchParams: Promise<{ onglet?: string; script?: string }>;
}) {
  // Liens profonds (recherche globale, voir CommandPalette.tsx) : ouvre le
  // bon onglet et met en avant le script trouvé.
  const { onglet, script: focusScriptId } = await searchParams;
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (!profile || profile.role === "client") redirect("/dashboard/client");

  const [{ notes, tags: noteTags }, scripts, canvas, appSetup, voice, bin] = await Promise.all([
    getNotes(user.id),
    getCoachScripts(user.id),
    // Personnalisation de l'onglet Prompts (retour direct 2026-09-10) : le
    // Business Model Canvas du coach (déjà rempli dans "Développer mon
    // business" pour qui l'a fait) sert de contexte auto-injecté devant
    // chaque prompt copié, voir IdeationScripts.tsx/buildCoachContext.
    getBusinessCanvas(user.id),
    getAppSetup(user.id),
    // « Ce que tes clientes te demandent » (lib/client-voice.ts). Best-effort :
    // en cas de panne, le bouton s'affiche sans thème.
    getClientVoice(user.id, !!profile.is_platform_owner, 30).catch(() => ({ themes: [], total: 0, days: 30, reasons: [] })),
    listBin(createAdminClient(), user.id).catch(() => []),
  ]);
  // Objectifs du jour : ce qui est déjà parti aujourd'hui (journal rempli
  // par publishScript). Lecture best-effort : sans elle, les compteurs
  // partent de zéro, rien d'autre ne casse.
  const publishedToday = await createAdminClient()
    .from("content_published_log")
    .select("platform")
    .eq("coach_id", user.id)
    .gte("published_at", startOfTodayInParis().toISOString())
    .then((r) => countByPlatform((r.data ?? []) as { platform: string | null }[]), () => ({}));
  // Le texte intégral des guides (générateur de prompts SocialGenerator,
  // ≈1,6 Mo pour 482 guides publiés) n'est plus chargé ici — voir
  // fetchGuidesForGenerator dans actions.ts, appelé à la demande par
  // SocialGenerator.tsx seulement quand son onglet est réellement ouvert.
  // Retour direct 2026-09-18 : "j'ai mis 30s pour aller sur le prompteur",
  // cette page transportait ce poids sur CHAQUE visite de Studio.
  // Dépend de `scripts` (résout leur source_reference), donc après le
  // Promise.all ci-dessus plutôt que dans le même lot.
  // Lien suivi par script + leads qu'il a réellement amenés (voir
  // lib/lead-origin.ts) : l'attribution exacte, à côté de l'estimation par numéro.
  const [realLeadsByScriptId, leadSlugByScriptId, trackedLeadsByScriptId, dmLinkByScriptId] = await Promise.all([
    getRealLeadsByScriptId(scripts),
    getLeadMagnetSlugByScriptId(scripts),
    getTrackedLeadsByScriptId(scripts.map((s) => s.id)),
    getDmLinkByScriptId(scripts, APP_URL),
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "14px 16px 110px" }}>
      <IdeationHub
        notes={notes}
        voice={{ themes: voice.themes, total: voice.total, days: voice.days, reasons: voice.reasons }}
        noteTags={noteTags}
        initialScripts={scripts}
        canvas={canvas}
        realLeadsByScriptId={realLeadsByScriptId}
        leadTracking={{ slugByScriptId: leadSlugByScriptId, trackedByScriptId: trackedLeadsByScriptId, dmLinkByScriptId }}
        captionIntro={profile.is_platform_owner ? REEL_CAPTION_INTRO : null}
        platforms={appSetup.completed ? coachPlatforms(appSetup) : undefined}
        montageProcesses={(appSetup.answers.montage_processes as Record<string, string> | undefined) ?? {}}
        studio={cleanStudio(appSetup.answers.studio)}
        bin={bin}
        initialTab={onglet}
        focusScriptId={focusScriptId}
        publishedToday={publishedToday}
        contentTargets={targetsFromAnswers(appSetup.answers)}
        productionTime={cleanProductionTime(appSetup.answers.production_time)}
      />
    </div>
  );
}
