import { mealPic, sessionPic, type PicName } from "@/lib/pics";
import MyAvatar from "@/components/ui/MyAvatar";
import Pic from "@/components/ui/Pic";
import Link from "next/link";
import { getT } from "@/lib/i18n-server";
import { AGENDA_ICON_MAP } from "@/lib/agenda-presets";
import { formatSteps } from "@/lib/agenda-engine";
import { minutesLabel, pickNow, type HomeBlock, type HomeDayData, type HomeTodo } from "@/lib/client-home";
import { HomeStartSession } from "@/components/client/home/HomeClient";
import { homePaths } from "@/lib/home-paths";
import MoveSession from "@/components/ui/MoveSession";
import { isoWeekday, shortHour, WEEKDAY_SHORT } from "@/lib/program-week";
import {
  Check, ChevronDown, ChevronRight, Circle, CheckCircle2, Clock, Dumbbell, Footprints, Moon, PencilLine, Sparkles, UtensilsCrossed, type LucideIcon,
} from "lucide-react";

// Accueil « Aujourd'hui » (refonte 2026-12-23) : une seule grande carte de
// couleur, la séance, avec le seul bouton plein de l'écran. Chaque info
// n'apparaît qu'une fois : l'agenda liste, il ne répète pas les boutons.
// Données calculées par lib/client-home.ts ; ici, uniquement l'affichage.

const KIND_ICON: Record<string, LucideIcon> = {
  seance: Dumbbell,
  repas: UtensilsCrossed,
  trajet: Footprints,
  travail: AGENDA_ICON_MAP.travail,
  autre: Sparkles,
};

function blockIcon(b: Pick<HomeBlock, "icon" | "kind" | "label">): LucideIcon {
  if (/r[ée]veil/i.test(b.label)) return Moon;
  return (b.icon && AGENDA_ICON_MAP[b.icon]) || KIND_ICON[b.kind] || Clock;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, "\u00a0");
}

// ── En-tête ──────────────────────────────────────────────────────────────

export function HomeHeader({ title, date, meta, tools }: {
  title: string;
  date: string;
  meta?: React.ReactNode;
  tools?: React.ReactNode;
}) {
  return (
    <header className="ep-home-head animate-fade-up">
      <MyAvatar className="md:hidden" />
      <h1 className="ep-title-xl">{title}</h1>
      {tools}
      <p className="ep-home-date"><span>{date}</span>{meta}</p>
    </header>
  );
}

// ── La semaine, en sept jours ────────────────────────────────────────────

export async function WeekRow({ day }: { day: HomeDayData }) {
  const t = await getT();
  if (!day.training.hasProgram && !day.training.week.some((d) => d.done)) return null;
  const today = isoWeekday(day.date);
  return (
    <ol className="ep-week animate-fade-up" aria-label={t("Tes séances de la semaine")}>
      {day.training.week.map((d) => (
        <li key={d.weekday} data-today={d.weekday === today || undefined} data-done={d.done || undefined} data-planned={(d.planned && !d.done && d.weekday >= today) || undefined}>
          <span>{t(WEEKDAY_SHORT[d.weekday]).charAt(0)}</span>
          <i aria-label={d.done ? t("Séance faite") : d.planned ? t("Séance prévue") : undefined}>
            {d.done && <Check size={16} strokeWidth={3} aria-hidden />}
          </i>
        </li>
      ))}
    </ol>
  );
}

// ── La séance du jour ────────────────────────────────────────────────────

export async function TrainingHero({ day, coached, self = false }: { day: HomeDayData; coached: boolean; self?: boolean }) {
  const t = await getT();
  const P = homePaths(self);
  const tr = day.training;
  const s = tr.today;

  if (s && s.state !== "done") {
    return (
      <section className="ep-hero animate-fade-up stagger-1">
        <Pic name={sessionPic(s.dayLabel, s.muscleGroups)} size={104} bare className="ep-hero-pic" />
        <Link href={P.program} className="ep-hero-text">
          <span className="ep-hero-kicker">
            {s.state === "resume" ? t("Séance en cours") : s.time ? `${t("Ta séance à")} ${shortHour(s.time)}` : t("Ta séance")}
          </span>
          <span className="ep-hero-title">{s.dayLabel}</span>
          <span className="ep-hero-meta">
            <span>{s.exercises} {s.exercises > 1 ? t("exercices") : t("exercice")}</span>
            {s.minutes ? <span>{minutesLabel(s.minutes)}</span> : null}
          </span>
        </Link>
        <div className="ep-hero-actions">
          <HomeStartSession session={s} base={P.logbook} />
          <MoveSession dayId={s.dayId} days={tr.schedule} todayDow={isoWeekday(day.date)} variant="icon" />
        </div>
      </section>
    );
  }

  const next = tr.next ? `${tr.next.label}, ${t(tr.next.when)}${tr.next.time ? ` ${shortHour(tr.next.time)}` : ""}` : null;
  const calm = s
    ? { pic: "medaille" as const, title: `${s.dayLabel}, ${t("c'est fait")}`, sub: next, href: P.logbook, cta: null }
    : tr.next
      ? { pic: "lune" as const, title: t("Jour de repos"), sub: next ? `${t("Prochaine")} : ${next}` : null, href: P.program, cta: null }
      : tr.hasProgram
        ? { pic: "trophee" as const, title: t("Semaine bouclée"), sub: t("Toutes tes séances sont faites."), href: P.program, cta: null }
        : coached
          ? { pic: "haltere" as const, title: t("Programme en préparation"), sub: t("Ton coach s'en occupe."), href: P.logbook, cta: t("Séance libre") }
          : { pic: "haltere" as const, title: self ? t("Crée ton programme") : t("Choisis ton programme"), sub: self ? t("Quatre réponses et tes séances sont prêtes.") : t("Prêt à l'emploi, tu commences aujourd'hui."), href: P.program, cta: self ? t("Créer") : t("Choisir") };
  return (
    <Link href={calm.href} className="ep-tile ep-tile-row animate-fade-up stagger-1">
      <Pic name={calm.pic} size={56} />
      <span className="ep-tile-text">
        <strong>{calm.title}</strong>
        {calm.sub && <small>{calm.sub}</small>}
      </span>
      {calm.cta ? <span className="ep-pill-btn">{calm.cta}</span> : <ChevronRight size={18} className="ep-tile-chev" aria-hidden />}
    </Link>
  );
}

// ── Nutrition ────────────────────────────────────────────────────────────

function Meter({ value, max, strong = false }: { value: number; max: number; strong?: boolean }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return <span className="ep-meter" data-strong={strong || undefined}><i style={{ width: `${pct}%` }} /></span>;
}

export async function NutritionTile({ day, coached = false, habits = false, self = false }: { day: HomeDayData; coached?: boolean; habits?: boolean; self?: boolean }) {
  const t = await getT();
  const P = homePaths(self);
  const n = day.nutrition;
  const href = n.next ? `${P.nutrition}?repas=${n.next.slot}` : P.nutrition;
  const nextLine = n.next
    ? { label: t(n.next.label), when: n.next.when === "late" ? t("À cocher") : n.next.when === "now" ? t("Maintenant") : n.next.time }
    : null;

  if (!n.target && !(habits && n.hasPlan)) {
    return (
      <Link href={href} className="ep-tile ep-tile-row animate-fade-up stagger-2">
        <Pic name="bol" size={56} />
        <span className="ep-tile-text">
          <strong>{coached ? t("Diète en préparation") : t("Calcule tes besoins")}</strong>
          <small>{coached ? t("Ton coach s'en occupe.") : t("Une minute, et tu sais quoi viser.")}</small>
        </span>
        <span className="ep-pill-btn">{coached ? t("Noter un repas") : t("Calculer")}</span>
      </Link>
    );
  }
  // Relation à l'alimentation signalée, ou suivi sans chiffres : le repas seul.
  const noteBar = (
    <Link href={`${P.nutrition}?noter=1`} className="ep-searchbar animate-fade-up stagger-2">
      <PencilLine size={20} strokeWidth={1.8} aria-hidden />
      <span>{t("Qu'est-ce que t'as mangé ?")}</span>
    </Link>
  );
  if (habits || !n.target) {
    return (
      <>
      <Link href={href} className="ep-tile ep-tile-row animate-fade-up stagger-2">
        <Pic name={n.next ? mealPic(n.next.label, n.next.time) : "bol"} size={56} />
        <span className="ep-tile-text">
          <strong>{nextLine ? nextLine.label : t("Repas du jour")}</strong>
          <small>{nextLine ? nextLine.when : t("Tous les repas sont cochés")}</small>
        </span>
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </Link>
      {self && noteBar}
      </>
    );
  }
  return (
    <>
    <Link href={href} className="ep-tile animate-fade-up stagger-2">
          <span className="ep-kcal">
            <strong>{fmt(n.eaten.kcal)}</strong>
            <small>{t("sur")} {fmt(n.target.kcal)} kcal</small>
          </span>
          <Meter value={n.eaten.kcal} max={n.target.kcal} strong />
          {n.target.prot > 0 && (
            <span className="ep-kcal-line">
              <span>{t("Protéines")}</span>
              <span>{fmt(n.eaten.prot)} / {fmt(n.target.prot)} g</span>
            </span>
          )}
      <span className="ep-tile-foot">
        {nextLine ? (
          <><Pic name={mealPic(n.next?.label, n.next?.time)} size={44} /><strong>{nextLine.label}</strong><small>{nextLine.when}</small></>
        ) : (
          <strong>{n.hasPlan ? t("Tous les repas sont cochés") : t("Noter un repas")}</strong>
        )}
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </span>
    </Link>
    {noteBar}
    </>
  );
}

// ── La journée (agenda) ──────────────────────────────────────────────────

async function TaskList({ block }: { block: HomeBlock }) {
  const t = await getT();
  if (block.tasks.length === 0) return null;
  const left = block.tasks.filter((x) => !x.done).length;
  return (
    <details className="ep-home-details ep-day-tasks">
      <summary>
        <span>{left > 0 ? `${left} ${left > 1 ? t("tâches à faire") : t("tâche à faire")}` : t("Tâches faites")}</span>
        <ChevronDown size={15} aria-hidden />
      </summary>
      <ul>
        {block.tasks.map((task, i) => (
          <li key={i} data-done={task.done || undefined}>
            {task.done ? <CheckCircle2 size={16} aria-hidden /> : <Circle size={16} aria-hidden />}
            <span>{task.text}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export async function DayList({ day, agendaHref = homePaths().agenda }: { day: HomeDayData; agendaHref?: string }) {
  const t = await getT();
  const now = pickNow(day.blocks, day.now, 3);
  const count = day.blocks.filter((b) => !b.marker).length;

  if (count === 0) {
    return (
      <Link href={agendaHref} className="ep-tile ep-tile-row animate-fade-up stagger-3">
        <Pic name="agenda" size={56} />
        <span className="ep-tile-text">
          <strong>{t("Pose ta journée type")}</strong>
          <small>{t("Repas, séance, travail.")}</small>
        </span>
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </Link>
    );
  }
  // La séance a déjà sa grande carte : l'agenda la garde en ligne, sans bouton.
  const rows = [now.current ?? now.next, ...now.later].filter((b): b is HomeBlock => !!b).slice(0, 3);
  return (
    <section className="ep-sec animate-fade-up stagger-3">
      <div className="ep-sec-head">
        <h2>{t("Ta journée")}</h2>
        <Link href={agendaHref}>{t("Agenda")}</Link>
      </div>
      <div className="ep-group">
        {rows.length === 0 ? (
          <p className="ep-group-empty">{t("Plus rien de prévu aujourd'hui")}</p>
        ) : rows.map((b, i) => {
          const Icon = blockIcon(b);
          const live = i === 0 && !!now.current;
          return (
            <div key={b.id} className="ep-day-item" data-live={live || undefined}>
              <Link href={b.href} className="ep-group-row">
                <Icon size={20} strokeWidth={1.9} className="ep-group-icon" aria-hidden />
                <span className="ep-group-text">
                  <strong>{b.label}</strong>
                  {live && (
                    <small>
                      {now.minutesLeft != null ? `${t("Encore")} ${minutesLabel(now.minutesLeft)}` : t("En cours")}
                      {now.during ? `, ${now.during.label.toLowerCase()}` : ""}
                      {!now.during && b.steps ? `, ${formatSteps(b.steps)} ${t("pas")}` : ""}
                    </small>
                  )}
                </span>
                <span className="ep-group-side">{live ? t("Maintenant") : b.start}</span>
              </Link>
              {live && now.progress != null && <span className="ep-day-progress"><i style={{ width: `${Math.round(now.progress * 100)}%` }} /></span>}
              {live && <TaskList block={b} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ── À faire ──────────────────────────────────────────────────────────────

const TODO_PIC: Record<HomeTodo["kind"], PicName> = {
  message: "messages", tache: "video", checkin: "bilan", bilan: "bilan", victoire: "trophee", cycle: "coeur",
};

/** Rien en attente : rien à l'écran (une carte « tout est à jour » n'apprend rien). */
export async function TodoList({ todos }: { todos: HomeTodo[] }) {
  const t = await getT();
  if (todos.length === 0) return null;
  return (
    <section className="ep-sec animate-fade-up stagger-2">
      <div className="ep-sec-head"><h2>{t("À faire")}</h2></div>
      <div className="ep-group" data-pics>
        {todos.map((todo) => {
          return (
            <Link key={todo.key} href={todo.href} className="ep-group-row">
              <Pic name={todo.kind === "tache" && !/film|vid[ée]o/i.test(todo.label) ? "bilan" : TODO_PIC[todo.kind]} size={44} />
              <span className="ep-group-text">
                <strong>{t(todo.label)}</strong>
                {todo.sub && <small data-urgent={todo.urgent || undefined}>{t(todo.sub)}</small>}
              </span>
              <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

// ── Listes de liens ──────────────────────────────────────────────────────

export type LinkRow = { href: string; label: string; icon: LucideIcon; note?: string };

export async function LinkGroup({ title, items }: { title: string; items: LinkRow[] }) {
  const t = await getT();
  if (items.length === 0) return null;
  return (
    <section className="ep-sec animate-fade-up stagger-4">
      <div className="ep-sec-head"><h2>{t(title)}</h2></div>
      <div className="ep-group">
        {items.map(({ href, label, icon: Icon, note }) => (
          <Link key={href} href={href} className="ep-group-row">
            <Icon size={20} strokeWidth={1.9} className="ep-group-icon" aria-hidden />
            <span className="ep-group-text"><strong>{t(label)}</strong></span>
            {note && <span className="ep-group-side">{t(note)}</span>}
            <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
          </Link>
        ))}
      </div>
    </section>
  );
}
