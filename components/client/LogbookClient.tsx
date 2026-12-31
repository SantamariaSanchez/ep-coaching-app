"use client";

import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { intlLocale } from "@/lib/i18n";
import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChevronRight,
  Plus,
  Upload,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useStartSession } from "@/hooks/useStartSession";
import type { ProgramWithDays } from "@/utils/programs";
import type { Session, SessionWithSets, PersonalRecord } from "@/utils/sessions";
import type { CheckIn } from "@/utils/checkins";
import { Play, TrendingUp, Scale, ChevronDown } from "lucide-react";
import ExerciseProgressionChart from "@/components/ui/ExerciseProgressionChart";
import HighlightsStrip from "@/components/ui/HighlightsStrip";
import YearCardRow from "@/components/client/YearCardRow";
import Pic from "@/components/ui/Pic";
import { sessionPic } from "@/lib/pics";
import { accessoriesForSession, ALWAYS_ACCESSORIES } from "@/lib/session-accessories";
import ClientProgressCharts from "@/components/ui/ClientProgressCharts";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import SessionHistoryCard from "@/components/ui/SessionHistoryCard";

interface Props {
  program: ProgramWithDays | null;
  sessions: SessionWithSets[];
  records: PersonalRecord[];
  isFree?: boolean;
  subNavScope?: "client" | "coach-moi";
  activeSession?: Session | null;
  /** Poids/adherence issus des check-ins — fusionne l'ancienne page Progression ici */
  checkins?: CheckIn[];
  /** Limite de séances chargées par la page (10 par défaut, plus avec ?historique=tout). */
  historyLimit?: number;
  /** true quand la page a chargé tout l'historique (?historique=tout). */
  showingAllHistory?: boolean;
  /** L'historique complet a été demandé mais n'a pas pu être lu. */
  historyError?: boolean;
  /** Bagage choisi par exercice (exercise_library.accessories) : affiché sur
   *  la carte de chaque séance, AVANT d'aller à la salle. */
  accessoriesByName?: Record<string, string[]>;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="ep-section-title">
      {children}
    </h2>
  );
}

function StartSessionButton({
  dayLabel,
  programId,
  muscleGroups,
  lastSession,
  sessionBasePath,
  bag,
}: {
  dayLabel: string;
  programId: string;
  muscleGroups: string[];
  lastSession: Session | null;
  sessionBasePath: string;
  /** Accessoires précis demandés par la séance (hors trépied et shaker). */
  bag: string[];
}) {
  const t = useT();
  const lang = intlLocale(useLocale());
  const { start, loading, error: startError } = useStartSession(sessionBasePath);

  // Une ligne : la dernière fois, puis ce qu'il faut glisser dans le sac.
  const sub = [
    lastSession && new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(lastSession.session_date + "T12:00:00")),
    bag.length > 0 && `${t("dans le sac :")} ${bag.map((a) => t(a).toLowerCase()).join(", ")}`,
  ].filter(Boolean).join(", ");

  function handleStart() {
    start({ dayLabel, programId, muscleGroups });
  }

  return (
    <div>
    <button
      onClick={handleStart}
      disabled={loading}
      className="ep-play-row group disabled:opacity-50"
    >
      <Pic name={sessionPic(dayLabel, muscleGroups)} size={44} />
      <span className="ep-tile-text">
        <strong>{dayLabel}</strong>
        {sub && <small className="block first-letter:uppercase">{sub}</small>}
      </span>
      <span className="ep-play-btn" aria-label={t("Démarrer")}>
        {loading
          ? <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          : <Play size={16} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />}
      </span>
    </button>
    {startError && (
      <p className="text-xs text-red-400 mt-1.5 px-1">{startError}</p>
    )}
    </div>
  );
}

function FreeSessionButton({ sessionBasePath, primary = false }: { sessionBasePath: string; primary?: boolean }) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const [dayLabel, setDayLabel] = useState("");
  const { start, loading, error: startError } = useStartSession(sessionBasePath);

  function handleStart() {
    // Le texte tapé sert aussi à cibler l'échauffement (voir
    // warmupTypes dans lib/warmup-data.ts) — d'où l'intérêt de
    // demander "dos triceps" plutôt que de figer "Séance libre".
    start({ dayLabel: dayLabel.trim() || "Séance libre", muscleGroups: [] });
  }

  if (asking) {
    return (
      <div className="py-2">
        <div className="flex gap-2">
          <input
            autoFocus
            value={dayLabel}
            onChange={(e) => setDayLabel(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleStart(); } }}
            placeholder={t("Ex. Dos triceps quad")} aria-label={t("Nom de la séance")}
            className="ep-input flex-1"
          />
          <button
            onClick={handleStart}
            disabled={loading}
            className="ep-btn-primary"
          >
            {loading ? "…" : t("Démarrer")}
          </button>
        </div>
        {startError && (
          <p className="text-xs text-red-400 mt-1.5">{startError}</p>
        )}
      </div>
    );
  }

  if (primary) {
    return (
      <button onClick={() => setAsking(true)} className="ep-play-hero">
        <span className="flex-1 min-w-0 text-left">
          <span className="ep-play-hero-title">{t("Séance libre")}</span>
          <span className="block text-[15px] mt-2">{t("Tu choisis tes exercices au fil de la séance.")}</span>
        </span>
        <span className="ep-play-btn ep-play-btn--lg" aria-hidden>
          <Play size={20} fill="currentColor" strokeWidth={0} style={{ marginLeft: 3 }} />
        </span>
      </button>
    );
  }

  return (
    <button onClick={() => setAsking(true)} className="ep-play-row">
      <span className="ep-play-add" aria-hidden><Plus size={20} strokeWidth={1.8} /></span>
      <span className="ep-tile-text"><strong>{t("Séance libre")}</strong></span>
    </button>
  );
}

// ── Import depuis Hevy / Strong ──────────────────────────────────────────────

interface ImportSuccess {
  ok: true;
  sessionsImported: number;
  setsImported: number;
  sessionsSkipped: number;
  source: string;
  programCreated: boolean;
}

function ImportLogbookButton() {
  const t = useT();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportSuccess | { ok: false; error: string } | null>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setImporting(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/client/import-logbook", {
        method: "POST",
        body: formData,
      });

      let json: Record<string, unknown> | null = null;
      try {
        json = await res.json();
      } catch {
        // Réponse non-JSON (erreur de plateforme, timeout, payload trop gros) —
        // pas de quoi planter silencieusement, on affiche le statut HTTP.
        setResult({ ok: false, error: `Import impossible (erreur ${res.status}). Réessaie dans un instant.` });
        return;
      }

      if (!res.ok) {
        setResult({ ok: false, error: (json?.error as string) ?? `Import impossible (erreur ${res.status}).` });
      } else {
        setResult({ ok: true, ...(json as Omit<ImportSuccess, "ok">) });
        router.refresh();
      }
    } catch (e) {
      console.error("Import logbook fetch error:", e);
      setResult({ ok: false, error: "Import impossible, vérifie ta connexion." });
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="mb-8">
      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        aria-label={t("Importer un fichier CSV")}
        className="hidden"
        onChange={handleFile}
      />
      <button
        onClick={() => inputRef.current?.click()}
        disabled={importing}
        className="w-full flex items-center justify-center gap-2 min-h-11 px-4 text-sm font-medium text-(--ep-muted) hover:text-(--ep-ink)/80 transition-colors disabled:opacity-50"
      >
        {importing ? (
          <div className="w-4 h-4 border-2 border-(--ep-ink)/40 border-t-transparent rounded-full animate-spin" />
        ) : (
          <Upload size={14} strokeWidth={1.8} />
        )}
        {t("Importer mon historique (Hevy / Strong)")}
      </button>

      {result && result.ok && (
        <div className="flex items-start gap-2.5 bg-green-500/10 border border-green-500/20 rounded-xl px-4 py-3 mt-2.5">
          <CheckCircle2 size={14} className="text-green-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-green-400">
            {result.sessionsImported}{" "}{t("séance")}{result.sessionsImported !== 1 ? "s" : ""}{" "}{t("importée")}
            {result.sessionsImported !== 1 ? "s" : ""} ({result.setsImported}{" "}{t("sets) depuis")}{" "}
            {result.source === "hevy" ? t("Hevy") : t("Strong")}.
            {result.sessionsSkipped > 0 &&
              ` ${result.sessionsSkipped} déjà importée${result.sessionsSkipped !== 1 ? "s" : ""}, ignorée${result.sessionsSkipped !== 1 ? "s" : ""}.`}
            {result.programCreated && (
              <>
                {" "}{t("Ton programme a été reconstruit à partir de ton historique.")}{" "}
                <Link href="/dashboard/client/program" className="underline font-semibold">
                  {t("va le voir")}
                </Link>.
              </>
            )}
          </p>
        </div>
      )}
      {result && !result.ok && (
        <div className="flex items-start gap-2.5 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 mt-2.5">
          <AlertCircle size={14} className="text-red-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-red-400">{result.error}</p>
        </div>
      )}
    </div>
  );
}
export default function LogbookClient({
  program,
  sessions,
  records,
  isFree,
  subNavScope = "client",
  activeSession,
  checkins = [],
  historyLimit = 10,
  showingAllHistory = false,
  historyError = false,
  accessoriesByName = {},
}: Props) {
  const t = useT();
  const quiet = useQuietFood();
  const router = useRouter();
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const sessionBasePath =
    subNavScope === "coach-moi" ? "/dashboard/coach/moi/logbook" : "/dashboard/client/logbook";

  // Redirect immédiat si une séance active est détectée en localStorage —
  // contourne le Router Cache Next.js qui peut servir une version périmée du
  // logbook sans le banner server-side.
  useEffect(() => {
    const id = localStorage.getItem("ep-active-session-id");
    if (id) {
      router.replace(`${sessionBasePath}/session/${id}`);
    }
  }, [sessionBasePath, router]);

  // Map day_label → last session
  const lastSessionByDay: Record<string, Session> = {};
  for (const s of sessions) {
    if (!(s.day_label in lastSessionByDay)) {
      lastSessionByDay[s.day_label] = s;
    }
  }

  return (
    <div className="px-4 pt-1 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <div className="ep-page-head" style={{ paddingTop: 10 }}><h1 className="ep-page-title">{t("Logbook")}</h1></div>

      {/* ── Séance en cours ── */}
      {activeSession && (
        <Link
          href={`${sessionBasePath}/session/${activeSession.id}`}
          className="ep-now-playing mb-6"
        >
          <span className="flex-1 min-w-0">
            <span className="ep-hero-kicker">{t("Séance en cours")}</span>
            <span className="ep-play-hero-title" style={{ marginTop: 4 }}>{activeSession.day_label}</span>
          </span>
          <span className="ep-eq" aria-hidden><i /><i /><i /></span>
          <ChevronRight size={22} aria-hidden />
        </Link>
      )}

      {/* ── Démarrer une séance ── */}
      <section className="mb-8">
        <div className="ep-play-list">
          {program?.days.map((day) => {
            const muscleGroups = [
              ...new Set(
                day.exercises
                  .map((e) => e.muscle_group)
                  .filter(Boolean) as string[]
              ),
            ];
            const lastSession = lastSessionByDay[day.day_label] ?? null;
            const bag = accessoriesForSession(day.exercises.map((e) => e.name), accessoriesByName)
              .map((a) => a.accessory)
              .filter((a) => !ALWAYS_ACCESSORIES.some((al) => al.accessory === a));
            return (
              <StartSessionButton
                bag={bag}
                key={day.id}
                dayLabel={day.day_label}
                programId={program.id}
                muscleGroups={muscleGroups}
                lastSession={lastSession}
                sessionBasePath={sessionBasePath}
              />
            );
          })}

          {(!program || program.days.length === 0) && (
            isFree
              ? <Link href="/dashboard/client/program" className="ep-btn-primary w-full mb-3">{t("Créer mon programme")}</Link>
              : <p className="px-1 pb-2 text-sm leading-relaxed text-(--ep-muted)">{t("Ton programme arrive. En attendant, tu peux faire une séance libre.")}</p>
          )}

          <FreeSessionButton sessionBasePath={sessionBasePath} primary={!isFree && (!program || program.days.length === 0)} />
        </div>
      </section>

      <YearCardRow sessions={sessions} />

      <HighlightsStrip records={records} />

      {/* ── Mes dernières séances ── */}
      {/* Dépliage sur place (séries, PR, notes, ressentis) plutôt qu'un
          simple lien : retrouver ce qui a été fait une séance passée ne
          demande plus d'ouvrir une autre page. Le récap complet reste à un
          tap ("Ouvrir le récap"). */}
      {sessions.length > 0 && (
        <section className="mb-8">
          <SectionLabel>{t("Historique")}</SectionLabel>
          <div className="ep-past">
            {(showingAllHistory ? sessions : sessions.slice(0, 3)).map((s) => (
              <SessionHistoryCard
                key={s.id}
                session={s}
                recapHref={`${sessionBasePath}/session/${s.id}`}
              />
            ))}
          </div>
          {/* La liste était plafonnée à 10 séances sans aucun moyen de
              remonter plus loin. Le lien n'apparaît que si la limite est
              atteinte : moins de séances, tout est déjà affiché. */}
          {/* Historique complet demandé mais illisible : on le dit, les
              dernières séances restent affichées juste au-dessus. */}
          {historyError && (
            <div className="mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/25 rounded-xl px-4 py-3">
              <AlertCircle size={14} className="text-red-400 flex-shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-red-300">
                  {t("Impossible de charger tout ton historique pour le moment. Tes dernières séances sont affichées.")}
                </p>
                <Link
                  href={`${sessionBasePath}?historique=tout`}
                  className="inline-block mt-1.5 text-[11px] font-semibold uppercase tracking-widest text-red-300 hover:text-red-200 transition-colors"
                >
                  {t("Réessayer")}
                </Link>
              </div>
            </div>
          )}
          {!showingAllHistory && !historyError && sessions.length > 3 && (
            <Link
              href={`${sessionBasePath}?historique=tout`}
              className="ep-btn-secondary w-full mt-3" style={{ textDecoration: "none" }}
            >
              {t("Voir tout l'historique")}
            </Link>
          )}
          {showingAllHistory && (
            <div className="mt-3 flex flex-col items-center gap-1">
              {sessions.length >= historyLimit && (
                <p className="text-[11px] text-(--ep-muted) text-center">
                  {t("Les")}{" "}{historyLimit}{" "}{t("séances les plus récentes sont affichées.")}
                </p>
              )}
              <Link
                href={sessionBasePath}
                className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-strong) transition-colors py-2"
              >
                {t("Revenir aux dernières séances")}
              </Link>
            </div>
          )}
        </section>
      )}

      {/* ── Ma progression ── */}
      {/* Replié (audit 2026-11-13) : la progression ne s'ouvre qu'à la demande. */}
      <details className="ep-disclosure mb-3">
        <summary>
          <span className="ep-disclosure-icon" aria-hidden><TrendingUp size={20} strokeWidth={1.9} /></span>
          <span className="ep-disclosure-text">{t("Progression par exercice")}</span>
          <ChevronDown size={16} className="ep-disclosure-chev" aria-hidden />
        </summary>
        <div className="pb-4">
          <ExerciseProgressionChart sessions={sessions} records={records} />
        </div>
      </details>

      {!quiet && checkins.length > 0 && (
        <details className="ep-disclosure">
          <summary>
            <span className="ep-disclosure-icon" aria-hidden><Scale size={20} strokeWidth={1.9} /></span>
            <span className="ep-disclosure-text">{t("Poids et nutrition")}</span>
            <ChevronDown size={16} className="ep-disclosure-chev" aria-hidden />
          </summary>
          <div className="pb-4">
            <ClientProgressCharts checkins={checkins} />
          </div>
        </details>
      )}

      <div className="mt-6">
        <ImportLogbookButton />
      </div>
    </div>
  );
}
