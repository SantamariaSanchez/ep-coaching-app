import { awayUntil } from "@/lib/away";
import { clientLine } from "@/lib/client-line";
import { getT } from "@/lib/i18n-server";
import { todayInParis } from "@/lib/dates";
import { getAccessoriesByExerciseName } from "@/utils/exercise-library";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getUser, getProfile, getClientById } from "@/utils/auth";
import { getActiveProgram } from "@/utils/programs";
import { getClientCorrections } from "@/utils/corrections";
import { getTrainingGyms } from "@/utils/training-gyms";
import { getAllClientSessions, getClientPersonalRecords, getSessionsThisWeekCount } from "@/utils/sessions";
import { getClientTasks } from "@/utils/tasks";
import { getClientCheckins } from "@/utils/checkins";
import { getClientDailyLogs, groupLogsByWeek, getWeekDailyLogs, computeWeeklyAverages, getLatestWeight } from "@/utils/daily-logs";
import { getAllClientPhotoUpdates } from "@/utils/photos";
import {
  getNutritionProfile,
  getTodayLogs,
  getLast30DaysLogs,
  getAllFoods,
  getActiveDietPlan,
} from "@/utils/nutrition";
import { getClientSupplements } from "@/utils/supplements";
import { createClientTask, deleteClientTask, sendMotivationMessage } from "./tasks/actions";
import { saveCompetitionSettings, sendPhotoFeedback } from "./photos/actions";
import {
  suggestSupplement,
  setSupplementStatus,
  deleteSupplement,
} from "./nutrition/actions";
import { getClientIntake } from "@/utils/client-intake";
import { getEatingRelation } from "@/lib/eating-safety-server";
import { getClientConstraints, getRecoveryLogs } from "@/lib/client-medical-constraints";
import { toggleClientConstraint, addRecoveryLog, deleteRecoveryLog } from "./medical/actions";
import { getClientMeasurementsAsCoach } from "@/utils/measurements";
import { getPeriodLogs, computeCycleStats } from "@/utils/period-tracking";
import { getScheduleBlocks } from "@/utils/agenda";
import { getStepSettings, getStepRoutineItems, getStepLogs } from "@/utils/steps";
import { getBiometricLogs, getBiometricInsights } from "@/utils/biometrics";
import { getFocusHabit, getHabitLogs } from "@/utils/mindset";
import { createAdminClient } from "@/lib/supabase-admin";
import { saveClientIntake, addPeriodLog, deletePeriodLog, updateClientStepGoal, sendIntakeReminder } from "./intake/actions";
import { generatePlanSuggestions } from "./autogenerate/actions";
import { sendCorrectionFeedback } from "./checkins/actions";
import { getEngagement } from "@/lib/engagement-server";
import { todayInParis as engagementTodayInParis } from "@/lib/dates";
import { getClientCoachingPhase, computeCalibrationSignals, generateCoachingPhaseSuggestions } from "@/lib/coaching-phase";
import ClientProfileTabs from "@/components/ui/ClientProfileTabs";
import ClientSetupCard from "@/components/coach/ClientSetupCard";
import { getTrackingProfile } from "@/lib/tracking-profile-server";
import { loadPerformance } from "@/lib/performance-server";
import { getMemberPreferences } from "@/utils/member-preferences";
import { levelFromExperience } from "@/lib/plan-generator";
import { Eye, MessageCircle, NotebookPen } from "lucide-react";
import BackButton from "@/components/ui/BackButton";

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [t, { id }, { tab: initialTab }, user] = await Promise.all([getT(), params, searchParams, getUser()]);
  if (!user) redirect("/");

  // Profil du coach et fiche du client en même temps (avant : l'un après
  // l'autre, un aller-retour base de données de plus à chaque ouverture).
  const [profile, client] = await Promise.all([getProfile(user.id), getClientById(id, user.id)]);
  if (profile?.role === "client") redirect("/dashboard/client");
  if (!client) notFound();

  const today = todayInParis();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
  const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split("T")[0];

  const [
    program,
    gyms,
    sessionsThisWeek,
    logbookSessions,
    personalRecords,
    tasks,
    checkins,
    dailyLogs,
    photos,
    nutritionProfile,
    todayLogs,
    historyLogs,
    foods,
    activePlan,
    latestWeight,
    intake,
    periodLogs,
    scheduleBlocks,
    corrections,
    stepSettings,
    stepRoutineItems,
    stepLogs,
    ouraConnection,
    biometricLogs,
    biometricInsights,
    coachingPhase,
    supplements,
    focusHabit,
    mindsetHabitLogs,
    measurements,
    medicalConstraints,
    recoveryLogs,
    accessoriesByName,
    performance,
    roadmapRow,
    eatingRelation,
    memberPreferences,
    trackingProfile,
  ] = await Promise.all([
    getActiveProgram(id),
    getTrainingGyms(id),
    getSessionsThisWeekCount(id),
    getAllClientSessions(id, 10),
    getClientPersonalRecords(id),
    getClientTasks(id),
    getClientCheckins(id),
    getClientDailyLogs(id, 56),
    getAllClientPhotoUpdates(id),
    getNutritionProfile(id),
    getTodayLogs(id, today),
    getLast30DaysLogs(id),
    getAllFoods(),
    getActiveDietPlan(id),
    getLatestWeight(id),
    getClientIntake(id),
    getPeriodLogs(id),
    getScheduleBlocks(id),
    getClientCorrections(id),
    getStepSettings(id),
    getStepRoutineItems(id),
    getStepLogs(id, 35),
    createAdminClient().from("oura_connections").select("client_id").eq("client_id", id).maybeSingle(),
    getBiometricLogs(id),
    getBiometricInsights(id),
    // Jamais calculée pour un membre gratuit — voir le rendu conditionnel
    // dans ClientProfileTabs (client.subscription_status === "active").
    client.subscription_status === "active" ? getClientCoachingPhase(id) : Promise.resolve(null),
    getClientSupplements(id),
    getFocusHabit(id, todayInParis()),
    getHabitLogs(id, thirtyDaysAgoStr),
    // Item 13 : comparateur avant/après (mensurations + photos de check-in).
    getClientMeasurementsAsCoach(id),
    getClientConstraints(id),
    getRecoveryLogs(id),
    getAccessoriesByExerciseName(),
    // Chargé avec tout le reste (avant : attendu seul, après tout le reste).
    loadPerformance(id),
    createAdminClient().from("roadmaps").select("id").eq("client_id", id).maybeSingle(),
    getEatingRelation(id),
    getMemberPreferences(id),
    getTrackingProfile(id),
  ]);

  const engagement = client.subscription_status === "active" ? await getEngagement(id) : null;

  const cycleStats = computeCycleStats(periodLogs);

  // Signaux d'adhérence : uniquement en phase de calibrage, et jamais pour
  // un membre gratuit (déjà garanti par coachingPhase === null ci-dessus).
  const calibrationSignals =
    coachingPhase?.phase === "calibrage"
      ? await computeCalibrationSignals(id, coachingPhase.since, program)
      : [];
  const phaseSuggestions = coachingPhase
    ? generateCoachingPhaseSuggestions(coachingPhase, calibrationSignals)
    : [];

  const checkinsWithAverages = await Promise.all(
    checkins.map(async (checkin) => ({
      checkin,
      averages: computeWeeklyAverages(await getWeekDailyLogs(id, checkin.week_start)),
    }))
  );

  const bilanWeeks = groupLogsByWeek(dailyLogs);

  return (
    <div className="page-transition ep-page-medium ep-client-page" style={{ padding: "16px 16px 96px" }}>
      {/* Venant de la liste : vrai retour (filtre, tri, recherche et position
          gardés). Sinon (accueil, notification...) : la liste complète. */}
      <BackButton fallbackHref="/dashboard/coach/clients" expect="/dashboard/coach/clients" label={t("Clientes")} />

      <header className="ep-client-head">
        <h1 className="ep-page-title">
          {client.full_name ?? t("Cliente")}
          {(client.status === "paused" || client.status === "ended" || client.goal) && <small className="ep-clamp-2">{client.status === "paused" ? t("En pause") : client.status === "ended" ? t("Terminé") : client.goal}</small>}
          {awayUntil(client.notification_preferences, todayInParis()) && <small>{clientLine({ awayUntil: awayUntil(client.notification_preferences, todayInParis()) }).text}</small>}
        </h1>
        <Link href={`/dashboard/coach/messages/${id}`} className="ep-round-btn" aria-label={t("Lui écrire")} title={t("Lui écrire")}><MessageCircle size={20} strokeWidth={1.8} aria-hidden /></Link>
        <Link href={`/dashboard/coach/clients/${id}/notes`} className="ep-round-btn" aria-label={t("Mes notes")} title={t("Mes notes")}><NotebookPen size={20} strokeWidth={1.8} aria-hidden /></Link>
        {/* L'appli telle qu'elle la voit, en lecture seule. */}
        <Link href={`/dashboard/coach/clients/${id}/apercu`} className="ep-round-btn" aria-label={t("Voir comme elle")} title={t("Voir comme elle")}><Eye size={20} strokeWidth={1.8} aria-hidden /></Link>
      </header>

      <ClientProfileTabs
        performance={performance}
        setup={(client.subscription_status === "active" || !profile?.is_platform_owner) && (
          <ClientSetupCard
            clientId={id}
            hasIntake={!!intake}
            hasProgram={!!program}
            hasDiet={!!activePlan}
            hasRoadmap={!!roadmapRow.data}
            checkinDay={(client.checkin_day as number | null) ?? null}
          />
        )}
        tracking={{ level: trackingProfile.level, source: trackingProfile.source, suggestion: trackingProfile.suggestion }}
        initialTab={initialTab}
        client={client}
        latestWeight={latestWeight}
        measurements={measurements}
        recentDailyLogs={dailyLogs}
        program={program}
        gyms={gyms}
        sessionsThisWeek={sessionsThisWeek}
        accessoriesByName={accessoriesByName}
        logbookSessions={logbookSessions}
        personalRecords={personalRecords}
        tasks={tasks}
        createClientTask={createClientTask}
        deleteClientTask={deleteClientTask}
        sendMotivationMessage={sendMotivationMessage}
        checkinsWithAverages={checkinsWithAverages}
        bilanWeeks={bilanWeeks}
        photos={photos}
        saveCompetitionSettings={saveCompetitionSettings}
        sendPhotoFeedback={sendPhotoFeedback}
        nutritionProfile={nutritionProfile}
        todayLogs={todayLogs}
        historyLogs={historyLogs}
        foods={foods}
        activePlan={activePlan}
        today={today}
        intake={intake}
        eatingRelation={eatingRelation}
        experienceLevel={levelFromExperience(memberPreferences?.experience_level)}
        saveClientIntake={saveClientIntake}
        sendIntakeReminder={sendIntakeReminder}
        stepGoal={stepSettings.daily_goal}
        updateClientStepGoal={updateClientStepGoal}
        periodLogs={periodLogs}
        cycleStats={cycleStats}
        addPeriodLog={addPeriodLog}
        deletePeriodLog={deletePeriodLog}
        scheduleBlocks={scheduleBlocks}
        stepRoutineItems={stepRoutineItems}
        stepLogs={stepLogs}
        clientHasOura={!!ouraConnection.data}
        biometricLogs={biometricLogs}
        biometricInsights={biometricInsights}
        generatePlanSuggestions={generatePlanSuggestions}
        corrections={corrections}
        sendCorrectionFeedback={sendCorrectionFeedback}
        coachingPhase={coachingPhase}
        engagement={engagement}
        engagementToday={engagementTodayInParis()}
        engagementBookingUrl={`${process.env.NEXT_PUBLIC_APP_URL ?? "https://ep-coaching.vercel.app"}/dashboard/client/live/reserver`}
        calibrationSignals={calibrationSignals}
        phaseSuggestions={phaseSuggestions}
        supplements={supplements}
        suggestSupplement={suggestSupplement}
        setSupplementStatus={setSupplementStatus}
        deleteSupplement={deleteSupplement}
        focusHabit={focusHabit}
        mindsetHabitLogs={mindsetHabitLogs}
        medicalConstraints={medicalConstraints}
        recoveryLogs={recoveryLogs}
        toggleClientConstraint={toggleClientConstraint}
        addRecoveryLog={addRecoveryLog}
        deleteRecoveryLog={deleteRecoveryLog}
      />
    </div>
  );
}
