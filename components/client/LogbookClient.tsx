"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Dumbbell,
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
import { Backpack } from "lucide-react";
import { accessoriesForSession, ALWAYS_ACCESSORIES } from "@/lib/session-accessories";
import ClientProgressCharts from "@/components/ui/ClientProgressCharts";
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

// Pochette de séance (façon Spotify) : un dégradé de la palette EP, choisi
// d'après le nom du jour pour qu'une même séance garde toujours sa couleur.
const SESSION_COVERS = [
  "linear-gradient(140deg, #FDC4C4, #C9787F)",
  "linear-gradient(140deg, #890404, #E01E1E)",
  "linear-gradient(140deg, #3A0B0E, #B00202)",
  "linear-gradient(140deg, #F5EDED, #FDC4C4)",
  "linear-gradient(140deg, #270101, #890404)",
];
function coverFor(label: string): string {
  let h = 0;
  for (let i = 0; i < label.length; i++) h = (h * 31 + label.charCodeAt(i)) >>> 0;
  return SESSION_COVERS[h % SESSION_COVERS.length];
}

function StartSessionButton({
  dayLabel,
  programId,
  muscleGroups,
  lastSession,
  sessionBasePath,
  bag = [],
}: {
  dayLabel: string;
  programId: string;
  muscleGroups: string[];
  lastSession: Session | null;
  sessionBasePath: string;
  /** Accessoires à mettre dans le sac pour cette séance. */
  bag?: string[];
}) {
  const t = useT();
  const { start, loading, error: startError } = useStartSession(sessionBasePath);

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
      <span className="ep-play-cover" style={{ background: coverFor(dayLabel) }} aria-hidden>
        <Dumbbell size={20} strokeWidth={1.8} />
      </span>
      <span className="flex-1 min-w-0 text-left">
        <span className="block text-[15px] font-bold text-(--ep-strong) truncate">{dayLabel}</span>
        {muscleGroups.length > 0 && (
          <span className="block text-xs text-(--ep-ink)/50 truncate">{muscleGroups.join(" · ")}</span>
        )}
        {bag.length > 0 && (
          <span className="mt-1 flex items-start gap-1 text-[11.5px] text-(--ep-ink)/75">
            <Backpack size={12} className="mt-[2px] shrink-0 text-(--ep-accent)" aria-hidden />
            <span className="min-w-0">
              <span className="font-bold">{t("Dans ton sac :")}</span> {bag.map((a) => t(a)).join(" · ")}
            </span>
          </span>
        )}
        {lastSession && (
          <span className="block text-[11px] text-(--ep-ink)/35 mt-0.5">
            {t("Dernier passage :")}{" "}
            {new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(lastSession.session_date + "T12:00:00"))}
          </span>
        )}
      </span>
      <span className="ep-play-btn" aria-label={t("Démarrer")}>
        {loading
          ? <span className="w-4 h-4 border-2 border-(--ep-on-accent) border-t-transparent rounded-full animate-spin" />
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
    // detectWarmupTypes dans lib/warmup-data.ts) — d'où l'intérêt de
    // demander "dos triceps" plutôt que de figer "Séance libre".
    start({ dayLabel: dayLabel.trim() || "Séance libre", muscleGroups: [] });
  }

  if (asking) {
    return (
      <div className="border border-dashed border-(--ep-line)/30 rounded-xl px-4 py-3.5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-(--ep-ink)/40 mb-2">
          {t("Quelle séance veux-tu faire ?")}
        </p>
        <div className="flex gap-2">
          <input
            autoFocus
            value={dayLabel}
            onChange={(e) => setDayLabel(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleStart(); } }}
            placeholder={t("Ex. Dos triceps quad")} aria-label={t("Nom de la séance")}
            className="flex-1 bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-ink)/20 focus:outline-none focus:border-(--ep-accent)/50"
          />
          <button
            onClick={handleStart}
            disabled={loading}
            className="px-4 rounded-lg bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) text-sm font-bold transition-colors"
          >
            {loading ? "…" : t("Démarrer")}
          </button>
        </div>
        <p className="text-xs text-(--ep-ink)/45 mt-2">
          {t("Sert à proposer un échauffement adapté, modifiable ensuite si besoin.")}
        </p>
        {startError && (
          <p className="text-xs text-red-400 mt-1.5">{startError}</p>
        )}
      </div>
    );
  }

  if (primary) {
    return (
      <button onClick={() => setAsking(true)} className="ep-play-hero">
        <span className="ep-play-hero-cover" aria-hidden>
          <Dumbbell size={30} strokeWidth={1.6} />
        </span>
        <span className="flex-1 min-w-0 text-left">
          <span className="ep-play-hero-title">{t("Séance libre")}</span>
          <span className="block text-[13px] text-(--ep-ink)/55 mt-1">{t("Tu choisis tes exercices au fil de la séance.")}</span>
        </span>
        <span className="ep-play-btn ep-play-btn--lg" aria-hidden>
          <Play size={20} fill="currentColor" strokeWidth={0} style={{ marginLeft: 3 }} />
        </span>
      </button>
    );
  }

  return (
    <button
      onClick={() => setAsking(true)}
      className={primary
        ? "ep-btn-primary w-full flex items-center justify-center gap-2"
        : "w-full flex items-center justify-center gap-2 border border-(--ep-ink)/10 hover:border-(--ep-ink)/25 rounded-xl px-4 py-3.5 text-sm font-semibold text-(--ep-ink)/70 hover:text-(--ep-ink) transition-colors"}
    >
      <Plus size={16} strokeWidth={2} />
      {primary ? t("Démarrer une séance libre") : t("Séance libre")}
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
        className="w-full flex items-center justify-center gap-2 min-h-11 px-4 text-sm font-medium text-(--ep-ink)/50 hover:text-(--ep-ink)/80 transition-colors disabled:opacity-50"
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
                <Link href="/dashboard/client/program" className="underline font-bold">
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
    <div className="px-6 py-8 max-w-2xl mx-auto pb-24 md:pb-8 page-transition">
      <h1 className="sr-only">{t("Logbook")}</h1>

      <HighlightsStrip records={records} />

      {/* ── Séance en cours ── */}
      {activeSession && (
        <Link
          href={`${sessionBasePath}/session/${activeSession.id}`}
          className="ep-now-playing mb-6"
        >
          <span className="ep-play-cover" style={{ background: coverFor(activeSession.day_label ?? "") }} aria-hidden>
            <span className="ep-eq"><i /><i /><i /></span>
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[11px] font-bold text-(--ep-accent) mb-0.5">{t("Séance en cours")}</span>
            <span className="block text-[15px] font-bold text-(--ep-strong) truncate">{activeSession.day_label}</span>
            {activeSession.muscle_groups && activeSession.muscle_groups.length > 0 && (
              <span className="block text-xs text-(--ep-ink)/50 truncate">{activeSession.muscle_groups.join(" · ")}</span>
            )}
          </span>
          <span className="ep-play-btn" aria-hidden>
            <ChevronRight size={18} strokeWidth={2.4} />
          </span>
        </Link>
      )}

      {/* ── Démarrer une séance ── */}
      <section className="mb-8">
        <SectionLabel>{t("Démarrer une séance")}</SectionLabel>
        <div className="space-y-2">
          {program?.days.map((day) => {
            const muscleGroups = [
              ...new Set(
                day.exercises
                  .map((e) => e.muscle_group)
                  .filter(Boolean) as string[]
              ),
            ];
            const lastSession = lastSessionByDay[day.day_label] ?? null;
            // Le sac n'est affiché que si la séance demande un accessoire
            // précis ; trépied et shaker s'ajoutent alors en fin de liste.
            const fullBag = accessoriesForSession(day.exercises.map((e) => e.name), accessoriesByName);
            const bag = fullBag.some((a) => !ALWAYS_ACCESSORIES.some((al) => al.accessory === a.accessory))
              ? fullBag.map((a) => a.accessory)
              : [];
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
            <div className="px-1 pb-2">
              <p className="text-sm leading-relaxed text-(--ep-ink)/60">
                {isFree
                  ? t("Aucun programme actif. Crée ton programme ou démarre une séance libre.")
                  : t("Aucun programme actif. Démarre une séance libre ou contacte ton coach.")}
              </p>
            </div>
          )}

          <FreeSessionButton sessionBasePath={sessionBasePath} primary={!program || program.days.length === 0} />
        </div>
      </section>

      {/* ── Mes dernières séances ── */}
      {/* Dépliage sur place (séries, PR, notes, ressentis) plutôt qu'un
          simple lien : retrouver ce qui a été fait une séance passée ne
          demande plus d'ouvrir une autre page. Le récap complet reste à un
          tap ("Ouvrir le récap"). */}
      {sessions.length > 0 && (
        <section className="mb-8">
          <SectionLabel>{showingAllHistory ? t("Tout mon historique") : t("Mes dernières séances")}</SectionLabel>
          <div className="space-y-2">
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
                  className="inline-block mt-1.5 text-[10px] font-bold uppercase tracking-widest text-red-300 hover:text-red-200 transition-colors"
                >
                  {t("Réessayer")}
                </Link>
              </div>
            </div>
          )}
          {!showingAllHistory && !historyError && sessions.length > 3 && (
            <Link
              href={`${sessionBasePath}?historique=tout`}
              className="mt-3 w-full flex items-center justify-center gap-1.5 border border-dashed border-(--ep-line)/30 hover:border-(--ep-line)/60 rounded-xl px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-(--ep-ink)/45 hover:text-(--ep-ink)/75 transition-colors"
            >
              {t("Voir tout l'historique")}
              <ChevronRight size={13} />
            </Link>
          )}
          {showingAllHistory && (
            <div className="mt-3 flex flex-col items-center gap-1">
              {sessions.length >= historyLimit && (
                <p className="text-[10px] text-(--ep-ink)/30 text-center">
                  {t("Les")}{" "}{historyLimit}{" "}{t("séances les plus récentes sont affichées.")}
                </p>
              )}
              <Link
                href={sessionBasePath}
                className="text-[10px] font-bold uppercase tracking-widest text-(--ep-ink)/35 hover:text-(--ep-ink)/65 transition-colors py-2"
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
          <span className="ep-disclosure-icon" style={{ background: "linear-gradient(150deg, #FDC4C4 0%, #E9A3A8 38%, #890404 100%)", color: "#270101" }} aria-hidden><TrendingUp size={17} strokeWidth={2.4} /></span>
          <span className="ep-disclosure-text">{t("Progression par exercice")}<small>{t("Tes charges, séance après séance")}</small></span>
          <ChevronDown size={16} className="ep-disclosure-chev" aria-hidden />
        </summary>
        <div className="pb-4">
          <ExerciseProgressionChart sessions={sessions} records={records} />
        </div>
      </details>

      {checkins.length > 0 && (
        <details className="ep-disclosure">
          <summary>
            <span className="ep-disclosure-icon" style={{ background: "linear-gradient(160deg, #3A0B0E 0%, #890404 55%, #E01E1E 100%)", color: "#F5EDED" }} aria-hidden><Scale size={17} strokeWidth={2.4} /></span>
            <span className="ep-disclosure-text">{t("Poids et nutrition")}<small>{t("Tes check-ins en courbes")}</small></span>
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
