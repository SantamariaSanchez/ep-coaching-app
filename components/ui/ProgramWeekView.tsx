"use client";

// Page « Mon programme » (client coaché, membre gratuit, coach pour lui-même
// et aperçu « Voir comme mon client »). Version condensée (retour d'Emmanuel,
// 2026-10-28) : seulement le nécessaire, les jours, la séance (nom), les exos
// (séries × reps, repos), la durée estimée, les accessoires et la salle de la
// séance. Aucune consigne ni note longue ici : elles vivent dans le logbook,
// pendant la séance. Une séance tient sur un écran de téléphone.

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, Link2, Pencil } from "lucide-react";
import { minutesLabel } from "@/lib/client-home";
import Pic from "@/components/ui/Pic";
import { musclePic, sessionPic } from "@/lib/pics";
import { useT } from "@/components/i18n/I18nProvider";
import type { Exercise, ProgramDay, ProgramWithDays } from "@/utils/programs";
import type { ProgramWeekContext } from "@/utils/program-week";
import {
  WEEKDAY_LONG,
  addDaysIso,
  doneDates,
  equipmentForDay,
  estimateMinutes,
  isoWeekday,
  sessionOfDay,
  catchUpSession,
  plannedDate,
  shortHour,
} from "@/lib/program-week";
import { formatRest, unitShort } from "@/lib/program-sheet";
import { toBlocks } from "@/components/program-builder/ProgramExerciseList";
import { useStartSession } from "@/hooks/useStartSession";
import MoveSession from "@/components/ui/MoveSession";

function norm(v: string): string {
  return v.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
}

type T = ReturnType<typeof useT>;

/** « Aujourd'hui », « Demain », « Dans 3 jours », « Hier »... */
function relativeDay(t: T, today: string, date: string): string {
  const d = daysBetween(today, date);
  if (d === 0) return t("Aujourd'hui");
  if (d === 1) return t("Demain");
  if (d === -1) return t("Hier");
  return d > 0 ? t("Dans {n} jours", { n: d }) : t("Il y a {n} jours", { n: -d });
}

const NBSP = " ";

function ExerciseRow({ ex, tag, restShown }: { ex: Exercise; tag: string | null; restShown: string | null }) {
  const t = useT();
  const unit = unitShort(ex.reps_unit);
  const target = ex.sets && ex.reps ? `${ex.sets} × ${ex.reps}${NBSP}${unit}` : ex.sets ? `${ex.sets} ${t("séries")}` : ex.reps ? `${ex.reps} ${unit}` : null;
  return (
    <li className="ep-exo">
      <Pic name={musclePic(ex.muscle_group)} size={52} />
      <span className="ep-exo-name">{tag && <b>{tag}</b>}{ex.name}</span>
      <span className="ep-exo-target">
        <strong>{target ?? t("à définir")}</strong>
        {restShown && <small>{t("repos")} {restShown}</small>}
      </span>
    </li>
  );
}

function ExerciseList({ day }: { day: ProgramDay }) {
  const t = useT();
  const blocks = toBlocks(day.exercises);
  return (
    <div className="ep-group">
      {blocks.map((b, bi) => (
        <ul key={bi} className="ep-exo-block" data-linked={b.label ? "true" : undefined}>
          {b.label && <li className="ep-exo-label"><Link2 size={14} aria-hidden /> {t(b.label)}</li>}
          {b.items.map(({ ex, tag }, ii) => (
            <ExerciseRow
              key={ex.id}
              ex={ex}
              tag={tag}
              // Dans un superset, le repos ne compte qu'après le dernier.
              restShown={!b.label || ii === b.items.length - 1 ? formatRest(ex.rest_seconds) : null}
            />
          ))}
        </ul>
      ))}
    </div>
  );
}

// ── Bouton démarrer ──────────────────────────────────────────────────────────

function StartButton({
  day,
  programId,
  sessionBasePath,
  resume,
  done,
}: {
  day: ProgramDay;
  programId: string;
  sessionBasePath: string;
  resume: boolean;
  done: boolean;
}) {
  const t = useT();
  const { start, loading, error } = useStartSession(sessionBasePath);
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <button
        type="button"
        disabled={loading}
        onClick={() =>
          start({
            dayLabel: day.day_label,
            programId,
            muscleGroups: [...new Set(day.exercises.map((ex) => ex.muscle_group).filter(Boolean) as string[])],
          })
        }
        className="ep-hero-btn"
      >
        {loading && <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />}
        {loading ? t("Ouverture…") : resume ? t("Reprendre") : done ? t("Refaire") : t("Démarrer")}
      </button>
      {error && <p role="alert" style={{ margin: "8px 0 0", fontSize: 13, fontWeight: 600 }}>{t(error)}</p>}
    </div>
  );
}

// ── Données par séance ───────────────────────────────────────────────────────

type DayInfo = {
  day: ProgramDay;
  minutes: number | null;
  equipment: string[];
  done: boolean;
  resume: boolean;
  /** Date de la séance cette semaine (null : sans jour fixe). */
  date: string | null;
  missed: boolean;
};

type Featured = { id: string; kind: "today" | "left" | "next" | "free" | "nextweek"; date: string | null } | null;

// ── Carte séance (héros) ─────────────────────────────────────────────────────

function SessionCard({
  info,
  featured,
  nextAfter,
  program,
  ctx,
  sessionBasePath,
  gymsHref,
  canMove,
  onSelect,
  editHref,
}: {
  editHref?: string;
  info: DayInfo;
  featured: Featured;
  nextAfter: { info: DayInfo; date: string | null } | null;
  program: ProgramWithDays;
  ctx: ProgramWeekContext;
  sessionBasePath: string;
  gymsHref: string;
  canMove: boolean;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  const { day, minutes, done, resume, missed } = info;
  const isFeatured = featured?.id === day.id;
  const again = isFeatured && featured?.kind === "nextweek";
  const date = again ? featured!.date : info.date;
  // Prise à la place d'une séance déjà faite, elle garde le créneau du jour.
  const slotDay = date === ctx.today ? program.days.find((d) => d.weekday === isoWeekday(ctx.today)) ?? day : day;
  const slot = ctx.slots[slotDay.id] ?? null;
  // Salle de la séance : celle rattachée à la séance, sinon la salle de la fiche.
  const dayGym = day.gym_id ? ctx.trainingGyms.find((g) => g.id === day.gym_id) ?? null : null;
  const gymLabel = dayGym ? [dayGym.name, dayGym.city && !dayGym.name.toLowerCase().includes(dayGym.city.toLowerCase()) ? dayGym.city : null].filter(Boolean).join(", ") : ctx.gym?.name ?? null;
  const when = resume
    ? t("Séance en cours")
    : date
      ? relativeDay(t, ctx.today, date) + (slot ? ` ${t("à")} ${shortHour(slot.start)}` : "")
      : t("Quand tu veux");
  const kicker = done && !resume ? t("Séance faite") : missed && !again ? t("Pas encore faite cette semaine") : when;

  return (
    <>
      <section className="ep-hero" data-quiet={(done && !resume) || undefined} aria-label={day.day_label}>
        {!(done && !resume) && <Pic name={sessionPic(day.day_label, day.exercises.map((e) => e.muscle_group))} size={104} bare className="ep-hero-pic" />}
        <div className="ep-hero-text">
          <span className="ep-hero-kicker">{kicker}</span>
          <h2 className="ep-hero-title">{day.day_label}</h2>
          <span className="ep-hero-meta">
            <span>{day.exercises.length} {day.exercises.length > 1 ? t("exercices") : t("exercice")}</span>
            {minutes != null && <span>{minutesLabel(minutes)}</span>}
            {gymLabel && <span className="truncate">{gymLabel}</span>}
          </span>
        </div>
        {day.exercises.length > 0 && (
          <div className="ep-hero-actions">
            <StartButton day={day} programId={program.id} sessionBasePath={sessionBasePath} resume={resume} done={done} />
            {canMove && !done && (
              <MoveSession
                dayId={day.id}
                days={program.days.map((d) => ({ id: d.id, label: d.day_label, weekday: d.weekday ?? null }))}
                todayDow={isoWeekday(ctx.today)}
                variant="icon"
              />
            )}
          </div>
        )}
      </section>

      {done && !resume && nextAfter && (
        <button type="button" onClick={() => onSelect(nextAfter.info.day.id)} className="ep-tile ep-tile-row">
          <span className="ep-tile-text">
            <small>{t("Prochaine")}{nextAfter.date ? `, ${relativeDay(t, ctx.today, nextAfter.date).toLowerCase()}` : ""}</small>
            <strong>{nextAfter.info.day.day_label}</strong>
          </span>
          <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
        </button>
      )}

      <section className="ep-sec">
        <div className="ep-sec-head">
          <h2>{t("Exercices")}</h2>
          {editHref
            ? <Link href={`${editHref}?seance=${program.days.findIndex((d) => d.id === day.id)}`} className="ep-round-btn" aria-label={t("Modifier")} title={t("Modifier")}><Pencil size={18} aria-hidden /></Link>
            : !gymLabel && <Link href={gymsHref}>{t("Ajouter ma salle")}</Link>}
        </div>
        {day.exercises.length === 0 ? <div className="ep-group"><p className="ep-group-empty">{t("Aucun exercice")}</p></div> : <ExerciseList day={day} />}
      </section>
    </>
  );
}

// ── Bande des 7 jours ────────────────────────────────────────────────────────

function WeekStrip({ ctx, ordered, selectedId, onSelect }: {
  ctx: ProgramWeekContext;
  ordered: DayInfo[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  const todayDow = isoWeekday(ctx.today);
  const unplaced = ordered.filter((i) => !i.day.weekday);
  return (
    <>
      <ol className="ep-week" data-pick="true" aria-label={t("Cette semaine")}>
        {[1, 2, 3, 4, 5, 6, 7].map((wd) => {
          const on = ordered.filter((i) => i.day.weekday && i.date && isoWeekday(i.date) === wd).sort((a, b) => Number(b.done) - Number(a.done));
          const first = on[0];
          const n = parseInt(addDaysIso(ctx.weekStart, wd - 1).slice(8, 10), 10);
          const picked = on.some((i) => i.day.id === selectedId);
          const inner = (
            <>
              <span>{t(WEEKDAY_LONG[wd]).charAt(0)}</span>
              <i>{first?.done ? <Check size={18} strokeWidth={3} aria-hidden /> : n}</i>
            </>
          );
          return (
            <li key={wd} data-today={wd === todayDow || undefined} data-done={first?.done || undefined}
              data-planned={(first && !first.done && !first.missed && first.date === addDaysIso(ctx.weekStart, wd - 1)) || undefined} data-picked={picked || undefined}>
              {first ? (
                <button
                  type="button"
                  aria-pressed={picked}
                  aria-label={`${t(WEEKDAY_LONG[wd])} : ${first.day.day_label}${first.done ? `, ${t("faite")}` : first.missed ? `, ${t("pas encore faite")}` : ""}`}
                  onClick={() => onSelect(on[(on.findIndex((i) => i.day.id === selectedId) + 1) % on.length].day.id)}
                >
                  {inner}
                </button>
              ) : <div>{inner}</div>}
            </li>
          );
        })}
      </ol>
      {unplaced.length > 0 && (
        <div className="ep-chips">
          {unplaced.map((i) => (
            <button key={i.day.id} type="button" onClick={() => onSelect(i.day.id)} aria-pressed={selectedId === i.day.id} className="ep-chip">
              {i.done && <Check size={14} strokeWidth={3} aria-hidden />}{i.day.day_label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function ProgramWeekView({
  program,
  ctx,
  sessionBasePath,
  gymsHref,
  canMove = false,
  topCard,
  editHref,
}: {
  /** Espace de création du programme : crayon à côté des exercices. */
  editHref?: string;
  program: ProgramWithDays;
  ctx: ProgramWeekContext;
  sessionBasePath: string;
  gymsHref: string;
  /** Conservé pour compatibilité des appelants : la page ne propose plus de caler la séance. */
  agendaHref?: string;
  eyebrow: string;
  /** Propose « Décaler » sur chaque séance (le client ou le coach pour son propre programme). */
  canMove?: boolean;
  /** Carte d'adaptation (moins de séances), sous la séance du jour. */
  topCard?: React.ReactNode;
}) {
  const todayDow = isoWeekday(ctx.today);

  const infos: DayInfo[] = useMemo(() => {
    const doneOn = doneDates(program.days, ctx.doneThisWeek);
    const todo = sessionOfDay(program.days, ctx.doneThisWeek, ctx.today);
    return program.days.map((day) => {
      const planned = day.weekday ? plannedDate(day.weekday, ctx.today, program.created_at) : null;
      const done = doneOn.has(day.id);
      const resume = ctx.openSessionLabel != null && norm(ctx.openSessionLabel) === norm(day.day_label)
        && !program.days.some((d) => d !== day && d.weekday === todayDow && norm(d.day_label) === norm(day.day_label));
      return {
        day,
        minutes: estimateMinutes(day.exercises),
        equipment: equipmentForDay(day.exercises, ctx.equipmentByName),
        done,
        resume,
        // Faite : le jour où elle l'a vraiment faite. Proposée aujourd'hui : aujourd'hui.
        date: doneOn.get(day.id) ?? (day.id === todo?.id ? ctx.today : planned),
        missed: !!planned && planned < ctx.today && !done && !resume && day.id !== todo?.id,
      };
    });
  }, [program.days, program.created_at, ctx, todayDow]);

  // Ordre de la semaine : jours placés d'abord (lundi → dimanche), puis les
  // séances sans jour fixe dans l'ordre du programme.
  const ordered = useMemo(
    () => [...infos].sort((a, b) => (a.day.weekday ?? 99) - (b.day.weekday ?? 99) || a.day.position - b.day.position),
    [infos]
  );

  // Séance mise en avant : celle en cours, celle d'aujourd'hui, sinon la
  // prochaine pas faite cette semaine, sinon une sans jour fixe pas faite,
  // sinon la première de la semaine prochaine.
  const featured: Featured = useMemo(() => {
    const resume = infos.find((i) => i.resume);
    if (resume) return { id: resume.day.id, kind: "today", date: ctx.today };
    const today = sessionOfDay(program.days, ctx.doneThisWeek, ctx.today);
    if (today) return { id: today.id, kind: "today", date: ctx.today };
    const left = catchUpSession(program.days, ctx.doneThisWeek, ctx.today, program.created_at);
    if (left) return { id: left.id, kind: "left", date: null };
    const next = ordered.find((i) => i.day.weekday && i.day.weekday > todayDow && !i.done);
    if (next) return { id: next.day.id, kind: "next", date: next.date };
    const free = ordered.find((i) => !i.day.weekday && !i.done);
    if (free) return { id: free.day.id, kind: "free", date: null };
    const first = ordered.find((i) => i.day.weekday);
    if (first?.day.weekday) return { id: first.day.id, kind: "nextweek", date: addDaysIso(ctx.weekStart, 7 + first.day.weekday - 1) };
    return ordered[0] ? { id: ordered[0].day.id, kind: "free", date: null } : null;
  }, [infos, ordered, todayDow, program.days, program.created_at, ctx.doneThisWeek, ctx.today, ctx.weekStart]);

  const [selectedId, setSelectedId] = useState<string | null>(featured?.id ?? null);
  const selected = infos.find((i) => i.day.id === selectedId) ?? infos.find((i) => i.day.id === featured?.id) ?? null;

  // Après une séance faite : la suivante (cette semaine, sinon la semaine prochaine).
  const nextAfter = useMemo(() => {
    if (!selected) return null;
    const upcoming = ordered.find((i) => i.day.weekday && i.day.weekday > todayDow && !i.done && i.day.id !== selected.day.id);
    if (upcoming) return { info: upcoming, date: upcoming.date };
    const first = ordered.find((i) => i.day.weekday && i.day.id !== selected.day.id);
    return first?.day.weekday ? { info: first, date: addDaysIso(ctx.weekStart, 7 + first.day.weekday - 1) } : null;
  }, [ordered, selected, todayDow, ctx.weekStart]);

  function select(id: string) {
    setSelectedId(id);
    requestAnimationFrame(() => document.getElementById("ep-program-session")?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  }

  return (
    <div className="ep-stack">
      <WeekStrip ctx={ctx} ordered={ordered} selectedId={selected?.day.id ?? null} onSelect={select} />
      {selected && (
        <div id="ep-program-session" className="ep-stack scroll-mt-16">
          <SessionCard
            key={selected.day.id}
            info={selected}
            featured={featured}
            nextAfter={nextAfter}
            program={program}
            ctx={ctx}
            sessionBasePath={sessionBasePath}
            gymsHref={gymsHref}
            canMove={canMove}
            onSelect={select}
            editHref={editHref}
          />
        </div>
      )}
      {topCard}
    </div>
  );
}
