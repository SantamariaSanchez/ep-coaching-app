import { getT } from "@/lib/i18n-server";
import AppFeedbackCard from "@/components/client/AppFeedbackCard";
import { intlLocale, type Locale } from "@/lib/i18n";
import { INSTAGRAM_URL } from "@/lib/brand-links";
import { isOn, type AppSetup } from "@/lib/app-setup";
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
import { HomeHeader, NowCard, NutritionMini, Shortcuts, TodayPair, TodoList, TrainingMini } from "@/components/client/home/HomeToday";
import {
  TrendingDown, TrendingUp, Minus, Star, ChevronRight, Flame,
  Dumbbell, Apple, Trophy, HelpCircle, BookOpen, Crown, GraduationCap, Lock,
  Map, ClipboardCheck, Image as ImageIcon, UtensilsCrossed, Video, Lightbulb, Sunrise, CheckCircle2, Circle,
  Gift, Award, ChevronDown,
} from "lucide-react";

// Accueil « Aujourd'hui » de l'espace client (gratuit et coaché), rendu à
// l'identique dans l'aperçu « Voir comme mon client » de la fiche coach : la
// page charge les données de la personne connectée, l'aperçu celles du
// client regardé (lecture seule, `preview`).
//
// Refonte 2026-10-21 (« cohérente, connectée, très efficace ») : le tableau
// de bord du jour qui relie tout, sans surcharge. En haut la salutation et
// la date, note rapide et loupe sur la même ligne ; puis « maintenant » (le
// bloc d'agenda en cours ou le prochain, avec le bon raccourci), la journée
// en une bande, la séance et la nutrition du jour côte à côte, et une seule
// liste « À faire » faite uniquement de ce qui attend vraiment. Les anneaux
// et chiffres de la semaine vivent dans Suivi.

const SHORTCUTS = [
  { href: "/dashboard/client/aujourdhui", icon: Sunrise, label: "Habitudes et journal" },
  { href: "/dashboard/client/communaute/victoires", icon: Trophy, label: "Victoires" },
  { href: "/dashboard/client/communaute/questions", icon: HelpCircle, label: "Questions" },
  { href: "/dashboard/client/communaute/classement", icon: Award, label: "Classement" },
  { href: "/dashboard/client/live", icon: Video, label: "Lives" },
];

// ── Free-tier welcome guide ──────────────────────────────────────────────────

const GUIDE_ITEMS = [
  {
    href: "/dashboard/client/aujourdhui",
    icon: Sunrise,
    title: "Aujourd'hui",
    desc: "Ton programme du jour, tes habitudes et ton journal, au même endroit.",
    locked: false,
  },
  {
    href: "/dashboard/client/program",
    icon: Dumbbell,
    title: "Mon programme",
    desc: "Crée et gère ton programme d'entraînement, en autonomie.",
    locked: false,
  },
  {
    href: "/dashboard/client/logbook",
    icon: BookOpen,
    title: "Logbook",
    desc: "Enregistre tes séances, séries et records personnels.",
    locked: false,
  },
  {
    href: "/dashboard/client/roadmap",
    icon: Map,
    title: "Road Map",
    desc: "Construis tes phases et tes objectifs court/moyen/long terme.",
    locked: false,
  },
  {
    href: "/dashboard/client/nutrition",
    icon: Apple,
    title: "Ma nutrition",
    desc: "Calcule tes besoins et suis tes repas au quotidien.",
    locked: false,
  },
  {
    href: "/dashboard/client/recettes",
    icon: UtensilsCrossed,
    title: "Recettes",
    desc: "Des idées de repas triées par régime, phase et macros.",
    locked: false,
  },
  {
    href: "/dashboard/client/bilan",
    icon: ClipboardCheck,
    title: "Bilan quotidien",
    desc: "Note ton poids, ton sommeil et ton ressenti chaque jour.",
    locked: false,
  },
  {
    href: "/dashboard/client/photos",
    icon: ImageIcon,
    title: "Photos",
    desc: "Suis ta progression physique en photos.",
    locked: false,
  },
  {
    href: "/dashboard/client/communaute/victoires",
    icon: Trophy,
    title: "Victoires",
    desc: "Partage tes réussites (texte ou photo) avec la communauté.",
    locked: false,
  },
  {
    href: "/dashboard/client/communaute/classement",
    icon: Award,
    title: "Classement",
    desc: "Vois où tu te situes parmi les membres les plus actifs.",
    locked: false,
  },
  {
    href: "/dashboard/client/communaute/questions",
    icon: HelpCircle,
    title: "Questions",
    desc: "Pose tes questions et échange avec la communauté.",
    locked: false,
  },
  {
    href: "/dashboard/client/ressources",
    icon: BookOpen,
    title: "Ressources",
    desc: "Guides et lead magnets gratuits, ajoutés régulièrement.",
    locked: false,
  },
  {
    href: "/dashboard/client/abonnement",
    icon: GraduationCap,
    title: "Formations",
    desc: "5 formations à venir (~25h). Réservé aux clients coachés (optionnel).",
    locked: true,
  },
];

async function NoCoachBanner() {
  const t = await getT();
  // Pas une alerte : une proposition. Carte neutre, un seul bouton plein
  // (le contact direct), le reste en lien.
  return (
    <section className="animate-fade-up stagger-1" style={{ marginBottom: 20 }}>
      <div className="ep-card" style={{ padding: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 999, flexShrink: 0,
            background: "var(--ep-accent)", color: "var(--ep-on-accent)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 15, fontWeight: 800, letterSpacing: "-0.02em",
          }}>EP</div>
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--ep-strong)", letterSpacing: "-0.01em" }}>
              {t("Pas encore de coach")}
            </p>
            <p style={{ margin: "2px 0 0", fontSize: 13, color: "rgba(var(--ep-ink-rgb),0.55)", lineHeight: 1.45 }}>
              {t("Écris à Santamaria sur Instagram, ou choisis un autre coach.")}
            </p>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="ep-btn-primary" style={{ textDecoration: "none", fontSize: 14, padding: "11px 12px" }}>
            {t("Lui écrire")}
          </a>
          <Link href="/dashboard/client/coachs" className="ep-btn-secondary" style={{ textDecoration: "none", fontSize: 14, padding: "11px 12px" }}>
            {t("Voir les coachs")}
          </Link>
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
  // Anneau de progression : 44 px, trait de 4, départ en haut.
  const R = 18, C = 2 * Math.PI * R, pct = doneCount / items.length;

  return (
    <section className="animate-fade-up stagger-3" style={{ marginBottom: 20 }}>
      <div className="ep-card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 16px 14px" }}>
          <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden style={{ flexShrink: 0 }}>
            <circle cx="22" cy="22" r={R} fill="none" stroke="rgba(var(--ep-ink-rgb),0.1)" strokeWidth="4" />
            {pct > 0 && (
              <circle cx="22" cy="22" r={R} fill="none" stroke="var(--ep-accent)" strokeWidth="4" strokeLinecap="round"
                strokeDasharray={`${pct * C} ${C}`} transform="rotate(-90 22 22)" />
            )}
            <text x="22" y="26.5" textAnchor="middle" style={{ fontSize: 12.5, fontWeight: 800, fill: "var(--ep-strong)", fontVariantNumeric: "tabular-nums" }}>
              {doneCount}/{items.length}
            </text>
          </svg>
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 700, letterSpacing: "-0.015em", color: "var(--ep-strong)" }}>{t("Tes premiers pas")}</p>
            <p style={{ margin: "2px 0 0", fontSize: 13, color: "rgba(var(--ep-ink-rgb),0.55)" }}>
              {doneCount === 0 ? t("Quatre gestes pour prendre l'appli en main.") : t("Continue, tu y es presque.")}
            </p>
          </div>
        </div>
        {shown.map(({ key, href, title, description, done }) => (
          <Link
            key={key}
            href={href}
            className="ep-row-link"
            style={{
              display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", minHeight: 56,
              textDecoration: "none", borderTop: "1px solid rgba(var(--ep-ink-rgb),0.06)",
            }}
          >
            {done ? (
              <CheckCircle2 size={22} style={{ color: "var(--ep-accent)", flexShrink: 0 }} strokeWidth={2} />
            ) : (
              <Circle size={22} style={{ color: "rgba(var(--ep-ink-rgb),0.22)", flexShrink: 0 }} strokeWidth={1.6} />
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{
                margin: 0, fontSize: 14.5, fontWeight: 600, letterSpacing: "-0.01em",
                color: done ? "rgba(var(--ep-ink-rgb),0.4)" : "var(--ep-strong)",
                textDecoration: done ? "line-through" : "none",
              }}>
                {t(title)}
              </p>
              {!done && (
                <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "rgba(var(--ep-ink-rgb),0.5)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {t(description)}
                </p>
              )}
            </div>
            {!done && <ChevronRight size={16} style={{ color: "rgba(var(--ep-ink-rgb),0.3)", flexShrink: 0 }} />}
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
      subtitle: "Un coach peut aller plus loin avec toi : programme et suivi sur mesure, pas juste des outils en libre-service.",
    };
  }
  if (streakDays >= 7) {
    return {
      title: `${streakDays} jours d'affilée, une vraie régularité`,
      subtitle: "Un coach peut transformer cette constance en résultats concrets, avec un vrai suivi derrière.",
    };
  }
  return {
    title: "Envie d'un coach rien que pour toi ?",
    subtitle: "Un appel de 30 min, sans engagement, pour voir si ça peut t'aider.",
  };
}


// ── Pièces communes ────────────────────────────────────────────────────────────

function dateLabel(date: string, locale: Locale): string {
  const s = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${date}T12:00:00`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

async function StreakMeta({ streakDays }: { streakDays: number }) {
  const t = await getT();
  if (streakDays <= 0) return null;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
      <Flame size={13} strokeWidth={2} style={{ color: "var(--ep-orange)" }} />
      <b style={{ color: "rgba(var(--ep-ink-rgb),0.8)" }}>{streakDays}{" "}{t("j")}</b>{" "}{t("de régularité")}
    </span>
  );
}

async function GuideGrid({ items }: { items: typeof GUIDE_ITEMS }) {
  const t = await getT();
  return (
    <div className="ep-cols-2" style={{ gap: 8 }}>
      {items.map(({ href, icon: Icon, title, desc, locked }) => (
        <Link
          key={href}
          href={href}
          style={{
            display: "flex", alignItems: "center", gap: 12,
            padding: "12px 14px", borderRadius: 14, minHeight: 64,
            background: "var(--ep-s2)",
            border: "1px solid rgba(var(--ep-ink-rgb),0.06)",
            textDecoration: "none",
          }}
        >
          <div style={{
            width: 36, height: 36, borderRadius: 10, flexShrink: 0,
            background: "rgba(var(--ep-ink-rgb),0.07)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Icon size={18} style={{ color: locked ? "rgba(var(--ep-ink-rgb),0.45)" : "var(--ep-strong)" }} strokeWidth={1.8} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--ep-strong)" }}>{t(title)}</p>
              {locked && (
                <span style={{
                  display: "inline-flex", alignItems: "center", gap: 3,
                  fontSize: 9, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase",
                  color: "rgba(var(--ep-ink-rgb),0.4)", border: "1px solid rgba(var(--ep-ink-rgb),0.2)",
                  borderRadius: 999, padding: "1px 7px",
                }}>
                  <Lock size={9} strokeWidth={2} />{" "}{t("Coaching")}
                </span>
              )}
            </div>
            <p style={{ margin: "1px 0 0", fontSize: 12.5, lineHeight: 1.4, color: "rgba(var(--ep-ink-rgb),0.5)" }}>{t(desc)}</p>
          </div>
          <ChevronRight size={14} style={{ color: "rgba(var(--ep-ink-rgb),0.2)", flexShrink: 0 }} />
        </Link>
      ))}
    </div>
  );
}

async function PremiumCta({ pitch }: { pitch: { title: string; subtitle: string } }) {
  const t = await getT();
  return (
    <Link
      href="/dashboard/client/abonnement"
      className="animate-fade-up stagger-4"
      style={{
        display: "flex", alignItems: "center", gap: 14, marginBottom: 16,
        padding: "16px", borderRadius: "var(--radius-md)",
        background: "var(--ep-s2)",
        border: "1px solid rgba(var(--ep-ink-rgb),0.08)", textDecoration: "none",
      }}
    >
      <div style={{ width: 40, height: 40, borderRadius: 12, flexShrink: 0, background: "rgba(var(--ep-gold-rgb),0.14)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Crown size={19} style={{ color: "var(--ep-gold)" }} strokeWidth={1.9} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 14.5, fontWeight: 700, letterSpacing: "-0.01em", color: "var(--ep-strong)" }}>{t(pitch.title)}</p>
        <p style={{ margin: "2px 0 0", fontSize: 12.5, lineHeight: 1.45, color: "rgba(var(--ep-ink-rgb),0.55)" }}>{t(pitch.subtitle)}</p>
      </div>
      <ChevronRight size={16} style={{ color: "rgba(var(--ep-ink-rgb),0.35)", flexShrink: 0 }} />
    </Link>
  );
}

// ── Membre gratuit ──────────────────────────────────────────────────────────

export async function WelcomeGuide({
  hasCoach,
  personalization,
  checklist,
  activityStreak,
  show,
  day,
  locale,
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
  show: { nutrition: boolean; entrainement: boolean };
  day: HomeDayData;
  locale: Locale;
  /** Aperçu coach : aucune lecture côté navigateur (elle serait celle du coach). */
  preview?: boolean;
}) {
  const t = await getT();
  const items = reorderByPriority(GUIDE_ITEMS, personalization.priorityHrefs);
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
        eyebrow={dateLabel(day.date, locale)}
        meta={hasStarted ? <StreakMeta streakDays={activityStreak} /> : <span>{personalization.welcomeSubtitle}</span>}
        tools={<HomeHeaderTools />}
      />

      {!hasCoach && <NoCoachBanner />}
      {hasCoach && !preview && <StagnationBanner />}

      {hasStarted ? (
        <div className="ep-cols-main">
          <div style={{ minWidth: 0 }}>
            {quick && quickAction && !preview && <HomeQuick quick={quick} action={quickAction} />}
            <NowCard day={day} />
          </div>
          <div style={{ minWidth: 0 }}>
            {(show.entrainement || show.nutrition) && (
              <TodayPair>
                {show.entrainement && <TrainingMini day={day} coached={false} />}
                {show.nutrition && <NutritionMini day={day} habits={!!quick?.nutritionHabits} />}
              </TodayPair>
            )}
            <TodoList todos={visibleTodos(day)} />
            <FirstMonthCard data={firstMonth} />
            <StartChecklist items={checklist} hide={visibleTodos(day).some((x) => x.kind === "bilan") ? ["bilan"] : []} />
            <PremiumCta pitch={pitch} />
          </div>
        </div>
      ) : (
        <>
          <StartChecklist items={checklist} />
          {personalization.mythBusters.length > 0 && (
            <section className="animate-fade-up stagger-2" style={{ marginBottom: 24 }}>
              <p className="ep-section-title">{t("On répond direct")}</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {personalization.mythBusters.map((m) => (
                  <div key={m.id} className="ep-card" style={{ padding: "14px 16px", display: "flex", gap: 12, alignItems: "flex-start" }}>
                    <Lightbulb size={16} style={{ color: "var(--ep-accent)", flexShrink: 0, marginTop: 2 }} strokeWidth={1.8} />
                    <div>
                      <p style={{ margin: "0 0 4px", fontSize: 13, fontWeight: 800, color: "var(--ep-ink)" }}>{m.title}</p>
                      <p style={{ margin: 0, fontSize: 12, color: "rgba(var(--ep-ink-rgb),0.5)", lineHeight: 1.6 }}>{m.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Le catalogue de l'appli : ouvert pour un nouveau, replié ensuite. */}
      <details className="animate-fade-up stagger-3 ep-home-details" style={{ marginBottom: 16 }}>
        <summary style={{ listStyle: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 36, marginBottom: 8 }}>
          <span className="ep-section-title" style={{ margin: 0 }}>{t("Ce qui est disponible")}</span>
          <ChevronDown size={15} style={{ color: "rgba(var(--ep-ink-rgb),0.4)" }} />
        </summary>
        <GuideGrid items={items} />
      </details>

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
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 800, color, whiteSpace: "nowrap" }}>
      <Icon size={13} strokeWidth={2} />
      {delta > 0 ? "+" : ""}{delta.toLocaleString("fr-FR")}{" "}{t("kg")}
    </span>
  );
}

/** Retour de la semaine du coach, en compact : note, deux lignes, prochaine action. */
async function CoachNoteMini({ note }: { note: CoachNote }) {
  const t = await getT();
  return (
    <section className="animate-fade-up stagger-3" style={{ marginBottom: 16 }}>
      <p className="ep-section-title" style={{ marginBottom: 8 }}>{t("Retour de ton coach")}</p>
      <Link href="/dashboard/client/messages" className="ep-card" style={{ display: "block", padding: "14px 16px", textDecoration: "none" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 6 }}>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 800, color: "var(--ep-ink)" }}>
            {t("Bilan · Semaine")}{" "}{note.week_number ?? "·"}
          </p>
          {note.rating != null && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 900, color: "var(--ep-warn)" }}>
              <Star size={11} fill="var(--ep-warn)" style={{ color: "var(--ep-warn)" }} />
              {note.rating}
              <span style={{ fontSize: 10, fontWeight: 500, color: "rgba(var(--ep-warn-rgb),0.55)" }}>/10</span>
            </span>
          )}
        </div>
        {note.observations && (
          <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: "rgba(var(--ep-ink-rgb),0.7)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {note.observations}
          </p>
        )}
        {note.next_actions && (
          <p style={{ margin: "8px 0 0", fontSize: 12, lineHeight: 1.45, color: "rgba(var(--ep-ink-rgb),0.6)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            <b style={{ color: "var(--ep-accent)" }}>{t("À faire")} :</b>{" "}{note.next_actions}
          </p>
        )}
      </Link>
    </section>
  );
}

/** Poids de départ → actuel, en une ligne (le détail vit dans Suivi). */
async function ProgressRow({ start, current, goal }: { start: number | null; current: number | null; goal: string | null }) {
  const t = await getT();
  // Sans pesée récente, rien à montrer ici (la courbe vit dans Suivi).
  if (current == null) return null;
  const delta = start != null && current != null ? parseFloat((current - start).toFixed(1)) : null;
  const good =
    delta == null || delta === 0 || !goal ? null
    : goal === "Perte de poids" ? delta < 0
    : goal === "Prise de muscle" ? delta > 0
    : null; // "Muscle sec" et autres : sens ambigu, pas de couleur plutôt qu'une couleur fausse
  const kg = (v: number | null) => (v != null ? `${v.toLocaleString("fr-FR")} ${t("kg")}` : "···");
  return (
    <section className="animate-fade-up stagger-4" style={{ marginBottom: 16 }}>
      <p className="ep-section-title" style={{ marginBottom: 8 }}>{t("Ma progression")}</p>
      <Link href="/dashboard/client/progress" className="ep-card" style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 16px", textDecoration: "none" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 900, color: "var(--ep-ink)", fontVariantNumeric: "tabular-nums" }}>
            <span style={{ color: "rgba(var(--ep-ink-rgb),0.5)", fontWeight: 700 }}>{kg(start)}</span>
            {" → "}
            {kg(current)}
          </p>
          {goal && <p style={{ margin: "2px 0 0", fontSize: 11.5, color: "rgba(var(--ep-ink-rgb),0.45)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{goal}</p>}
        </div>
        {delta != null && <WeightDelta delta={delta} good={good} />}
        <ChevronRight size={15} style={{ color: "rgba(var(--ep-ink-rgb),0.25)", flexShrink: 0 }} />
      </Link>
    </section>
  );
}

function HomeQuick({ quick, action }: { quick: HomeQuickData; action: QuickAction }) {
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
    />
  );
}

// ── Client accompagné ───────────────────────────────────────────────────────

export async function CoachedHome({
  profile,
  thisWeekCheckin,
  latestNote,
  activityStreak,
  trialDaysLeft,
  appSetup,
  locale,
  day,
  checklist = [],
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
  activityStreak: number;
  trialDaysLeft: number | null;
  appSetup: AppSetup;
  locale: Locale;
  day: HomeDayData;
  /** Checklist de départ (premières semaines seulement, sinon vide). */
  checklist?: OnboardingChecklistItem[];
  /** Aperçu coach : rien ne se recharge ni ne s'écrit. */
  preview?: boolean;
}) {
  const t = await getT();
  const weeksSinceStart = profile?.start_date
    ? Math.max(0, Math.floor((new Date(`${day.date}T12:00:00`).getTime() - new Date(`${profile.start_date}T12:00:00`).getTime()) / (7 * 86400000)))
    : null;
  const showTraining = isOn(appSetup, "entrainement");
  const showNutrition = isOn(appSetup, "nutrition");

  return (
    <div className="page-transition ep-page-wide" style={{ padding: "20px 16px 100px", position: "relative" }}>
      {!preview && <HomeAutoRefresh />}
      <HomeHeader
        eyebrow={dateLabel(day.date, locale)}
        meta={
          <>
            <StreakMeta streakDays={activityStreak} />
            {weeksSinceStart != null && (
              <span>
                {t("Sem.")}{" "}{weeksSinceStart + 1}{" "}{t("de coaching")}
              </span>
            )}
            {trialDaysLeft != null && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--ep-accent)", fontWeight: 800 }}>
                <Gift size={13} strokeWidth={2} />
                {t("Essai")} : {trialDaysLeft}{" "}{trialDaysLeft > 1 ? t("jours restants") : t("jour restant")}
              </span>
            )}
          </>
        }
        tools={<HomeHeaderTools />}
      />

      {/* Grand écran : la journée à gauche, séance, nutrition et à faire à
          droite. Téléphone : dans l'ordre de lecture. */}
      <div className="ep-cols-main">
        <div style={{ minWidth: 0 }}>
          {quick && quickAction && !preview && <HomeQuick quick={quick} action={quickAction} />}
          <NowCard day={day} />
          {latestNote && <div className="hidden min-[1000px]:block"><CoachNoteMini note={latestNote} /></div>}
        </div>
        <div style={{ minWidth: 0 }}>
          {(showTraining || showNutrition) && (
            <TodayPair>
              {showTraining && <TrainingMini day={day} coached />}
              {showNutrition && <NutritionMini day={day} coached habits={!!quick?.nutritionHabits} />}
            </TodayPair>
          )}
          <TodoList todos={visibleTodos(day)} />
          {latestNote && <div className="min-[1000px]:hidden"><CoachNoteMini note={latestNote} /></div>}
          <FirstMonthCard data={firstMonth} />
          <StartChecklist items={checklist} hide={visibleTodos(day).some((x) => x.kind === "bilan") ? ["bilan"] : []} />
          <ProgressRow start={profile?.weight_start ?? null} current={thisWeekCheckin?.weight ?? null} goal={profile?.goal ?? null} />
          <Shortcuts title="Raccourcis" items={SHORTCUTS} />
        </div>
      </div>
    </div>
  );
}
