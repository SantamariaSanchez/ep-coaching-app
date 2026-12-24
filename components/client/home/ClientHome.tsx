import VitalRings from "@/components/client/home/VitalRings";
import FoodFlame from "@/components/nutrition/FoodFlame";
import { getFoodFlame } from "@/lib/food-streak-server";
import type { PicName } from "@/lib/pics";
import { getT } from "@/lib/i18n-server";
import AppFeedbackCard from "@/components/client/AppFeedbackCard";
import { intlLocale, type Locale } from "@/lib/i18n";
import { INSTAGRAM_URL } from "@/lib/brand-links";
import { hiddenSegments, isOn, type AppSetup } from "@/lib/app-setup";
import { derivePersona } from "@/lib/persona";
import { homeQuickActions, type HomeActionIcon } from "@/lib/home-actions";
import type { MemberPreferences } from "@/lib/personalization";
import Link from "next/link";
import type { Profile } from "@/utils/auth";
import type { CheckIn } from "@/utils/checkins";
import type { CoachNote } from "@/utils/notes";
import { reorderByPriority, type derivePersonalization } from "@/lib/personalization";
import type { OnboardingChecklistItem } from "@/lib/onboarding-checklist";
import { visibleTodos, type HomeDayData } from "@/lib/client-home";
import StagnationBanner from "@/components/client/StagnationBanner";
import FirstMonthCard from "@/components/client/home/FirstMonthCard";
import type { FirstMonth } from "@/lib/first-month";
import HomeQuickBilan from "@/components/tracking/HomeQuickBilan";
import type { HomeQuickData } from "@/lib/tracking-home-server";
import type { QuickAction } from "@/components/tracking/QuickBilan";
import { HomeAutoRefresh, HomeHeaderTools } from "@/components/client/home/HomeClient";
import { DayList, HomeHeader, NutritionTile, TodoList, TrainingHero, WeekRow } from "@/components/client/home/HomeToday";
import { QuickActions, type QuickActionItem } from "@/components/client/home/HomeSignature";
import {
  TrendingDown, TrendingUp, Minus, ChevronRight, CheckCircle2, Circle, ChevronDown,
  } from "lucide-react";

// Accueil « Aujourd'hui » de l'espace client (gratuit et coaché), rendu à
// l'identique dans l'aperçu « Voir comme mon client » de la fiche coach : la
// page charge les données de la personne connectée, l'aperçu celles du
// client regardé (lecture seule, `preview`).
//
// Refonte 2026-12-23 (« au niveau des SaaS de nos jours, arrête le trop
// verbeux ») : la séance d'abord, dans la seule carte de couleur, puis ce qui
// attend, la nutrition, la journée. Chaque info n'apparaît qu'une fois, et
// chaque écran n'a qu'un bouton plein.

const SHORTCUTS = [
  { href: "/dashboard/client/communaute/victoires", pic: "trophee" as const, label: "Victoires" },
  { href: "/dashboard/client/communaute/questions", pic: "messages" as const, label: "Questions" },
  { href: "/dashboard/client/communaute/classement", pic: "medaille" as const, label: "Classement" },
  { href: "/dashboard/client/live", pic: "video" as const, label: "Lives" },
];

// Raccourcis choisis d'après le profil (lib/home-actions.ts), sans ce que
// l'écran montre déjà.
const ACTION_PICS: Record<HomeActionIcon, PicName> = {
  plus: "haltere", utensils: "bol", clipboard: "bilan", message: "messages",
  chart: "progres", photo: "photo", trophy: "trophee", medal: "medaille", heart: "coeur",
  activity: "chrono", heartpulse: "coeur", footprints: "basket", basket: "courses",
  lightbulb: "idee", calendar: "agenda", sunrise: "soleil",
};

// Déjà sur l'écran ou dans la barre du bas.
const ON_SCREEN = ["seance", "manger", "bilan", "agenda", "message_coach", "progres"];

function quickActions(
  show: { nutrition: boolean; entrainement: boolean },
  coached: boolean,
  setup: AppSetup | null | undefined,
  prefs: MemberPreferences | null | undefined,
): QuickActionItem[] {
  const focus = setup || prefs ? derivePersona({ role: "client", setup: setup ?? null, prefs: prefs ?? null }).focus : null;
  return homeQuickActions({ focus, show, coached, hidden: hiddenSegments(setup ?? null, "client"), max: 10 })
    .filter((a) => !ON_SCREEN.includes(a.id))
    .slice(0, 6)
    .map((a) => ({ href: a.href, label: a.label, pic: ACTION_PICS[a.icon] }));
}

// ── Free-tier welcome guide ──────────────────────────────────────────────────

const GUIDE_ITEMS = [
  { href: "/dashboard/client/program", pic: "haltere" as const, label: "Mon programme" },
  { href: "/dashboard/client/nutrition", pic: "bol" as const, label: "Ma nutrition" },
  { href: "/dashboard/client/recettes", pic: "courses" as const, label: "Recettes" },
  { href: "/dashboard/client/logbook", pic: "logbook" as const, label: "Logbook" },
  { href: "/dashboard/client/bilan", pic: "bilan" as const, label: "Bilan quotidien" },
  { href: "/dashboard/client/roadmap", pic: "carte" as const, label: "Road Map" },
  { href: "/dashboard/client/photos", pic: "photo" as const, label: "Photos" },
  { href: "/dashboard/client/communaute/victoires", pic: "trophee" as const, label: "Victoires" },
  { href: "/dashboard/client/communaute/questions", pic: "messages" as const, label: "Questions" },
];

async function NoCoachBanner() {
  const t = await getT();
  return (
    <section className="ep-sec animate-fade-up stagger-4">
      <div className="ep-tile">
        <p className="ep-tile-title">{t("Pas encore de coach")}</p>
        <p className="ep-tile-sub">{t("Écris à Santamaria sur Instagram, ou choisis un autre coach.")}</p>
        <div className="ep-tile-actions">
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="ep-btn-secondary">{t("Lui écrire")}</a>
          <Link href="/dashboard/client/coachs" className="ep-btn-secondary">{t("Voir les coachs")}</Link>
        </div>
      </div>
    </section>
  );
}

/**
 * Checklist de départ, en une seule carte compacte. `hide` : étapes déjà
 * proposées ailleurs sur l'écran (le bilan du jour dans « À faire »), comptées
 * mais pas répétées.
 */
async function StartChecklist({ items, hide = [] }: { items: OnboardingChecklistItem[]; hide?: string[] }) {
  const t = await getT();
  if (items.length === 0) return null;
  const doneCount = items.filter((i) => i.done).length;
  // Tout fait : plus rien à montrer (la carte « bien joué » restait à vie).
  if (doneCount === items.length) return null;
  const shown = items.filter((i) => i.done || !hide.includes(i.key));
  return (
    <section className="ep-sec animate-fade-up stagger-3">
      <div className="ep-sec-head">
        <h2>{t("Tes premiers pas")}</h2>
        <span>{doneCount} {t("sur")} {items.length}</span>
      </div>
      <span className="ep-meter" data-strong="true" style={{ margin: "0 0 12px" }}><i style={{ width: `${Math.round((doneCount / items.length) * 100)}%` }} /></span>
      <div className="ep-group">
        {shown.map(({ key, href, title, done }) => (
          <Link key={key} href={href} className="ep-group-row" data-done={done || undefined}>
            {done ? <CheckCircle2 size={22} strokeWidth={2} className="ep-group-icon" aria-hidden /> : <Circle size={22} strokeWidth={1.6} className="ep-group-icon" aria-hidden />}
            <span className="ep-group-text"><strong>{t(title)}</strong></span>
            {!done && <ChevronRight size={18} className="ep-tile-chev" aria-hidden />}
          </Link>
        ))}
      </div>
    </section>
  );
}

// Item 42 : le CTA premium était un texte générique identique pour tout le
// monde, tout le temps. Ici la relance s'appuie sur un signal comportemental
// concret plutôt qu'un calendrier — priorité à ce qui est le plus parlant
// pour CE membre à CET instant.
function upsellPitch(
  checklist: OnboardingChecklistItem[],
  streakDays: number
): { title: string; subtitle: string } {
  const allDone = checklist.length > 0 && checklist.every((i) => i.done);
  if (allDone) {
    return {
      title: "Tu as fait le tour de l'appli gratuite",
      subtitle: "La suite, c'est un programme et un suivi faits pour toi.",
    };
  }
  if (streakDays >= 7) {
    return {
      title: "Tu es régulière, un coach peut t'emmener plus loin",
      subtitle: "Un appel de 30 min, sans engagement.",
    };
  }
  return {
    title: "Envie d'un coach rien que pour toi ?",
    subtitle: "Un appel de 30 min, sans engagement.",
  };
}


// ── Pièces communes ────────────────────────────────────────────────────────────

export function dateLabel(date: string, locale: Locale): string {
  const s = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric" }).format(new Date(`${date}T12:00:00`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** La flamme de l'accueil, absente si le suivi des repas est coupé. */
export async function HomeFlame({ userId, on = true }: { userId: string; on?: boolean }) {
  const flame = on ? await getFoodFlame(userId) : null;
  return flame ? <FoodFlame flame={flame} /> : null;
}

async function PremiumCta({ pitch }: { pitch: { title: string; subtitle: string } }) {
  const t = await getT();
  return (
    <Link href="/dashboard/client/abonnement" className="ep-tile ep-tile-row animate-fade-up stagger-4">
      <span className="ep-tile-text">
        <strong>{t(pitch.title)}</strong>
        <small>{t(pitch.subtitle)}</small>
      </span>
      <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
    </Link>
  );
}

// ── Membre gratuit ──────────────────────────────────────────────────────────

export async function WelcomeGuide({
  hasCoach,
  personalization,
  checklist,
  activityStreak,
  flame,
  show,
  day,
  locale,
  appSetup = null,
  prefs = null,
  preview = false,
  quick = null,
  quickAction,
  askFeedback = false,
  firstMonth = null,
}: {
  /** Avis volontaire sur l'appli (C78), voir lib/app-feedback.ts. */
  askFeedback?: boolean;
  /** « Ton premier mois » (jour 21 à 45), voir lib/first-month.ts. */
  firstMonth?: FirstMonth | null;
  quick?: HomeQuickData | null;
  quickAction?: QuickAction;
  firstName: string;
  hasCoach: boolean;
  personalization: ReturnType<typeof derivePersonalization>;
  checklist: OnboardingChecklistItem[];
  activityStreak: number;
  flame?: React.ReactNode;
  show: { nutrition: boolean; entrainement: boolean };
  day: HomeDayData;
  locale: Locale;
  /** Réglages Mon appli et préférences : choisissent les actions rondes. */
  appSetup?: AppSetup | null;
  prefs?: MemberPreferences | null;
  /** Aperçu coach : aucune lecture côté navigateur (elle serait celle du coach). */
  preview?: boolean;
}) {
  const t = await getT();
  const items = reorderByPriority(GUIDE_ITEMS, personalization.priorityHrefs);
  // Le bilan a déjà sa carte sur l'écran : pas une deuxième ligne « À faire ».
  const todos = visibleTodos(day).filter((x) => !(quick && !preview && x.kind === "bilan"));
  const pitch = upsellPitch(checklist, activityStreak);
  // Dès la première vraie action (ou dès qu'il y a quelque chose de prévu :
  // agenda, programme, diète), l'accueil devient le tableau de bord du jour.
  // Avant, seule la checklist de démarrage et le guide s'affichent, pour ne
  // pas lui proposer deux fois les mêmes premières actions.
  const hasStarted =
    checklist.some((i) => i.done) || day.blocks.length > 0 || day.training.hasProgram || day.nutrition.hasPlan;
  return (
    <div className="page-transition ep-page-medium" style={{ padding: "20px 16px 100px" }}>
      {!preview && <HomeAutoRefresh />}
      <HomeHeader
        date={dateLabel(day.date, locale)}
        tools={<HomeHeaderTools>{flame}</HomeHeaderTools>}
      />
      {hasCoach && !preview && <StagnationBanner />}

      {hasStarted ? (
        <div className="ep-cols-main">
          <div className="ep-stack">
            <VitalRings day={day} quick={quick ?? null} show={{ nutrition: show.nutrition, training: show.entrainement }} />
            {show.entrainement && <TrainingHero day={day} coached={false} />}
            {show.entrainement && <WeekRow day={day} />}
            {quick && quickAction && !preview && <HomeQuick quick={quick} action={quickAction} />}
            {show.nutrition && <NutritionTile day={day} habits={!!quick?.nutritionHabits} />}
          </div>
          <div className="ep-stack">
            <TodoList todos={todos} />
            <DayList day={day} />
            <QuickActions title="Raccourcis" items={quickActions(show, hasCoach, appSetup, prefs)} />
            <StartChecklist items={checklist} hide={["bilan"]} />
            <FirstMonthCard data={firstMonth} />
            {hasCoach ? null : <NoCoachBanner />}
            <PremiumCta pitch={pitch} />
          </div>
        </div>
      ) : (
        <div className="ep-stack">
          <StartChecklist items={checklist} />
          {personalization.mythBusters.length > 0 && (
            <section className="ep-sec animate-fade-up stagger-2">
              <div className="ep-sec-head"><h2>{t("On répond direct")}</h2></div>
              <div className="ep-group">
                {personalization.mythBusters.map((m) => (
                  <details key={m.id} className="ep-home-details ep-qa">
                    <summary>{m.title}<ChevronDown size={18} aria-hidden /></summary>
                    <p>{m.body}</p>
                  </details>
                ))}
              </div>
            </section>
          )}
          <QuickActions title="Explorer l'appli" items={items} />
          {!hasCoach && <NoCoachBanner />}
        </div>
      )}

      {!hasStarted && <PremiumCta pitch={pitch} />}
      {askFeedback && !preview && <AppFeedbackCard />}
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

async function WeightDelta({ delta, good }: { delta: number; good: boolean | null }) {
  const t = await getT();
  const Icon = delta === 0 ? Minus : delta < 0 ? TrendingDown : TrendingUp;
  const color =
    good === true ? "var(--ep-ok)"
    : good === false ? "var(--ep-accent)"
    : "rgba(var(--ep-ink-rgb),0.5)";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 600, color, whiteSpace: "nowrap" }}>
      <Icon size={13} strokeWidth={2} />
      {delta > 0 ? "+" : ""}{delta.toLocaleString("fr-FR")}{" "}{t("kg")}
    </span>
  );
}

/** Retour de la semaine du coach : la note, deux lignes, la prochaine action. */
async function CoachNoteMini({ note }: { note: CoachNote }) {
  const t = await getT();
  return (
    <section className="ep-sec animate-fade-up stagger-3">
      <div className="ep-sec-head">
        <h2>{t("Retour de ton coach")}</h2>
        {note.rating != null && <span>{note.rating}/10</span>}
      </div>
      <Link href="/dashboard/client/messages" className="ep-tile">
        {note.observations && <p className="ep-note">{note.observations}</p>}
        {note.next_actions && <p className="ep-note" data-strong="true">{note.next_actions}</p>}
      </Link>
    </section>
  );
}

/** Poids de départ et actuel, en une ligne (le détail vit dans Suivi). */
async function ProgressRow({ start, current, goal }: { start: number | null; current: number | null; goal: string | null }) {
  const t = await getT();
  // Sans pesée récente, rien à montrer ici (la courbe vit dans Suivi).
  if (current == null) return null;
  const delta = start != null ? parseFloat((current - start).toFixed(1)) : null;
  const good =
    delta == null || delta === 0 || !goal ? null
    : goal === "Perte de poids" ? delta < 0
    : goal === "Prise de muscle" ? delta > 0
    : null; // "Muscle sec" et autres : sens ambigu, pas de couleur plutôt qu'une couleur fausse
  return (
    <Link href="/dashboard/client/progress" className="ep-tile ep-tile-row animate-fade-up stagger-4">
      <span className="ep-tile-text">
        <small>{t("Mon poids")}</small>
        <strong style={{ fontVariantNumeric: "tabular-nums" }}>{current.toLocaleString("fr-FR")} {t("kg")}</strong>
      </span>
      {delta != null && <WeightDelta delta={delta} good={good} />}
      <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
    </Link>
  );
}

export function HomeQuick({ quick, action, bilanHref, trackerHref }: { quick: HomeQuickData; action: QuickAction; bilanHref?: string; trackerHref?: string }) {
  return (
    <HomeQuickBilan
      today={quick.today}
      existing={quick.existing}
      action={action}
      fields={quick.fields}
      extraFields={[]}
      minimum={quick.minimum}
      isWeighDay={quick.isWeighDay}
      nextWeighLabel={quick.nextWeighLabel}
      lastWeight={quick.lastWeight}
      lastSleep={quick.lastSleep}
      autoSteps={quick.autoSteps}
      tone={quick.tone}
      doneAtLoad={quick.doneAtLoad}
      summary={quick.summary}
      bilanHref={bilanHref}
      trackerHref={trackerHref}
    />
  );
}

// ── Client accompagné ───────────────────────────────────────────────────────

export async function CoachedHome({
  profile,
  thisWeekCheckin,
  latestNote,
  flame,
  trialDaysLeft,
  appSetup,
  locale,
  day,
  checklist = [],
  prefs = null,
  preview = false,
  quick = null,
  quickAction,
  firstMonth = null,
}: {
  /** « Ton premier mois » (jour 21 à 45), voir lib/first-month.ts. */
  firstMonth?: FirstMonth | null;
  /** Saisie rapide du jour (moteur de tracking), absente en aperçu coach. */
  quick?: HomeQuickData | null;
  quickAction?: QuickAction;
  profile: Profile | null;
  thisWeekCheckin: CheckIn | null;
  latestNote: CoachNote | null;
  flame?: React.ReactNode;
  trialDaysLeft: number | null;
  appSetup: AppSetup;
  locale: Locale;
  day: HomeDayData;
  /** Checklist de départ (premières semaines seulement, sinon vide). */
  checklist?: OnboardingChecklistItem[];
  prefs?: MemberPreferences | null;
  /** Aperçu coach : rien ne se recharge ni ne s'écrit. */
  preview?: boolean;
}) {
  const t = await getT();
  const todos = visibleTodos(day).filter((x) => !(quick && !preview && x.kind === "bilan"));
  const showTraining = isOn(appSetup, "entrainement");
  const showNutrition = isOn(appSetup, "nutrition");

  return (
    <div className="page-transition ep-page-wide" style={{ padding: "20px 16px 100px", position: "relative" }}>
      {!preview && <HomeAutoRefresh />}
      <HomeHeader
        date={dateLabel(day.date, locale)}
        meta={
          trialDaysLeft != null
            ? <span className="ep-streak">{t("Essai")} : {trialDaysLeft}{" "}{trialDaysLeft > 1 ? t("jours restants") : t("jour restant")}</span>
            : null
        }
        tools={<HomeHeaderTools>{flame}</HomeHeaderTools>}
      />

      <div className="ep-cols-main">
        <div className="ep-stack">
          <VitalRings day={day} quick={quick ?? null} show={{ nutrition: showNutrition, training: showTraining }} />
          {showTraining && <TrainingHero day={day} coached />}
          {showTraining && <WeekRow day={day} />}
          {quick && quickAction && !preview && <HomeQuick quick={quick} action={quickAction} />}
          {showNutrition && <NutritionTile day={day} coached habits={!!quick?.nutritionHabits} />}
        </div>
        <div className="ep-stack">
          <TodoList todos={todos} />
          {latestNote && <CoachNoteMini note={latestNote} />}
          <DayList day={day} />
          <QuickActions title="Raccourcis" items={quickActions({ entrainement: showTraining, nutrition: showNutrition }, true, appSetup, prefs)} />
          <StartChecklist items={checklist} hide={["bilan"]} />
          <FirstMonthCard data={firstMonth} />
          <ProgressRow start={profile?.weight_start ?? null} current={thisWeekCheckin?.weight ?? null} goal={profile?.goal ?? null} />
          <QuickActions title="Communauté" items={SHORTCUTS} />
        </div>
      </div>
    </div>
  );
}
