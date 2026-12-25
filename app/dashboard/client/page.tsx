import { awayUntil } from "@/lib/away";
import { getLocale } from "@/lib/i18n-server";
import { getAppSetup } from "@/lib/app-setup-server";
import { isOn, showsCycle } from "@/lib/app-setup";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getAccessType } from "@/utils/auth-client";
import { getThisWeekCheckin, getWeekStart } from "@/utils/checkins";
import { createServerSupabase } from "@/lib/supabase-server";
import { getLatestCoachNote } from "@/utils/notes";
import { getClientIntake, intakeComplete } from "@/utils/client-intake";
import { getPeriodLogs } from "@/utils/period-tracking";
import { getTrialDaysLeft } from "@/utils/coaching-trial";
import { getMemberPreferences } from "@/utils/member-preferences";
import { derivePersonalization } from "@/lib/personalization";
import { isMaternity } from "@/lib/maternity";
import { getOnboardingChecklist } from "@/lib/onboarding-checklist";
import { getFirstMonth } from "@/lib/first-month-server";
import { PushPermission } from "@/components/messaging/PushPermission";
import { getClientActivityStreak } from "@/lib/client-activity";
import { getClientHomeDay } from "@/utils/client-home";
import { weeksSince } from "@/lib/client-home";
import { parisDateOf, todayInParis } from "@/lib/dates";
import { getHomeQuickData } from "@/lib/tracking-home-server";
import { upsertDailyLog } from "@/app/dashboard/client/bilan/actions";
import { Suspense } from "react";
import { CoachedHome, HomeFlame, WelcomeGuide } from "@/components/client/home/ClientHome";
import { shouldAskFeedback } from "@/lib/app-feedback";

// Le rendu de l'accueil vit dans components/client/home/ClientHome.tsx
// (partagé avec l'aperçu « Voir comme mon client » de la fiche coach).

// ── Page ───────────────────────────────────────────────────────────────────────

export default async function ClientDashboard({
  searchParams,
}: {
  searchParams: Promise<{ onboarded?: string }>;
}) {
  // Session, paramètres et langue lus d'un coup (au lieu d'une file d'attente).
  const [user, { onboarded }, locale] = await Promise.all([getUser(), searchParams, getLocale()]);
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "coach") redirect("/dashboard/coach");

  // Brand-new signups get a one-time animated tour before anything else —
  // existing profiles were grandfathered in via migration (onboarding_completed_at
  // backfilled), so this only ever fires once per new member. La sortie de
  // l'onboarding navigue ici sans attendre la confirmation serveur (retour
  // instantané voulu) : ?onboarded=1 evite un aller-retour vers /onboarding
  // si l'ecriture onboarding_completed_at n'a pas encore atterri en base.
  if (profile && !profile.onboarding_completed_at && onboarded !== "1") redirect("/onboarding");

  // Free community members get a welcome guide instead of the coached
  // dashboard (weight tracking, coach notes...) which doesn't apply to them.
  if (getAccessType(profile) === "membre_gratuit") {
    // Données rapides chaînées sur les réglages au lieu d'attendre tout le
    // lot puis de repartir pour un aller-retour de plus.
    const appSetupP = getAppSetup(user.id);
    const [preferences, checklist, activityStreak, appSetup, day, quick, askFeedback, firstMonth] = await Promise.all([
      getMemberPreferences(user.id),
      appSetupP.then((a) => getOnboardingChecklist(user.id, undefined, isMaternity(a?.answers))),
      // Item 42 : signal de constance déjà calculé pour item 20, réutilisé
      // ici pour rendre la relance premium contextuelle plutôt que générique.
      getClientActivityStreak(user.id),
      appSetupP,
      // Membre gratuit : pas de messages, tâches ni check-in du coach.
      getClientHomeDay(user.id, { coached: false, checkinDone: true }),
      appSetupP.then((a) => getHomeQuickData(user.id, a)),
      // Avis volontaire (C78) : après 3 jours, au plus tous les 60 jours.
      (async () => {
        try {
          const supabase = await createServerSupabase();
          const { data: last } = await supabase.from("app_feedback").select("created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
          // Les 3 jours comptent depuis la fin de l'onboarding (profiles n'a pas de created_at).
          return shouldAskFeedback(profile?.onboarding_completed_at ?? null, (last as { created_at?: string } | null)?.created_at);
        } catch {
          return false;
        }
      })(),
      // Membre gratuit : son mois commence à la fin de l'onboarding.
      getFirstMonth(user.id, profile?.onboarding_completed_at ? parisDateOf(profile.onboarding_completed_at) : null, todayInParis()),
    ]);
    return (
      <>
        <PushPermission userId={user.id} />
        <WelcomeGuide
          quick={quick}
          quickAction={upsertDailyLog}
          firstName={profile?.full_name?.split(" ")[0] ?? ""}
          hasCoach={!!profile?.coach_id}
          away={awayUntil(profile?.notification_preferences, day.date)}
          personalization={derivePersonalization(preferences)}
          checklist={checklist}
          activityStreak={activityStreak}
          flame={<Suspense><HomeFlame userId={user.id} on={isOn(appSetup, "nutrition")} /></Suspense>}
          show={{ nutrition: isOn(appSetup, "nutrition"), entrainement: isOn(appSetup, "entrainement") }}
          day={day}
          locale={locale}
          askFeedback={askFeedback}
          firstMonth={firstMonth}
          appSetup={appSetup}
          prefs={preferences}
        />
      </>
    );
  }

  // Tout début du coaching : le client remplit sa fiche complète une seule
  // fois, avant de voir le dashboard coaché — remplace l'ancien passage par
  // formulaire externe + email, les réponses vont directement dans sa fiche.
  // Fiche lue en même temps que le reste (perf 2026-10-13), redirection juste après.
  const [intake, thisWeekCheckin, latestNote, victoryPostedThisWeek, periodLogsCount, trialDaysLeft, appSetup, preferences] = await Promise.all([
    getClientIntake(user.id),
    getThisWeekCheckin(user.id),
    getLatestCoachNote(user.id),
    (async () => {
      try {
        const supabase = await createServerSupabase();
        const { count } = await supabase
          .from("community_posts")
          .select("id", { count: "exact", head: true })
          .eq("author_id", user.id)
          .eq("type", "victory")
          .gte("created_at", `${getWeekStart()}T00:00:00`);
        return (count ?? 0) > 0;
      } catch {
        return true; // fail-safe : n'affiche pas la relance en cas d'erreur
      }
    })(),
    // Item 32 : uniquement pour savoir si la relance du suivi de cycle doit
    // s'afficher, évite d'aller chercher les logs pour tout le monde.
    getPeriodLogs(user.id).then((l) => l.length).catch(() => 0),
    // Item 43 : null pour la quasi-totalité des clients (coaching payant
    // classique, pas d'essai en cours) — juste une lecture ciblée en plus.
    getTrialDaysLeft(user.id),
    getAppSetup(user.id),
    getMemberPreferences(user.id).catch(() => null),
  ]);
  if (!intake || !intakeComplete(intake)) redirect("/onboarding/intake");

  // Premières semaines : la checklist de départ, puis plus jamais.
  const weeks = weeksSince(profile?.start_date, todayInParis());
  const [day, checklist, quick, firstMonth] = await Promise.all([
    getClientHomeDay(user.id, {
      coached: true,
      checkinDone: !!thisWeekCheckin,
      checkinDay: (profile as { checkin_day?: number | null } | null)?.checkin_day ?? null,
      // Bilan de la semaine déjà envoyé mais rien partagé à la communauté :
      // moment naturel pour relancer, sans être insistant.
      showVictory: !!thisWeekCheckin && !victoryPostedThisWeek,
      // Une invitation des premières semaines : si elle n'en veut pas, on n'insiste plus.
      showCycle: weeks < 4 && intake.gender === "Femme" && periodLogsCount === 0 && showsCycle(appSetup, intake.gender),
    }),
    weeks < 4 ? getOnboardingChecklist(user.id, undefined, isMaternity(appSetup?.answers)) : Promise.resolve([]),
    getHomeQuickData(user.id, appSetup),
    getFirstMonth(user.id, profile?.start_date ?? null, todayInParis()),
  ]);

  return (
    <>
      <PushPermission userId={user.id} />
      <CoachedHome
        quick={quick}
        quickAction={upsertDailyLog}
        profile={profile}
        thisWeekCheckin={thisWeekCheckin}
        latestNote={latestNote}
        flame={<Suspense><HomeFlame userId={user.id} on={isOn(appSetup, "nutrition")} /></Suspense>}
        trialDaysLeft={trialDaysLeft}
        appSetup={appSetup}
        locale={locale}
        day={day}
        checklist={checklist}
        firstMonth={firstMonth}
        prefs={preferences}
      />
    </>
  );
}
