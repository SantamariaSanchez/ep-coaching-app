"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { syncSearchParams } from "@/lib/nav-trail";
import type { Profile } from "@/utils/auth";
import type { ProgramWithDays } from "@/utils/programs";
import type { SessionWithSets, PersonalRecord } from "@/utils/sessions";
import type { ClientTask } from "@/utils/tasks";
import type { CheckIn } from "@/utils/checkins";
import type { WeeklyAverages, DailyLog } from "@/utils/daily-logs";
import { groupLogsByWeek } from "@/lib/daily-logs-helpers";
import type { PhotoUpdate } from "@/utils/photos";
import type {
  NutritionProfile,
  Food,
  FoodLogWithFood,
  DietPlanWithMeals,
} from "@/utils/nutrition";
import type { ClientSupplement } from "@/utils/supplements";
import type { ClientIntake, ClientIntakeInput } from "@/utils/client-intake";
import type { PeriodLog, CycleStats } from "@/utils/period-tracking";
import type { ScheduleBlock } from "@/utils/agenda";
import type { StepRoutineItem, StepLog } from "@/utils/steps";
import type { BiometricLog, BiometricInsight } from "@/utils/biometrics";
import type { MindsetProfile, MindsetHabitLog } from "@/utils/mindset";
import type { Measurement } from "@/utils/measurements";
import type { ClientMedicalConstraint, RecoveryLog } from "@/lib/client-medical-constraints";
import ClientMedicalConstraintsPanel from "./ClientMedicalConstraintsPanel";
import WeeklyAgenda from "./WeeklyAgenda";
import BeforeAfterComparator from "./BeforeAfterComparator";
import StepsClient from "@/components/steps/StepsClient";
import TrackingClient from "@/components/tracking/TrackingClient";
import ClientProgramView from "./ClientProgramView";
import ClientBilanView from "./ClientBilanView";
import CoachLogbookClient from "@/components/coach/CoachLogbookClient";
import CoachClientMindsetView from "@/components/coach/CoachClientMindsetView";
import CoachClientPhotosView from "./CoachClientPhotosView";
import { mergePhotoSets, photoUpdateSets, setsFromCheckins } from "@/lib/photo-sets";
import CheckinDaySettings from "./CheckinDaySettings";
import CheckinCard from "./CheckinCard";
import CoachClientTasksView from "./CoachClientTasksView";
import type { EatingRelation } from "@/lib/eating-safety";
import CoachClientNutritionTabs from "./CoachClientNutritionTabs";
import ClientIntakeForm from "./ClientIntakeForm";
import ClientPeriodTracking from "./ClientPeriodTracking";
import { computeAdjustments } from "@/lib/coaching-adjustments";
import type { TrainingLevel } from "@/lib/coaching-knowledge";
import { todayInParis } from "@/lib/dates";
import CoachingPhasePanel from "./CoachingPhasePanel";
import EngagementPanel from "./EngagementPanel";
import type { EngagementRow } from "@/lib/engagement";
import type { CoachingPhaseState, AdherenceSignal, PhaseSuggestion } from "@/lib/coaching-phase-helpers";
import AutoGeneratePlanButton from "./AutoGeneratePlanButton";
import ClientCorrectionsReplySection from "./ClientCorrectionsReplySection";
import type { ExerciseCorrectionResolved } from "@/utils/corrections";
import { generateClientSuggestions, generateFatigueTrendSuggestion } from "@/lib/client-suggestions";
import type { PlanSuggestions } from "@/app/dashboard/coach/clients/[id]/autogenerate/actions";
import { Mail, MessageCircle } from "lucide-react";
import PerformanceHub from "@/components/performance/PerformanceHub";
import type { DisciplineKey, PerformanceEntry } from "@/lib/disciplines";
import type { LogbookRecords } from "@/lib/training-styles";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { safeAction } from "@/lib/safe-action";
import SubscriptionToggle from "./SubscriptionToggle";
import ClientWatchList from "@/components/coach/ClientWatchList";
import ClientRoadmapTab from "@/components/coach/ClientRoadmapTab";
import ClientTrackingCard, { type ClientTracking } from "@/components/coach/ClientTrackingCard";
import ClientEmailHistory from "@/components/coach/ClientEmailHistory";

type ActionState = { error?: string; success?: boolean } | null;

// Dans l'ordre du quotidien d'un coach : l'aperçu, ce qu'on règle, ce qu'on
// relit, puis le reste.
const TABS = [
  { key: "profil", label: "Aperçu" },
  { key: "programme", label: "Programme" },
  { key: "nutrition", label: "Nutrition" },
  { key: "checkins", label: "Check-ins" },
  { key: "bilans", label: "Bilans" },
  { key: "logbook", label: "Logbook" },
  { key: "intake", label: "Fiche" },
  { key: "roadmap", label: "Road map" },
  { key: "photos", label: "Photos" },
  { key: "performances", label: "Performances" },
  { key: "cycle", label: "Cycle" },
  { key: "agenda", label: "Agenda" },
  { key: "pas", label: "Pas" },
  { key: "sommeil", label: "Sommeil" },
  { key: "mindset", label: "Mindset" },
  { key: "rappels", label: "Rappels" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

// La fiche se remplit toute seule par le questionnaire de la cliente : le
// coach ne la corrige qu'une fois qu'elle existe.
function IntakeWaitingState({ clientId, firstName, subscribed, sendIntakeReminder }: {
  clientId: string;
  firstName: string;
  subscribed: boolean;
  sendIntakeReminder: (clientId: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function remind() {
    setBusy(true);
    const res = await safeAction(() => sendIntakeReminder(clientId));
    setBusy(false);
    toast(t(res.error ?? "Rappel envoyé"), res.error ? { error: true } : undefined);
  }
  return (
    <div className="ep-empty">
      <strong>{subscribed ? `${t("En attente de")} ${firstName}` : t("Coaching pas encore activé")}</strong>
      <p>{subscribed ? t("Sa fiche se remplit avec son questionnaire.") : t("Son questionnaire s'ouvre avec le coaching.")}</p>
      {subscribed && <button type="button" className="ep-btn-secondary" disabled={busy} onClick={() => void remind()}>{t("Lui rappeler")}</button>}
    </div>
  );
}

export default function ClientProfileTabs({
  client,
  latestWeight,
  recentDailyLogs,
  measurements,
  performance,
  setup,
  tracking,
  program,
  gyms,
  sessionsThisWeek,
  accessoriesByName,
  logbookSessions,
  personalRecords,
  tasks,
  createClientTask,
  deleteClientTask,
  sendMotivationMessage,
  checkinsWithAverages,
  bilanWeeks,
  photos,
  saveCompetitionSettings,
  sendPhotoFeedback,
  nutritionProfile,
  todayLogs,
  historyLogs,
  foods,
  activePlan,
  today,
  intake,
  eatingRelation = null,
  experienceLevel = "intermediaire",
  saveClientIntake,
  sendIntakeReminder,
  stepGoal,
  updateClientStepGoal,
  periodLogs,
  cycleStats,
  addPeriodLog,
  deletePeriodLog,
  scheduleBlocks,
  stepRoutineItems,
  stepLogs,
  clientHasOura,
  biometricLogs,
  biometricInsights,
  generatePlanSuggestions,
  corrections,
  sendCorrectionFeedback,
  coachingPhase,
  engagement,
  engagementToday,
  engagementBookingUrl,
  calibrationSignals,
  phaseSuggestions,
  supplements,
  suggestSupplement,
  setSupplementStatus,
  deleteSupplement,
  mindsetProfile,
  mindsetHabitLogs,
  medicalConstraints,
  recoveryLogs,
  toggleClientConstraint,
  addRecoveryLog,
  deleteRecoveryLog,
  initialTab,
}: {
  client: Profile;
  latestWeight: number | null;
  recentDailyLogs: DailyLog[];
  /** Item 13 : comparateur avant/après, voir components/ui/BeforeAfterComparator. */
  measurements: Measurement[];
  performance?: { disciplines: DisciplineKey[]; entries: PerformanceEntry[]; bodyweightKg: number | null; isWoman: boolean; logbook?: LogbookRecords } | null;
  /** Ce qu'il manque avant de la lancer (bloc serveur), en tête de l'aperçu. */
  setup?: ReactNode;
  tracking: ClientTracking;
  program: ProgramWithDays | null;
  gyms: { id: string; name: string; city: string | null }[];
  sessionsThisWeek: number;
  /** Bagage d'accessoires choisi par exercice (exercise_library.accessories). */
  accessoriesByName?: Record<string, string[]>;
  logbookSessions: SessionWithSets[];
  personalRecords: PersonalRecord[];
  tasks: ClientTask[];
  createClientTask: (clientId: string, label: string, icon: string, nagMinutes: number) => Promise<{ error?: string }>;
  deleteClientTask: (clientId: string, taskId: string) => Promise<{ error?: string }>;
  sendMotivationMessage: (clientId: string, message: string) => Promise<{ error?: string }>;
  checkinsWithAverages: { checkin: CheckIn; averages: WeeklyAverages }[];
  bilanWeeks: ReturnType<typeof groupLogsByWeek>;
  photos: PhotoUpdate[];
  saveCompetitionSettings: (clientId: string, _prev: ActionState, formData: FormData) => Promise<ActionState>;
  sendPhotoFeedback: (photoId: string, clientId: string, _prev: ActionState, formData: FormData) => Promise<ActionState>;
  nutritionProfile: NutritionProfile | null;
  todayLogs: FoodLogWithFood[];
  historyLogs: FoodLogWithFood[];
  foods: Food[];
  activePlan: DietPlanWithMeals | null;
  today: string;
  intake: ClientIntake | null;
  eatingRelation?: EatingRelation | null;
  /** Niveau d'entraînement du client (quiz d'onboarding). */
  experienceLevel?: TrainingLevel;
  saveClientIntake: (clientId: string, data: ClientIntakeInput) => Promise<{ error?: string }>;
  sendIntakeReminder: (clientId: string) => Promise<{ error?: string }>;
  stepGoal: number;
  updateClientStepGoal: (clientId: string, dailyGoal: number) => Promise<{ error?: string }>;
  periodLogs: PeriodLog[];
  cycleStats: CycleStats;
  addPeriodLog: (
    clientId: string,
    data: { start_date: string; end_date: string | null; flow: string | null; symptoms: string[]; notes: string | null }
  ) => Promise<{ error?: string; id?: string }>;
  deletePeriodLog: (clientId: string, logId: string) => Promise<{ error?: string }>;
  scheduleBlocks: ScheduleBlock[];
  stepRoutineItems: StepRoutineItem[];
  stepLogs: StepLog[];
  clientHasOura: boolean;
  biometricLogs: BiometricLog[];
  biometricInsights: BiometricInsight[];
  generatePlanSuggestions: (clientId: string) => Promise<PlanSuggestions>;
  corrections: ExerciseCorrectionResolved[];
  sendCorrectionFeedback: (
    correctionId: string,
    clientId: string,
    _prev: { error?: string; success?: boolean } | null,
    formData: FormData
  ) => Promise<{ error?: string; success?: boolean } | null>;
  // Phase de coaching — jamais rendue si client.subscription_status !==
  // "active" (voir plus bas). coachingPhase est déjà null côté page.tsx
  // pour un membre gratuit, cette prop double juste la garantie côté UI.
  coachingPhase: CoachingPhaseState | null;
  /** Engagement du client coaché (6 mois par défaut), null sans fiche. */
  engagement: EngagementRow | null;
  engagementToday: string;
  engagementBookingUrl: string;
  calibrationSignals: AdherenceSignal[];
  phaseSuggestions: PhaseSuggestion[];
  // Compléments : ces quatre props manquaient, l'onglet Nutrition > Compléments
  // de la fiche client rendait SupplementsSection avec une liste undefined.
  supplements: ClientSupplement[];
  suggestSupplement: (clientId: string, input: { name: string; dosage?: string; timing?: string; notes?: string }) => Promise<{ error?: string }>;
  setSupplementStatus: (clientId: string, supplementId: string, status: "active" | "stopped") => Promise<{ error?: string }>;
  deleteSupplement: (clientId: string, supplementId: string) => Promise<{ error?: string }>;
  // Conception de la diète : modèles proposés en point de départ, et chemin
  // inverse pour capitaliser un plan sur mesure en modèle réutilisable.
  // Mindset : profil de quiz + habitudes, en lecture seule (voir
  // CoachClientMindsetView). Le journal reste volontairement absent d'ici.
  mindsetProfile: MindsetProfile | null;
  mindsetHabitLogs: MindsetHabitLog[];
  // Contraintes médicales rattachées à ce client (Axe 8, tourné en outil
  // le 2026-09-09) — voir ClientMedicalConstraintsPanel.
  medicalConstraints: ClientMedicalConstraint[];
  recoveryLogs: RecoveryLog[];
  toggleClientConstraint: (clientId: string, slug: string, active: boolean) => Promise<{ error?: string }>;
  addRecoveryLog: (
    clientId: string,
    data: { log_date: string; zone: string; load_note: string | null; pain: number; note: string | null }
  ) => Promise<{ error?: string }>;
  deleteRecoveryLog: (clientId: string, logId: string) => Promise<{ error?: string }>;
  /** Onglet ouvert à l'arrivée (lien « ?tab=intake » depuis la mise en route). */
  initialTab?: string;
}) {
  const t = useT();
  const [activeTab, setActiveTabState] = useState<TabKey>(() => (TABS.some((x) => x.key === initialTab) ? (initialTab as TabKey) : "profil"));
  // L'onglet ouvert est inscrit dans l'adresse (?tab=) : en revenant d'une
  // sous-page (programme, check-ins, nutrition...) ou après un
  // rafraîchissement, on retombe sur le même onglet au lieu de « Profil »
  // (retour direct 2026-10-20 : « quand on fait retour, ça nous enlève de
  // l'endroit où on était »).
  const setActiveTab = useCallback((key: TabKey) => {
    setActiveTabState(key);
    syncSearchParams({ tab: key === "profil" ? null : key });
  }, []);
  const strip = useRef<HTMLDivElement>(null);
  // L'onglet ouvert reste visible dans la bande, sans faire défiler la page.
  useEffect(() => {
    const bar = strip.current;
    const on = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (bar && on) bar.scrollTo({ left: on.offsetLeft - (bar.clientWidth - on.clientWidth) / 2, behavior: "smooth" });
  }, [activeTab]);

  const firstPendingCheckin = checkinsWithAverages.findIndex(({ checkin }) => !checkin.coach_replied_at);

  // Comparateur photo : photos physique des bilans + envois de la page Photos.
  const photoSets = useMemo(
    () => mergePhotoSets(setsFromCheckins(checkinsWithAverages.map(({ checkin }) => checkin)), photoUpdateSets(photos)),
    [checkinsWithAverages, photos]
  );

  const suggestions = useMemo(() => {
    const base = generateClientSuggestions(intake, nutritionProfile, recentDailyLogs, periodLogs.length, program, eatingRelation, periodLogs[0]?.start_date ?? null);
    const fatigue = generateFatigueTrendSuggestion(logbookSessions);
    return fatigue ? [...base, fatigue] : base;
  }, [intake, nutritionProfile, recentDailyLogs, periodLogs, program, logbookSessions, eatingRelation]);

  // Ajustements (calories, décharge, volume, exercices) : règles du Mastermind
  // sur les bilans et les séances déjà chargés, voir lib/coaching-adjustments.ts.
  const adjustments = useMemo(
    () =>
      computeAdjustments({
        today: todayInParis(),
        phase: nutritionProfile?.phase ?? null,
        level: experienceLevel,
        eatingRelation,
        target:
          nutritionProfile?.calories_target != null && nutritionProfile.proteins_target != null && nutritionProfile.carbs_target != null && nutritionProfile.fats_target != null
            ? { calories: nutritionProfile.calories_target, proteins: nutritionProfile.proteins_target, carbs: nutritionProfile.carbs_target, fats: nutritionProfile.fats_target }
            : null,
        logs: recentDailyLogs,
        sessions: logbookSessions,
      }),
    [nutritionProfile, experienceLevel, eatingRelation, recentDailyLogs, logbookSessions]
  );

  const woman = intake?.gender === "Femme";
  const tabs = TABS.filter(({ key }) =>
    key === "cycle" ? woman
      : key === "performances" ? !!performance && (performance.disciplines.length > 0 || performance.entries.length > 0)
        // Rien à comparer ni préparation compétition : pas d'onglet vide.
        : key === "photos" ? !!client.competition_category || photos.length > 0 || photoSets.length >= 2
          : true);
  const pending = checkinsWithAverages.filter(({ checkin }) => !checkin.coach_replied_at).length;
  const coached = client.subscription_status === "active";
  const kg = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
  const since = client.start_date ? new Date(client.start_date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : null;

  return (
    <div>
      <div ref={strip} className="ep-chips ep-client-tabs">
        {tabs.map(({ key, label }) => (
          <button key={key} type="button" className="ep-chip" aria-current={activeTab === key ? "page" : undefined} onClick={() => setActiveTab(key)}>
            {t(label)}{key === "checkins" && pending > 0 && <small> {pending}</small>}
          </button>
        ))}
      </div>

      {/*
        `hidden` plutôt qu'un rendu conditionnel `{activeTab === "x" && ...}` :
        même motif que l'onglet nutrition plus bas (audit complet des 14
        autres onglets, 2026-09-16). Ce bloc contient trois formulaires à
        vrai risque de perte : la note de transition de phase dans
        CoachingPhasePanel, le plan/date de facturation/note dans
        SubscriptionToggle, et le formulaire de log de récup (zone, douleur,
        note) dans ClientMedicalConstraintsPanel. Aucun de ces composants ne
        fait de fetch réseau au montage (vérifié), donc rien ne justifiait de
        garder le démontage.
      */}
      <div hidden={activeTab !== "profil"} className="ep-stack">
        {setup}

        <ClientWatchList clientId={client.id} adjustments={adjustments} suggestions={suggestions} onOpenTab={setActiveTab} />

        <dl className="ep-figures">
          <div><dd>{latestWeight != null ? kg(latestWeight) : "-"}</dd><dt>{latestWeight != null && client.weight_start ? `${t("kg, départ")} ${kg(client.weight_start)}` : "kg"}</dt></div>
          <div><dd>{program?.frequency ? `${sessionsThisWeek}/${program.frequency}` : sessionsThisWeek}</dd><dt>{t("séances")}</dt></div>
          {since && <div><dd>{since}</dd><dt>{t("début")}</dt></div>}
        </dl>

        <div className="ep-group ep-settings">
          <SubscriptionToggle
            clientId={client.id}
            currentStatus={client.subscription_status}
            currentPlan={client.subscription_plan}
            currentNextBillingDate={client.next_billing_date}
          />
          {coached && <CoachingPhasePanel clientId={client.id} phase={coachingPhase} signals={calibrationSignals} suggestions={phaseSuggestions} />}
          {coached && <EngagementPanel clientId={client.id} engagement={engagement} firstName={client.full_name?.split(" ")[0] ?? null} today={engagementToday} bookingUrl={engagementBookingUrl} />}
          <ClientTrackingCard clientId={client.id} tracking={tracking} />
          <ClientMedicalConstraintsPanel
            clientId={client.id}
            activeConstraints={medicalConstraints}
            recoveryLogs={recoveryLogs}
            today={today}
            toggleClientConstraint={toggleClientConstraint}
            addRecoveryLog={addRecoveryLog}
            deleteRecoveryLog={deleteRecoveryLog}
          />
        </div>

        <div className="ep-group ep-settings">
          <ClientEmailHistory clientId={client.id} />
          {client.email && <a className="ep-group-row" href={`mailto:${client.email}`}><Mail size={21} strokeWidth={1.8} aria-hidden /><span className="ep-group-text"><strong>{client.email}</strong></span></a>}
          {client.phone && <a className="ep-group-row" href={`tel:${client.phone.replace(/[^+\d]/g, "")}`}><MessageCircle size={21} strokeWidth={1.8} aria-hidden /><span className="ep-group-text"><strong>{client.phone}</strong></span></a>}
        </div>
      </div>

      {/*
        `hidden` : ClientIntakeForm est un gros formulaire multi-champs que
        le coach peut corriger manuellement (voir commentaire plus haut sur
        IntakeWaitingState). Aucun fetch réseau au montage. Les deux branches
        de la ternaire (formulaire vs état d'attente) restent gérées à
        l'intérieur du wrapper : `intake` ne change pas en cours de session
        (prop serveur), donc pas de risque à garder la ternaire dedans.
      */}
      <div hidden={activeTab !== "intake"}>
        {intake ? (
          <div>
            <AutoGeneratePlanButton clientId={client.id} generatePlanSuggestions={generatePlanSuggestions} />
            <ClientIntakeForm
              clientId={client.id}
              existingIntake={intake}
              saveClientIntake={saveClientIntake}
              stepGoal={stepGoal}
              updateClientStepGoal={updateClientStepGoal}
            />
          </div>
        ) : (
          <IntakeWaitingState
            clientId={client.id}
            firstName={client.full_name?.split(" ")[0] ?? t("sa réponse")}
            subscribed={coached}
            sendIntakeReminder={sendIntakeReminder}
          />
        )}
      </div>

      {/*
        `hidden` : le formulaire d'ajout de cycle (dates, flux, symptômes,
        notes) dans ClientPeriodTracking a le même risque. Le garde de genre
        reste un vrai rendu conditionnel (structurel, ne change pas en cours
        de session, cet onglet est de toute façon absent du menu sinon).
      */}
      {woman && (
        <div hidden={activeTab !== "cycle"}>
          <ClientPeriodTracking
            clientId={client.id}
            logs={periodLogs}
            stats={cycleStats}
            addPeriodLog={addPeriodLog}
            deletePeriodLog={deletePeriodLog}
          />
        </div>
      )}

      {/*
        Pas de `hidden` ici : WeeklyAgenda est utilisé en editable={false}
        (lecture seule du planning du client) et aucun `saveTaskCompletion`
        n'est passé. Chaque contrôle avec état (modale d'édition, minuteur,
        cases à cocher) est déjà gardé par `if (!editable) return` ou
        `disabled={!saveTaskCompletion}` côté WeeklyAgenda.tsx, donc rien
        n'est réellement saisissable ici. Le seul état qui survit est le
        mode jour/semaine affiché, purement cosmétique. Démontage sans risque.
      */}
      {activeTab === "agenda" && (
        <div>
          <WeeklyAgenda blocks={scheduleBlocks} editable={false} />
        </div>
      )}

      {/*
        Pas de `hidden` ici : StepsClient est en readOnly, tous ses
        formulaires (nouvel item, objectif, rappel) sont gardés par
        `!readOnly` côté StepsClient.tsx. Rien de saisissable, démontage
        sans risque.
      */}
      {activeTab === "pas" && (
        <div>
          <StepsClient
            settings={{ client_id: client.id, daily_goal: stepGoal }}
            routineItems={stepRoutineItems}
            logs={stepLogs}
            hasOura={clientHasOura}
            readOnly
          />
        </div>
      )}

      {/*
        Pas de `hidden` ici : TrackingClient est en readOnly, le formulaire
        de log biométrique est gardé par `!readOnly` côté TrackingClient.tsx.
        Le seul état restant (insights masqués localement) est cosmétique et
        réapparaît sans casser quoi que ce soit au remontage.
      */}
      {activeTab === "sommeil" && (
        <div>
          <TrackingClient logs={biometricLogs} insights={biometricInsights} ouraConnected={clientHasOura} readOnly />
        </div>
      )}

      {/*
        Pas de `hidden` ici : CoachClientMindsetView n'a aucun état local
        (aucun useState/useEffect dans le composant), c'est un affichage pur
        du profil et des logs d'habitudes du client. Rien à perdre au
        démontage.
      */}
      {activeTab === "mindset" && (
        <div>
          <CoachClientMindsetView profile={mindsetProfile} habitLogs={mindsetHabitLogs} />
        </div>
      )}

      {activeTab === "roadmap" && <ClientRoadmapTab clientId={client.id} />}

      {/*
        Pas de `hidden` ici : CoachLogbookClient n'a aucun formulaire, ses
        deux seuls useState sont un accordéon (expanded) et un sous-onglet
        d'affichage (semaine/progression/qualité/historique), tous les deux
        purement cosmétiques et re-dérivables sans perte réelle au remontage.
      */}
      {activeTab === "logbook" && (
        <CoachLogbookClient
          clientId={client.id}
          sessions={logbookSessions}
          records={personalRecords}
          declaredInjuries={intake?.injuries ?? null}
          declaredHealthIssues={intake?.health_issues ?? null}
        />
      )}

      {activeTab === "performances" && performance && (
        <PerformanceHub disciplines={performance.disciplines} entries={performance.entries} bodyweightKg={performance.bodyweightKg} isWoman={performance.isWoman} logbook={performance.logbook} readOnly />
      )}

      {/*
        Pas de `hidden` ici : ClientProgramView n'a qu'un seul useState
        (openDays, accordéon des jours de programme ouverts/fermés) et aucun
        formulaire. Cosmétique, sans risque au démontage.
      */}
      {activeTab === "programme" && (
        <ClientProgramView
          clientId={client.id}
          program={program}
          accessoriesByName={accessoriesByName}
          gyms={gyms}
        />
      )}

      {/*
        `hidden`, pas un rendu conditionnel `{activeTab === "x" && <X/>}` :
        même bug de démontage React que MASTERCLASS.md Axe CB (5 endroits
        déjà corrigés), retrouvé ici en corrigeant CoachClientNutritionTabs
        (audit nutrition 2026-09-16) — cette page-ci l'enveloppe encore
        d'un second niveau de démontage. Quitter l'onglet "Nutrition" pour
        n'importe quel autre onglet de cette fiche client démontait
        entièrement CoachClientNutritionTabs, donc perdait de la même façon
        tout plan de diète en cours de construction dans son PlanBuilder.
        Repasse du 2026-09-16 : les 14 autres onglets de cette page ont
        maintenant été vérifiés individuellement (voir les commentaires sur
        chacun) et corrigés là où un vrai risque de perte existait.
      */}
      <div hidden={activeTab !== "nutrition"}>
        <CoachClientNutritionTabs
          clientId={client.id}
          nutritionProfile={nutritionProfile}
          todayLogs={todayLogs}
          historyLogs={historyLogs}
          foods={foods}
          activePlan={activePlan}
          today={today}
          supplements={supplements}
          suggestSupplement={suggestSupplement}
          setSupplementStatus={setSupplementStatus}
          deleteSupplement={deleteSupplement}
        />
      </div>

      {/*
        Pas de `hidden` ici : BeforeAfterComparator et ClientBilanView n'ont
        aucun useState (ni aucun formulaire), affichage pur. Rien à perdre
        au démontage.
      */}
      {activeTab === "bilans" && (
        <>
          <BeforeAfterComparator
            measurements={measurements}
            checkins={checkinsWithAverages.map(({ checkin }) => checkin)}
          />
          <ClientBilanView weeks={bilanWeeks} clientId={client.id} />
        </>
      )}

      {/*
        `hidden` : PhotoFeedbackForm (dans CoachClientPhotosView) a un
        textarea "coach_feedback" non contrôlé où le coach tape son retour
        sur une photo avant envoi. Quitter l'onglet perdait ce texte en
        cours de frappe. Pas de fetch réseau au montage.
      */}
      <div hidden={activeTab !== "photos"}>
        <CoachClientPhotosView
          client={client}
          photos={photos}
          compareSets={photoSets}
          saveCompetitionSettings={saveCompetitionSettings}
          sendPhotoFeedback={sendPhotoFeedback}
        />
      </div>

      {/*
        `hidden` : deux formulaires à vrai risque ici. CoachReplyForm (dans
        chaque CheckinCard) a un textarea de réponse au client, et
        ReplyForm (dans ClientCorrectionsReplySection) cumule un upload
        vidéo en cours + des annotations horodatées ajoutées une à une
        avant l'envoi. Changer d'onglet en pleine rédaction d'une réponse
        démontait toutes les CheckinCard (donc toutes les réponses en cours,
        pas seulement celle visible) et perdait tout ce qui n'était pas
        encore envoyé côté corrections. Pas de fetch réseau au montage.
      */}
      <div hidden={activeTab !== "checkins"}>
        <div>
          <div className="ep-stack" style={{ marginBottom: 20 }}>
            {checkinsWithAverages.length > 0 && (
              <div className="ep-group">
                {checkinsWithAverages.map(({ checkin, averages }, i) => (
                  <CheckinCard key={checkin.id} checkin={checkin} dailyAverages={averages} open={i === firstPendingCheckin} />
                ))}
              </div>
            )}
            <CheckinDaySettings clientId={client.id} currentDay={client.checkin_day} />
          </div>

          <ClientCorrectionsReplySection
            corrections={corrections}
            clientId={client.id}
            sendCorrectionFeedback={sendCorrectionFeedback}
          />
        </div>
      </div>

      {/*
        `hidden` : CoachClientTasksView a le champ texte du nouveau rappel
        (label) et le textarea du message de motivation (motivationText).
        Taper l'un ou l'autre puis changer d'onglet par réflexe perdait la
        saisie. Pas de fetch réseau au montage.
      */}
      <div hidden={activeTab !== "rappels"}>
        <CoachClientTasksView
          clientId={client.id}
          initialTasks={tasks}
          createClientTask={createClientTask}
          deleteClientTask={deleteClientTask}
          sendMotivationMessage={sendMotivationMessage}
        />
      </div>
    </div>
  );
}
