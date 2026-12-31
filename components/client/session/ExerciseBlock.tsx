"use client";

import Glyph from "@/components/ui/Glyph";
import { useT } from "@/components/i18n/I18nProvider";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  X,
  Video,
  Loader2,
  Send,
  RotateCw,
  AlertCircle,
  Clock3,
  StickyNote,
  MessageCircle,
  Repeat,
  MoreHorizontal,
  Pencil,
  Timer,
  Trash2,
  ExternalLink,
  HeartPulse,
  Minus,
  Gauge,
} from "lucide-react";
import { PAIN_NOTE, PAIN_RED_FLAGS, PAIN_GUIDANCE, PAIN_GUIDANCE_SOLO } from "@/lib/session-pain";
import Stepper from "./Stepper";
import PlateCounter from "./PlateCounter";
import { isPlateLoaded } from "@/lib/plates";
import type { ExerciseState, LibraryTip, PrevWeight, SetState, VideoState } from "./types";
import {
  techniqueForm,
  segmentLabel,
  describeTempo,
  repsStep,
  weightStep,
  dropWeight,
  formatSetLine,
  parseDetails,
  buildDetails,
  type SegmentDraft,
} from "@/lib/live-session";
import { breakLength, comebackLoad, type Comeback } from "@/lib/comeback";
import { parseRepScheme, rangeForSet, formatRange, suggestSet, topReachedEverywhere, formatKg, type RepRange } from "@/lib/set-targets";
import { techniqueLabel, techniqueHint, unitShort, formatRest } from "@/lib/program-sheet";
import { MACHINE_BRANDS, TENSION_FOCUS_LABELS } from "@/lib/exercise-library-content";
import { addSetting, brandIn, hasMachine, MACHINE_SETTINGS, toggleBrand } from "@/lib/machine-note";
import { getTips } from "@/lib/execution-tips";
import {
  BODYWEIGHT_MODES,
  RPE_CHOICES,
  estimateE1rm,
  formatIntensity,
  loadForPercent,
  mainLiftFor,
  parseIntensity,
  rpeToRir,
  skillFor,
  stepFromName,
  stepIndex,
  isBodyweightMode,
} from "@/lib/training-styles";
import { loadModeOf, setExtra } from "./strength";
import { safeExternalUrl } from "@/lib/sanitize";
import { beatsRecord } from "@/lib/real-records";
import { parseSetScheme, schemeSuffix, looksUnilateral } from "@/lib/set-scheme";

// Un exercice de la séance en cours (retour direct du fondateur 2026-10-14 :
// « en pleine séance je veux savoir l'exo, combien de sets, mon repos »,
// « pas que ce soit hyper long et gros chaque exo »). Replié : une ligne
// serrée (nom, séries × reps, repos, dernière charge, progression). Déplié
// (l'exercice en cours) : les séries faites sur une ligne chacune et UNE
// série active, pré-remplie, validable en un tap.

const RIR_CHOICES = [0, 1, 2, 3, 4, 5] as const;
const SCORE_CHOICES = [1, 2, 3, 4, 5] as const;

type Panel = "technique" | "tempo" | "consigne" | "history" | "tips" | "note" | "more" | null;

function num(v: string): number | null {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Meilleur 1RM estimé des séries de la dernière séance. */
function bestE1rm(prevSets: PrevWeight[]): number | null {
  let best: number | null = null;
  for (const s of prevSets) {
    const reps = s.reps != null ? parseInt(s.reps, 10) : null;
    const e = estimateE1rm(s.weight, reps, parseDetails(s.details)?.rpe ?? null);
    if (e != null && (best == null || e > best)) best = e;
  }
  return best;
}

/** Valeurs proposées d'office pour une série : la dernière perf ou la cible. */
export function prefillFor(
  ex: ExerciseState,
  setIdx: number,
  prevSets: PrevWeight[],
  prevWeight: PrevWeight | null,
  comeback: Comeback<PrevWeight> | null = null
): { w: string; r: string } {
  const ranges = parseRepScheme(ex.exercise.reps, ex.exercise.sets);
  const range = rangeForSet(ranges, setIdx);
  const done = [...ex.sets.slice(0, setIdx)].reverse().find((s) => s.validated);
  const prev = prevSets[setIdx] ?? prevSets[prevSets.length - 1] ?? prevWeight ?? null;
  const before = comeback ? comeback.before[setIdx] ?? comeback.before[comeback.before.length - 1] ?? null : null;
  const suggestion = range ? suggestSet({ range, prev, targetRir: ex.exercise.rir ?? null, comeback: comeback && { ...comeback, before }, allSetsReady: topReachedEverywhere(ranges, setIdx, prevSets) }) : null;
  const easier = comeback?.daysAway != null ? comeback.pct : null;

  let w = "";
  const first = ex.sets.slice(0, setIdx).find((s) => s.validated && s.weightKg);
  const intensity = parseIntensity(ex.exercise.intensity);
  const e1rm = bestE1rm(prevSets);
  if (ex.exercise.technique === "top_backoff" && setIdx > 0 && first) {
    // Back-off : environ -10 % du top set.
    w = String(loadForPercent(parseFloat(first.weightKg.replace(",", ".")), 90, weightStep(parseFloat(first.weightKg))));
  } else if (done && done.weightKg) w = done.weightKg;
  else if (intensity?.kind === "pct" && e1rm) w = String(loadForPercent(easier ? (e1rm * easier) / 100 : e1rm, (intensity.min + intensity.max) / 2));
  else if (suggestion) w = String(suggestion.weightKg);
  else if (prev?.weight != null) w = String(easier && prev.weight > 0 ? comebackLoad(prev.weight, easier) : prev.weight);

  let r = "";
  if (done && done.repsActual) r = done.repsActual;
  else if (suggestion) r = String(suggestion.reps);
  else if (prev?.reps != null) r = prev.reps;
  else if (range) r = String(range.min);
  return { w, r };
}

function targetText(range: RepRange | null, unit: string, amrap: boolean, raw: string | null): string {
  if (amrap) return "max";
  if (range) return `${formatRange(range)} ${unit}`;
  return raw ? `${raw} ${unit}` : "";
}

function ProgressBubble({ done, total, complete }: { done: number; total: number; complete: boolean }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  const pct = total > 0 ? done / total : 0;
  return (
    <span className="relative w-10 h-10 shrink-0 flex items-center justify-center">
      <svg width="40" height="40" viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="20" cy="20" r={r} fill="none" stroke="rgba(var(--ep-line-rgb),0.25)" strokeWidth="3" />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke={complete ? "var(--ep-ok)" : "var(--ep-accent)"}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      {complete ? (
        <Check size={16} strokeWidth={3} className="text-(--ep-ok)" />
      ) : (
        <span className="text-[11px] font-semibold tabular-nums text-(--ep-strong)">
          {done}/{total}
        </span>
      )}
    </span>
  );
}

// Bouton caméra / état de la vidéo d'une série.
function VideoControl({
  set,
  video,
  onFilm,
  onRetry,
  onSend,
  hasCoach,
}: {
  set: SetState;
  video: VideoState | undefined;
  onFilm: (file: File) => void;
  onRetry: () => void;
  onSend: () => void;
  hasCoach: boolean;
}) {
  const t = useT();
  if (video?.status === "uploading" || video?.status === "sending") {
    return (
      <span className="h-11 min-w-11 px-2 inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-(--ep-muted) tabular-nums">
        <Loader2 size={14} className="animate-spin" />
        {video.status === "uploading" && video.progress != null ? `${Math.round(video.progress * 100)} %` : null}
      </span>
    );
  }
  if (video?.status === "error") {
    return (
      <button
        type="button"
        onClick={onRetry}
        className="h-11 px-2 inline-flex items-center gap-1 text-[11px] font-semibold uppercase text-(--ep-bad)"
        title={video.error}
      >
        <RotateCw size={13} />
        {t("Réessayer")}
      </button>
    );
  }
  if (set.hasVideo && set.videoSentAt) {
    return (
      <span className="h-11 px-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-(--ep-ok)" title={t("Vidéo envoyée à ton coach")}>
        <Video size={13} />
        <Check size={12} strokeWidth={3} />
      </span>
    );
  }
  if (set.hasVideo && hasCoach) {
    return (
      <button
        type="button"
        onClick={onSend}
        className="h-11 px-2 inline-flex items-center gap-1 text-[11px] font-semibold uppercase text-(--ep-accent)"
      >
        <Send size={13} />
        {t("Coach")}
      </button>
    );
  }
  if (set.hasVideo) {
    return (
      <span className="h-11 px-1.5 inline-flex items-center text-(--ep-ok)" title={t("Vidéo enregistrée")}>
        <Video size={14} />
      </span>
    );
  }
  return (
    <label
      className="h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-xl text-(--ep-muted) active:bg-(--ep-line)/15 cursor-pointer"
      aria-label={t("Filmer cette série")}
      title={t("Filmer cette série")}
    >
      <Video size={17} />
      <input
        type="file"
        accept="video/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFilm(file);
          e.target.value = "";
        }}
      />
    </label>
  );
}

// Chrono d'une série au temps (gainage, chaise) : démarre, s'arrête, remplit.
function HoldTimer({ onDone }: { onDone: (seconds: number) => void }) {
  const t = useT();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (startedAt == null) return;
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 250);
    return () => clearInterval(id);
  }, [startedAt]);
  return (
    <button
      type="button"
      onClick={() => {
        if (startedAt == null) {
          setElapsed(0);
          setStartedAt(Date.now());
        } else {
          onDone(Math.max(1, Math.round((Date.now() - startedAt) / 1000)));
          setStartedAt(null);
        }
      }}
      className={`w-full min-h-11 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider border ${
        startedAt != null
          ? "border-(--ep-yellow)/50 bg-(--ep-yellow)/10 text-(--ep-yellow)"
          : "border-(--ep-line)/30 bg-(--ep-s2) text-(--ep-ink)/70"
      }`}
    >
      <Timer size={14} />
      {startedAt != null ? `${elapsed} s · ${t("Stop")}` : t("Lancer le chrono")}
    </button>
  );
}

// Niveau de suivi (lib/tracking-profile.ts) : au niveau Simple, ni RIR ni RPE,
// seulement charge et répétitions. Par défaut tout est affiché.
export const EffortContext = createContext<boolean>(true);

function SetEditor({
  ex,
  set,
  setIdx,
  totalSets,
  prefill,
  range,
  targetShown,
  onHistory,
  prevSet,
  isPRCandidate,
  video,
  hasCoach,
  onChange,
  onValidate,
  onFilm,
  onRetryVideo,
  onSendVideo,
  onPause,
}: {
  ex: ExerciseState;
  set: SetState;
  setIdx: number;
  totalSets: number;
  prefill: { w: string; r: string };
  range: RepRange | null;
  /** Les séries n'ont pas toutes la même fourchette : celle-ci s'écrit. Sinon elle est déjà dans le titre. */
  targetShown: boolean;
  /** Ouvre toutes les séries de la dernière fois. */
  onHistory: () => void;
  prevSet: PrevWeight | null;
  isPRCandidate: (weight: number | null) => boolean;
  video: VideoState | undefined;
  hasCoach: boolean;
  onChange: (patch: Partial<SetState>) => void;
  onValidate: (values: Partial<SetState>) => void;
  onFilm: (file: File) => void;
  onRetryVideo: () => void;
  onSendVideo: () => void;
  onPause: (seconds: number, label: string) => void;
}) {
  const t = useT();
  const [showScore, setShowScore] = useState(!!set.standardizationScore);
  const unitKey = ex.exercise.reps_unit;
  const unit = unitShort(unitKey);
  const form = techniqueForm(ex.exercise.technique, setIdx, totalSets, ex.exercise.reps);
  const w = set.weightKg !== "" ? set.weightKg : prefill.w;
  const r = set.repsActual !== "" ? set.repsActual : prefill.r;
  const weightNum = num(w);

  // Force et calisthenics : champs selon le type d'exercice (poids du corps,
  // lest, assistance), étape de skill, RPE, tentative de compétition.
  const loadMode = loadModeOf(ex.exercise, set);
  const bodyweight = isBodyweightMode(loadMode);
  const showCharge = !bodyweight || loadMode === "lest";
  const skill = skillFor(ex.exercise.name);
  const lastStep = parseDetails(prevSet?.details)?.step ?? null;
  const step = set.step ?? lastStep ?? (skill ? stepFromName(skill, ex.exercise.name) : null);
  const intensity = parseIntensity(ex.exercise.intensity);
  const mainLift = mainLiftFor(ex.exercise.name);
  const effortByDefault = useContext(EffortContext);
  // Niveau Simple : RIR masqué par défaut mais jamais impossible à saisir (un tap).
  const [effortOpened, setEffortOpened] = useState(false);
  const showEffort = effortByDefault || effortOpened;
  const showRpe = intensity?.kind === "rpe" || !!form.attempt || !!form.backoff || form.mainLabel === "Top set" || (!!mainLift && ex.exercise.rir == null);
  const rpeNum = num(set.rpe ?? "");
  const e1rm = mainLift || intensity ? estimateE1rm(weightNum, r ? parseInt(r, 10) : null, rpeNum) : null;
  const showPR = showCharge && isPRCandidate(weightNum);
  const restRir = ex.exercise.rir ?? 2;
  const firstLoad = showCharge && loadMode !== "lest" && prevSet?.weight == null && !prefill.w && !intensity;

  // Sous-séries : lignes proposées d'office (vides) tant que rien n'est saisi.
  const segs: SegmentDraft[] =
    set.segs ?? (form.segments ? Array.from({ length: form.defaultCount }, () => ({ r: "" })) : []);
  const segWeight = (i: number): string => {
    if (segs[i]?.w) return segs[i].w as string;
    let base = weightNum;
    for (let k = 0; k <= i; k++) {
      const typed = k < i ? num(segs[k]?.w ?? "") : null;
      base = typed ?? dropWeight(base);
    }
    return base != null ? String(base) : "";
  };
  // Reps proposées pour une sous-série : celles de la dernière fois, sinon
  // un repère courant (5 pour une mini-série de myo-reps).
  const segReps = (i: number): string => {
    // Cible programmée (« 5+2+1 ») d'abord : c'est ce que le coach a prescrit.
    const target = form.segmentTargets?.[i];
    if (target != null) return String(target);
    const last = prevDetailsSegs?.[i]?.reps;
    if (last != null) return String(last);
    if (form.segments === "myo") return "5";
    if (form.segments === "cluster" || form.segments === "drop") return prefill.r || "3";
    return "3";
  };
  const setSeg = (i: number, patch: Partial<SegmentDraft>) => {
    const next = segs.map((s, k) => (k === i ? { ...s, ...patch } : s));
    onChange({ segs: next });
  };

  const prevDetails = parseDetails(prevSet?.details);
  const prevDetailsSegs = prevDetails?.technique === ex.exercise.technique ? prevDetails?.segments : undefined;
  const lastLine =
    prevSet && (prevSet.weight != null || prevSet.reps != null)
      ? formatSetLine({
          weight: prevSet.weight,
          reps: prevSet.reps != null ? parseInt(prevSet.reps, 10) : null,
          unit: unitKey,
          details: prevDetails,
        })
      : null;

  const editing = !!set.wasValidated;
  // Unilatéral : coché dans le programme, ou deviné d'après le nom pour les
  // programmes faits avant (élévation « uni », « 1 bras », bulgare...).
  const unilateral = !!ex.exercise.unilateral || looksUnilateral(ex.exercise.name);
  // Unilatéral (retour d'Emmanuel 16/12 : « la petite question, c'est nul ») :
  // deux compteurs côte à côte, gauche et droite. repsActual = gauche ;
  // otherSide = droite, gardé seulement s'il diffère (sinon droite = gauche).
  const splitSides = unilateral && unitKey !== "m";
  const leftReps = set.repsActual !== "" ? set.repsActual : prefill.r;

  // Disques par côté : UNIQUEMENT sur un exercice chargé par disques (barre,
  // Smith, presse, hack, machine à disques). Retour d'Emmanuel 16/12 : « il
  // y a pas tous les exos où il y a des disques par côté ». Fermé
  // d'office (24/12 : l'écran de séance montre d'abord la charge et les reps) ;
  // ouvert une fois, il l'est sur tous les exercices à disques.
  const plateLoaded = isPlateLoaded(ex.exercise.name);
  const plateKey = `ep-pps:${ex.exercise.name.toLowerCase()}`;
  const [showPlates, setShowPlates] = useState<boolean>(() => {
    try {
      return (localStorage.getItem(plateKey) ?? localStorage.getItem("ep-pps")) === "1";
    } catch { /* stockage bloqué : on garde le défaut */ }
    return false;
  });
  const togglePlates = (on: boolean) => {
    setShowPlates(on);
    try { localStorage.setItem(plateKey, on ? "1" : "0"); localStorage.setItem("ep-pps", on ? "1" : "0"); } catch { /* idem */ }
  };
  const platesAllowed = plateLoaded && showCharge && loadMode !== "lest";

  return (
    <div className="ep-ex-now">
      <div className="ep-ex-now-head">
        <strong>{form.mainLabel ? t(form.mainLabel) : `${t("Série")} ${setIdx + 1}`}</strong>
        <span>{[
          form.amrap ? t("le plus de reps propres") : targetShown ? (range ? `${targetText(range, unit, false, null)}${schemeSuffix(parseSetScheme(ex.exercise.reps))}` : null) : null,
          unilateral && unitKey !== "m" ? t("par côté") : null,
          ex.exercise.intensity ?? (ex.exercise.rir == null ? null : ex.exercise.rir === 0 ? t("va au bout") : `${t("garde-en")} ${ex.exercise.rir}`),
        ].filter(Boolean).join(" · ")}</span>
        {showPR ? <em><Glyph value="🏆" /> {t("Record")}</em> : lastLine && <button type="button" onClick={onHistory}>{t("Avant")} {lastLine}</button>}
      </div>

      {(skill || (bodyweight && !mainLift) || set.mode) && (
        <div className="flex gap-1.5" role="group" aria-label={t("Type de charge")}>
          {BODYWEIGHT_MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={loadMode === m.key}
              onClick={() => onChange({ mode: m.key })}
              className={`flex-1 min-h-11 rounded-xl border text-[11px] font-semibold uppercase tracking-wide ${
                loadMode === m.key
                  ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                  : "bg-(--ep-s2) border-(--ep-line)/25 text-(--ep-muted)"
              }`}
            >
              {t(m.label)}
            </button>
          ))}
        </div>
      )}

      {skill && (
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
            {t("Étape")} · {t(skill.label)}
          </span>
          <div className="flex gap-1.5 mt-1 overflow-x-auto pb-0.5" role="group" aria-label={t("Étape de la progression")}>
            {skill.steps.map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={step === st}
                onClick={() => onChange({ step: st })}
                className={`shrink-0 min-h-11 px-3 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                  step === st
                    ? "bg-(--ep-gold)/20 border-(--ep-gold)/60 text-(--ep-gold)"
                    : stepIndex(skill, step) > skill.steps.indexOf(st)
                      ? "bg-(--ep-okbg) border-(--ep-ok)/25 text-(--ep-ink)/70"
                      : "bg-(--ep-s2) border-(--ep-line)/25 text-(--ep-muted)"
                }`}
              >
                {t(st)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        {showCharge && (
          <Stepper
            label={loadMode === "lest" ? t("Lest") : t("Charge")}
            unit={loadMode === "lest" ? t("+ kg") : "kg"}
            decimal
            value={set.weightKg}
            placeholder={prefill.w || undefined}
            step={weightStep(weightNum)}
            onChange={(v) => onChange({ weightKg: v })}
          />
        )}
        {loadMode === "assistance" && (
          <Stepper
            label={t("Aide")}
            unit={t("− kg")}
            decimal
            value={set.assistKg ?? ""}
            placeholder={parseDetails(prevSet?.details)?.assist_kg ? String(parseDetails(prevSet?.details)?.assist_kg) : undefined}
            step={2.5}
            onChange={(v) => onChange({ assistKg: v })}
          />
        )}
        {!splitSides && (
          <Stepper
            label={unitKey === "sec" ? t("Secondes") : unitKey === "m" ? t("Mètres") : t("Reps")}
            unit={unitKey === "sec" ? t("secondes") : unitKey === "m" ? t("mètres") : t("reps")}
            value={set.repsActual}
            placeholder={prefill.r || undefined}
            step={repsStep(unitKey)}
            onChange={(v) => onChange({ repsActual: v })}
          />
        )}
      </div>

      {splitSides && (
        <div className="flex gap-2" role="group" aria-label={t("Répétitions de chaque côté")}>
          <Stepper
            label={t("Côté gauche")}
            unit={unitKey === "sec" ? t("sec · gauche") : t("reps · gauche")}
            value={set.repsActual}
            placeholder={prefill.r || undefined}
            step={repsStep(unitKey)}
            onChange={(v) => onChange({ repsActual: v, ...(set.otherSide === v ? { otherSide: undefined } : {}) })}
          />
          <Stepper
            label={t("Côté droit")}
            unit={unitKey === "sec" ? t("sec · droite") : t("reps · droite")}
            value={set.otherSide ?? ""}
            placeholder={leftReps || undefined}
            step={repsStep(unitKey)}
            onChange={(v) => onChange({ otherSide: v === leftReps || v === "" ? undefined : v })}
          />
        </div>
      )}

      {platesAllowed && showPlates && (
        <PlateCounter
          exerciseName={ex.exercise.name}
          value={set.weightKg}
          placeholder={prefill.w || undefined}
          onChange={(v) => onChange({ weightKg: v })}
          onClose={() => togglePlates(false)}
        />
      )}
      {(unitKey === "sec" || ex.exercise.technique === "isometric") && (
        <HoldTimer onDone={(s) => onChange({ repsActual: String(s) })} />
      )}

      {/* La question de toute débutante devant une machine : « je mets combien ? » */}
      {firstLoad && (
        <p className="ep-ex-first">
          {t("Première fois : commence léger.")} {range && restRir > 0 && unitKey !== "sec" && unitKey !== "m" ? t("À {n} reps, il doit t'en rester {r}.", { n: range.max, r: restRir }) : null} {t("Trop facile ? Ajoute un peu.")}
        </p>
      )}

      {(e1rm != null || intensity?.kind === "pct") && (
        <p className="text-[11px] text-(--ep-muted) -mt-1">
          {e1rm != null && (
            <>
              {t("1RM estimé")} <span className="font-semibold text-(--ep-strong)">≈ {formatKg(e1rm)}{"\u00a0"}kg</span>
            </>
          )}
          {intensity?.kind === "pct" && ex.exercise.intensity ? ` · ${formatIntensity(ex.exercise.intensity)}` : ""}
        </p>
      )}

      {form.attempt && (
        <div className="flex gap-1.5" role="group" aria-label={t("Résultat de la barre")}>
          {[
            { v: true, label: t("Barre validée") },
            { v: false, label: t("Barre ratée") },
          ].map((o) => (
            <button
              key={String(o.v)}
              type="button"
              aria-pressed={set.made === o.v}
              onClick={() => onChange({ made: set.made === o.v ? undefined : o.v })}
              className={`flex-1 min-h-11 rounded-xl border text-xs font-semibold uppercase tracking-wide ${
                set.made === o.v
                  ? o.v
                    ? "bg-(--ep-okbg) border-(--ep-ok)/60 text-(--ep-ok)"
                    : "bg-(--ep-warn)/15 border-(--ep-warn)/60 text-(--ep-warn)"
                  : "bg-(--ep-s2) border-(--ep-line)/25 text-(--ep-muted)"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      {form.segments && (
        <div className="space-y-1.5">
          {segs.map((s, i) => (
            <div
              key={i}
              className={form.segments === "drop" ? "grid grid-cols-2 gap-x-2 gap-y-1" : "flex items-center gap-1.5"}
            >
              <span
                className={`text-[11px] font-semibold uppercase leading-tight text-(--ep-muted) ${
                  form.segments === "drop" ? "col-span-2" : "w-[54px] shrink-0"
                }`}
              >
                {t(segmentLabel(form.segments!, i))}
                {form.segments === "drop" ? ` · ${t("sans repos")}` : ""}
              </span>
              {form.segments === "drop" && (
                <Stepper
                  compact
                  label={`${t(segmentLabel(form.segments, i))} ${t("charge")}`}
                  unit="kg"
                  decimal
                  value={s.w ?? ""}
                  placeholder={segWeight(i)}
                  step={weightStep(num(segWeight(i)))}
                  onChange={(v) => setSeg(i, { w: v })}
                />
              )}
              <Stepper
                compact
                label={`${t(segmentLabel(form.segments!, i))} ${t("reps")}`}
                unit={unit}
                value={s.r}
                placeholder={segReps(i)}
                step={1}
                onChange={(v) => setSeg(i, { r: v, ...(form.segments === "drop" && !s.w ? { w: segWeight(i) } : {}) })}
              />
              {form.pauseSeconds && form.segments !== "drop" && (
                <button
                  type="button"
                  onClick={() => onPause(form.pauseSeconds!, `${t(techniqueLabel(ex.exercise.technique) ?? "Pause")} · ${t(segmentLabel(form.segments!, i))}`)}
                  className="h-11 w-11 shrink-0 rounded-xl border border-(--ep-line)/25 bg-(--ep-s2) flex flex-col items-center justify-center text-(--ep-muted)"
                  aria-label={`${t("Pause de")} ${form.pauseSeconds} ${t("secondes")}`}
                >
                  <Timer size={12} />
                  <span className="text-[11px] font-semibold leading-3">{form.pauseSeconds}s</span>
                </button>
              )}
            </div>
          ))}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onChange({ segs: [...segs, { r: "" }] })}
              className="min-h-11 flex-1 rounded-xl border border-dashed border-(--ep-line)/30 text-[11px] font-semibold uppercase tracking-wider text-(--ep-muted) flex items-center justify-center gap-1"
            >
              <Plus size={12} />
              {form.segments === "drop" ? t("Palier") : form.segments === "cluster" ? t("Bloc") : form.segments === "myo" ? t("Mini-série") : t("Pause")}
            </button>
            {segs.length > 0 && (
              <button
                type="button"
                onClick={() => onChange({ segs: segs.slice(0, -1) })}
                className="min-h-11 px-3 rounded-xl border border-dashed border-(--ep-line)/30 text-[11px] font-semibold uppercase tracking-wider text-(--ep-muted)"
                aria-label={t("Retirer la dernière")}
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>
      )}

      {form.partials && (
        <div className="flex items-center gap-1.5">
          <span className="w-[54px] shrink-0 text-[11px] font-semibold uppercase leading-tight text-(--ep-muted)">
            {t("Partielles")}
          </span>
          <Stepper
            compact
            label={t("Reps partielles")}
            unit={t("reps")}
            value={set.partials ?? ""}
            placeholder={form.partialsTarget != null ? String(form.partialsTarget) : undefined}
            step={1}
            onChange={(v) => onChange({ partials: v })}
          />
        </div>
      )}

      {(!showEffort || (platesAllowed && !showPlates)) && (
        <div className="ep-ex-extra">
          {!showEffort && <button type="button" onClick={() => setEffortOpened(true)}><Gauge size={15} aria-hidden />{t("Combien il t'en restait ?")}</button>}
          {platesAllowed && !showPlates && (
            <button type="button" onClick={() => togglePlates(true)}>
              <span aria-hidden><i style={{ height: 14, background: "#1D4ED8" }} /><i style={{ height: 10, background: "#15803D" }} /></span>
              {t("Disques")}
            </button>
          )}
        </div>
      )}
      {showEffort && (
      <div>
        <div className="flex items-baseline justify-between mb-1">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{showRpe ? t("RPE réel") : t("Combien il t'en restait ?")}</span>
          <button
            type="button"
            onClick={() => setShowScore((v) => !v)}
            className="min-h-11 -my-3.5 px-1 inline-flex items-center text-[11px] font-semibold text-(--ep-muted)"
          >
            {showScore ? t("Masquer l'exécution") : t("+ Exécution")}
          </button>
        </div>
        {showRpe ? (
          <div className="grid grid-cols-8 gap-1" role="group" aria-label={t("RPE réel")}>
            {RPE_CHOICES.map((v) => {
              const selected = set.rpe === String(v);
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`RPE ${v}`}
                  onClick={() => onChange(selected ? { rpe: "", rirActual: "" } : { rpe: String(v), rirActual: String(rpeToRir(v)) })}
                  className={`h-11 rounded-lg border text-[12px] font-semibold tabular-nums ${
                    selected
                      ? "bg-(--ep-accent) border-(--ep-accent) text-(--ep-on-accent)"
                      : "bg-(--ep-s2) border-(--ep-line)/25 text-(--ep-muted)"
                  }`}
                >
                  {String(v).replace(".", ",")}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-6 gap-1" role="group" aria-label={t("Répétitions en réserve")}>
          {RIR_CHOICES.map((v) => {
            const selected = set.rirActual === String(v);
            return (
              <button
                key={v}
                type="button"
                aria-pressed={selected}
                aria-label={`${v} ${t("en réserve")}`}
                onClick={() => onChange({ rirActual: selected ? "" : String(v) })}
                className={`h-11 rounded-lg border text-sm font-semibold tabular-nums ${
                  selected
                    ? "bg-(--ep-accent) border-(--ep-accent) text-(--ep-on-accent)"
                    : "bg-(--ep-s2) border-(--ep-line)/25 text-(--ep-muted)"
                }`}
              >
                {v}
              </button>
            );
          })}
          </div>
        )}
        {showScore && (
          <div className="grid grid-cols-5 gap-1 mt-1.5" role="group" aria-label={t("Exécution")}>
            {SCORE_CHOICES.map((v) => {
              const selected = set.standardizationScore === String(v);
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${t("Exécution")} ${v} / 5`}
                  onClick={() => onChange({ standardizationScore: selected ? "" : String(v) })}
                  className={`h-11 rounded-lg border text-sm font-semibold ${
                    selected
                      ? "bg-(--ep-gold)/20 border-(--ep-gold)/60 text-(--ep-gold)"
                      : "bg-(--ep-s2) border-(--ep-line)/25 text-(--ep-muted)"
                  }`}
                >
                  ★{v}
                </button>
              );
            })}
          </div>
        )}
      </div>
      )}

      <div className="flex items-center gap-2">
        <span className="shrink-0 rounded-xl border border-(--ep-line)/25 bg-(--ep-s2)">
          <VideoControl set={set} video={video} onFilm={onFilm} onRetry={onRetryVideo} onSend={onSendVideo} hasCoach={hasCoach} />
        </span>
        <button
          type="button"
          disabled={set.saving}
          onClick={() =>
            onValidate({
              weightKg: showCharge ? w : "",
              repsActual: r,
              ...(skill && step ? { step } : {}),
              // Sous-séries non retouchées : la valeur proposée est retenue,
              // comme pour la charge et les reps de la série principale.
              ...(form.segments
                ? {
                    segs: segs.map((s, i) => ({
                      ...s,
                      r: s.r || segReps(i),
                      ...(form.segments === "drop" ? { w: s.w || segWeight(i) } : {}),
                    })),
                  }
                : {}),
              // Partielles programmées non retouchées : la cible est retenue.
              ...(form.partials && !set.partials && form.partialsTarget != null ? { partials: String(form.partialsTarget) } : {}),
            })
          }
          className="flex-1 min-h-12 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold uppercase tracking-wider text-(--ep-on-accent) bg-(--ep-accent) disabled:opacity-60"
        >
          {set.saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={18} strokeWidth={3} />}
          {editing ? t("Mettre à jour") : t("Valider")}
          {!editing && (w || r || bodyweight) ? (
            <span className="font-semibold normal-case tracking-normal opacity-85 truncate">
              {formatSetLine({
                weight: showCharge ? num(w) : null,
                reps: r ? parseInt(r, 10) : null,
                unit: unitKey,
                details: buildDetails(null, form, undefined, undefined, setExtra(ex.exercise, { ...set, step: skill ? step ?? undefined : undefined })),
              })}
            </span>
          ) : null}
        </button>
      </div>
    </div>
  );
}

export default function ExerciseBlock({
  ex,
  focused,
  deferred,
  supersetTag,
  chainNextName,
  prevSets,
  prevWeight,
  comeback,
  explainBreak,
  recordHolderId,
  getPrThreshold,
  libraryTip,
  coachFeedback,
  videoStates,
  hasCoach,
  canMoveUp,
  canMoveDown,
  onFocus,
  onSetChange,
  onValidateSet,
  onEditSet,
  onRemoveSet,
  onAddSet,
  onRetrySave,
  onBusy,
  onReplace,
  onRemove,
  onMove,
  onNotesChange,
  onFilm,
  onRetryVideo,
  onSendVideo,
  onPause,
}: {
  ex: ExerciseState;
  focused: boolean;
  deferred: boolean;
  supersetTag: string | null;
  chainNextName: string | null;
  prevSets: PrevWeight[];
  prevWeight: PrevWeight | null;
  /** Retour après une pause sur cet exercice (lib/comeback.ts). */
  comeback: Comeback<PrevWeight> | null;
  /** Dire pourquoi c'est plus léger : une seule fois par séance. */
  explainBreak: boolean;
  recordHolderId: string | null;
  getPrThreshold: (excludeLocalId: string) => number | null;
  libraryTip?: LibraryTip;
  /** Dernier retour du coach sur ce mouvement (vidéo corrigée). */
  coachFeedback?: string;
  videoStates: Record<string, VideoState>;
  hasCoach: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onFocus: () => void;
  onSetChange: (setIdx: number, patch: Partial<SetState>) => void;
  onValidateSet: (setIdx: number, values: Partial<SetState>) => void;
  onEditSet: (setIdx: number) => void;
  onRemoveSet: (setIdx: number) => void;
  onAddSet: () => void;
  onRetrySave: (setIdx: number) => void;
  onBusy: () => void;
  onReplace: () => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  onNotesChange: (notes: string) => void;
  onFilm: (setIdx: number, file: File) => void;
  onRetryVideo: (setIdx: number) => void;
  onSendVideo: (setIdx: number) => void;
  onPause: (seconds: number, label: string) => void;
}) {
  const t = useT();
  const [panel, setPanel] = useState<Panel>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [painOpen, setPainOpen] = useState(false);
  const [painNoted, setPainNoted] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  const exercise = ex.exercise;
  const unitKey = exercise.reps_unit;
  const unit = unitShort(unitKey);
  const total = ex.sets.length;
  const done = ex.sets.filter((s) => s.validated).length;
  const complete = total > 0 && done === total;
  const ranges = parseRepScheme(exercise.reps, exercise.sets);
  const rangesDiffer = ranges != null && ranges.some((rg) => rg.min !== ranges[0].min || rg.max !== ranges[0].max);
  const technique = techniqueLabel(exercise.technique);
  const techniqueTip = techniqueHint(exercise.technique);
  const tempoText = describeTempo(exercise.tempo);
  const programNotes = exercise.notes?.trim() || null;
  const tensionLabel = exercise.tension_focus ? TENSION_FOCUS_LABELS[exercise.tension_focus] ?? null : null;
  const libraryInstructions = libraryTip?.instructions?.trim() || null;
  const hasPR = recordHolderId != null && ex.sets.some((s) => s.localId === recordHolderId);

  // Série active : celle choisie au doigt, sinon la première pas encore faite.
  const firstOpen = ex.sets.findIndex((s) => !s.validated);
  const chosen = selected ? ex.sets.findIndex((s) => s.localId === selected && !s.validated) : -1;
  const activeIdx = chosen !== -1 ? chosen : firstOpen;

  // Déplié par le parent (exercice en cours) : remonte en haut de l'écran.
  useEffect(() => {
    if (focused) rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focused]);

  const prescription = (() => {
    const parts: string[] = [];
    if (ranges && rangesDiffer) parts.push(`${total} × ${ranges.map(formatRange).join("/")} ${unit}`);
    else if (ranges) parts.push(`${total} × ${formatRange(ranges[0])} ${unit}`);
    else if (exercise.reps) parts.push(`${total} × ${exercise.reps} ${unit}`);
    else parts.push(`${total} ${total > 1 ? t("séries") : t("série")}`);
    if (chainNextName) parts.push(t("sans repos"));
    else if (exercise.rest_seconds) parts.push(formatRest(exercise.rest_seconds) ?? "");
    return parts.filter(Boolean).join(" · ");
  })();
  const last = prevSets[0] ?? prevWeight;
  const away = explainBreak && last?.weight && comeback?.daysAway != null ? breakLength(comeback.daysAway) : null;
  const lastText =
    last && last.weight != null
      ? `${formatKg(last.weight)}\u00a0kg${last.reps ? `\u00a0×\u00a0${last.reps}` : ""}`
      : last?.reps
        ? `${last.reps}\u00a0${unit}`
        : null;

  const togglePanel = (p: Panel) => setPanel((cur) => (cur === p ? null : p));
  const chip = (p: Panel, label: string, active = false) => (
    <button
      key={p}
      type="button"
      onClick={() => togglePanel(p)}
      aria-expanded={panel === p}
      className="min-h-11 flex items-center shrink-0"
    >
      <span
        className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-wider border whitespace-nowrap ${
          panel === p
            ? "bg-(--ep-accent)/15 text-(--ep-accent) border-(--ep-accent)/40"
            : active
              ? "bg-(--ep-gold)/12 text-(--ep-gold) border-(--ep-gold)/35"
              : "bg-(--ep-s2) text-(--ep-muted) border-(--ep-line)/25"
        }`}
      >
        {label}
      </span>
    </button>
  );

  return (
    <div
      ref={rootRef}
      className="ep-ex"
      data-open={focused || undefined}
    >
      {/* Ligne serrée : tout ce qu'il faut savoir sans déplier. */}
      <button
        type="button"
        onClick={onFocus}
        aria-expanded={focused}
        className="w-full min-h-14 flex items-center gap-2.5 px-2.5 py-2 text-left"
      >
        <ProgressBubble done={done} total={total} complete={complete} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 min-w-0">
            {supersetTag && (
              <span className="shrink-0 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-(--ep-accent)/15 text-(--ep-accent)">
                {supersetTag}
              </span>
            )}
            <span className={`min-w-0 line-clamp-2 break-words text-sm leading-[18px] font-semibold ${complete && !focused ? "text-(--ep-muted)" : "text-(--ep-strong)"}`}>
              {exercise.name}
            </span>
            {hasPR && <Glyph value="🏆" size={14} label={t("Record")} className="text-(--ep-accent)" />}
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-(--ep-muted) leading-4 mt-0.5 min-w-0">
            <span className="line-clamp-2">
              {prescription}
              {lastText && !focused ? ` · ${lastText}` : ""}
            </span>
          </span>
          {(deferred || (technique && !focused) || exercise.replaces) && (
            <span className="flex flex-wrap gap-1 mt-1">
              {deferred && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-(--ep-yellow)/12 text-(--ep-yellow)">
                  <Clock3 size={9} />
                  {t("À reprendre")}
                </span>
              )}
              {technique && !focused && (
                <span className="text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-(--ep-gold)/12 text-(--ep-gold)">
                  {t(technique)}
                </span>
              )}
              {exercise.replaces && (
                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-(--ep-s2) text-(--ep-muted) truncate max-w-[180px]">
                  {t("remplace")} {exercise.replaces}
                </span>
              )}
            </span>
          )}
        </span>
        <ChevronDown
          size={16}
          className="shrink-0 text-(--ep-muted) transition-transform"
          style={{ transform: focused ? "rotate(180deg)" : undefined }}
        />
      </button>

      {focused && (
        <div className="px-2.5 pb-2.5 space-y-2">
          {/* Repères du programme, un seul ouvert à la fois. */}
          <div className="flex gap-1.5 overflow-x-auto -mx-2.5 px-2.5 -my-1 [scrollbar-width:none]">
            {technique && chip("technique", t(technique), true)}
            {exercise.tempo && chip("tempo", `${t("Tempo")} ${exercise.tempo}`, true)}
            {programNotes && chip("consigne", t("Consigne"))}
            {chip("tips", t("Conseils"))}
            {chip("note", ex.clientNotes ? t("Ma note ✓") : t("Ma note"))}
          </div>

          {/* Ce que le coach a corrigé sur sa vidéo : sous les yeux au moment de refaire la série. */}
          {coachFeedback && (
            <button
              type="button"
              onClick={() => setFeedbackOpen((o) => !o)}
              aria-expanded={feedbackOpen}
              className="w-full min-h-11 flex items-start gap-2 rounded-xl bg-(--ep-s2) px-3 py-2.5 text-left text-[13px] leading-relaxed text-(--ep-ink) active:scale-[0.99] transition-transform"
            >
              <MessageCircle size={15} className="shrink-0 mt-0.5 text-(--ep-muted)" aria-hidden />
              <span className={`min-w-0 break-words whitespace-pre-line ${feedbackOpen ? "" : "line-clamp-2"}`}>
                <b className="text-(--ep-strong)">{t("Ton coach :")}</b> {coachFeedback}
              </span>
            </button>
          )}

          {/* La note écrite à une séance passée (cran du siège, prise, placement)
              se lit sans rien ouvrir : même réglage, donc charges comparables. */}
          {ex.clientNotes.trim() && panel !== "note" && (
            <button
              type="button"
              onClick={() => setPanel("note")}
              aria-label={`${t("Modifier ma note")} : ${ex.clientNotes.trim()}`}
              className="w-full min-h-11 flex items-center gap-2 rounded-xl bg-(--ep-s2) px-3 py-2 text-left text-xs leading-relaxed text-(--ep-ink)/80 active:scale-[0.99] transition-transform"
            >
              <StickyNote size={14} className="shrink-0 text-(--ep-muted)" aria-hidden />
              <span className="min-w-0 line-clamp-2 break-words whitespace-pre-line">{ex.clientNotes.trim()}</span>
            </button>
          )}

          {/* Retour après une pause : la charge proposée est déjà plus légère, on dit pourquoi. */}
          {away && done === 0 && (
            <p className="text-xs text-(--ep-ink)/80 leading-relaxed">
              {t(away.unit === "mois" ? "Ça fait {n} mois." : "Ça fait {n} semaines.").replace("{n}", String(away.count))} {t("Pars plus léger, tes charges vont revenir.")}
            </p>
          )}

          {chainNextName && (
            <p className="text-[11px] font-semibold text-(--ep-accent) leading-snug">
              {t("Superset : enchaîne avec")} {chainNextName}
            </p>
          )}

          {panel && panel !== "more" && (
            <div className="rounded-xl bg-(--ep-s2) border border-(--ep-line)/20 px-3 py-2.5 text-xs text-(--ep-ink)/75 leading-relaxed">
              {panel === "technique" && techniqueTip && (
                <p>
                  <b className="text-(--ep-gold)">{t(technique ?? "")} :</b> {t(techniqueTip)}
                </p>
              )}
              {panel === "tempo" && (
                <p>
                  <b className="text-(--ep-gold)">{t("Tempo")} {exercise.tempo} :</b> {tempoText ?? exercise.tempo}
                </p>
              )}
              {panel === "consigne" && <p className="whitespace-pre-wrap break-words">{programNotes}</p>}
              {panel === "history" && (
                <ul className="space-y-1">
                  {prevSets.map((s, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="w-12 shrink-0 text-(--ep-muted) font-semibold">
                        {t("Série")} {i + 1}
                      </span>
                      <span className="font-semibold text-(--ep-strong)">
                        {formatSetLine({
                          weight: s.weight,
                          reps: s.reps != null ? parseInt(s.reps, 10) : null,
                          unit: unitKey,
                          details: parseDetails(s.details),
                        })}
                        {s.rir != null ? ` · ${t("reste")} ${s.rir}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {panel === "tips" && (
                <div className="space-y-2">
                  {tensionLabel && (
                    <p>
                      <b>{t("Focus :")}</b> {tensionLabel}
                    </p>
                  )}
                  {libraryInstructions ? (
                    <>
                      <p className="whitespace-pre-wrap">{libraryInstructions}</p>
                      {/* Le repère que le coach donne partout ; un tempo réglé pour l'exercice a déjà le sien. */}
                      {(exercise.reps_unit ?? "reps") === "reps" && !exercise.tempo && <p>{t("Freine le poids au retour.")}</p>}
                    </>
                  ) : (
                    <ul className="space-y-1">
                      {getTips(exercise.name).map((tip, i) => (
                        <li key={i}>
                          {i + 1}. {tip}
                        </li>
                      ))}
                    </ul>
                  )}
                  {libraryTip?.image_url && safeExternalUrl(libraryTip.image_url) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={safeExternalUrl(libraryTip.image_url) as string} alt={exercise.name} loading="lazy" className="mt-2 w-full max-w-sm rounded-lg border border-(--ep-line)/25 object-cover" />
                  )}
                  {libraryTip?.video_url && safeExternalUrl(libraryTip.video_url) && (
                    <a
                      href={safeExternalUrl(libraryTip.video_url) as string}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 min-h-11 font-semibold text-(--ep-accent)"
                    >
                      <ExternalLink size={12} />
                      {t("Voir la vidéo d'exemple")}
                    </a>
                  )}
                </div>
              )}
              {panel === "note" && hasMachine(exercise.name) && (
                <div className="ep-machine">
                  {MACHINE_BRANDS.map((b) => <button key={b} type="button" aria-pressed={brandIn(ex.clientNotes) === b} onClick={() => onNotesChange(toggleBrand(ex.clientNotes, b))}>{b}</button>)}
                </div>
              )}
              {panel === "note" && (
                <textarea
                  ref={noteRef}
                  value={ex.clientNotes}
                  onChange={(e) => onNotesChange(e.target.value)}
                  placeholder={t("Ex. siège au cran 4, pieds en haut de la plateforme")}
                  aria-label={t("Ta note sur cet exercice")}
                  rows={2}
                  className="w-full bg-(--ep-s1) border border-(--ep-line)/30 rounded-lg px-2.5 py-2 text-xs text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/50 resize-none"
                />
              )}
              {panel === "note" && (
                <div className="ep-machine">
                  {MACHINE_SETTINGS.map((k) => <button key={k} type="button" onClick={() => { onNotesChange(addSetting(ex.clientNotes, t(k))); noteRef.current?.focus(); }}><Plus size={13} aria-hidden />{t(k)}</button>)}
                </div>
              )}
            </div>
          )}

          {/* Séries */}
          <div className="ep-ex-sets">
            {ex.sets.map((s, idx) => {
              const range = rangeForSet(ranges, idx);
              const form = techniqueForm(exercise.technique, idx, total, exercise.reps);
              if (idx === activeIdx) {
                return (
                  <SetEditor
                    key={s.localId}
                    ex={ex}
                    set={s}
                    setIdx={idx}
                    totalSets={total}
                    prefill={prefillFor(ex, idx, prevSets, prevWeight, comeback)}
                    range={range}
                    targetShown={rangesDiffer}
                    onHistory={() => togglePanel("history")}
                    prevSet={prevSets[idx] ?? null}
                    isPRCandidate={(w) => {
                      const th = getPrThreshold(s.localId);
                      return beatsRecord(w, th);
                    }}
                    video={videoStates[s.localId]}
                    hasCoach={hasCoach}
                    onChange={(patch) => onSetChange(idx, patch)}
                    onValidate={(values) => {
                      setSelected(null);
                      onValidateSet(idx, values);
                    }}
                    onFilm={(file) => onFilm(idx, file)}
                    onRetryVideo={() => onRetryVideo(idx)}
                    onSendVideo={() => onSendVideo(idx)}
                    onPause={onPause}
                  />
                );
              }
              if (s.validated) {
                const isRecord = s.localId === recordHolderId;
                return (
                  <div
                    key={s.localId}
                    className="ep-ex-line" data-done=""
                  >
                    <button
                      type="button"
                      onClick={() => onEditSet(idx)}
                      className="flex-1 min-w-0 min-h-11 flex items-center gap-2 text-left"
                      aria-label={`${t("Modifier la série")} ${idx + 1}`}
                    >
                      <span className="w-7 h-7 shrink-0 rounded-full bg-(--ep-ok)/20 text-(--ep-ok) flex items-center justify-center text-[11px] font-semibold">
                        {idx + 1}
                      </span>
                      <span className="min-w-0 truncate text-sm font-semibold text-(--ep-strong) tabular-nums">
                        {formatSetLine({
                          weight: num(s.weightKg),
                          reps: s.repsActual ? parseInt(s.repsActual, 10) : null,
                          unit: unitKey,
                          details: buildDetails(exercise.technique, form, s.segs, s.partials, setExtra(exercise, s)),
                        })}
                      </span>
                      {s.rirActual !== "" && !s.rpe && (
                        <span className="shrink-0 text-[11px] font-semibold text-(--ep-muted)">{t("reste")} {s.rirActual}</span>
                      )}
                      {isRecord && <Glyph value="🏆" size={14} className="text-(--ep-accent)" />}
                      <Pencil size={11} className="shrink-0 text-(--ep-muted) ml-auto" />
                    </button>
                    {s.saveFailed ? (
                      <button
                        type="button"
                        onClick={() => onRetrySave(idx)}
                        disabled={s.saving}
                        className="h-11 px-2 inline-flex items-center gap-1 text-[11px] font-semibold uppercase text-(--ep-warn)"
                        title={t("Pas encore enregistrée, vérifie ta connexion.")}
                      >
                        {s.saving ? <Loader2 size={13} className="animate-spin" /> : <AlertCircle size={13} />}
                        {t("Renvoyer")}
                      </button>
                    ) : (
                      <VideoControl
                        set={s}
                        video={videoStates[s.localId]}
                        onFilm={(file) => onFilm(idx, file)}
                        onRetry={() => onRetryVideo(idx)}
                        onSend={() => onSendVideo(idx)}
                        hasCoach={hasCoach}
                      />
                    )}
                  </div>
                );
              }
              return (
                <div key={s.localId} className="ep-ex-line">
                  <button
                    type="button"
                    onClick={() => setSelected(s.localId)}
                    className="flex-1 min-w-0 min-h-11 flex items-center gap-2 text-left"
                    aria-label={`${t("Passer à la série")} ${idx + 1}`}
                  >
                    <span className="w-7 h-7 shrink-0 rounded-full border border-(--ep-line)/35 text-(--ep-muted) flex items-center justify-center text-[11px] font-semibold">
                      {idx + 1}
                    </span>
                    <span className="truncate text-xs text-(--ep-muted)">
                      {form.amrap ? t("max de reps") : targetText(range, unit, false, exercise.reps)}
                      {form.segments ? ` · ${t(techniqueLabel(exercise.technique) ?? "")}` : ""}
                    </span>
                  </button>
                  {total > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveSet(idx)}
                      className="h-11 w-11 shrink-0 flex items-center justify-center text-(--ep-muted)"
                      aria-label={`${t("Retirer la série")} ${idx + 1}`}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Actions de l'exercice : 4 gros boutons, le reste dans « Plus ». */}
          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
            {[
              { key: "add", icon: <Plus size={15} />, label: t("Série"), onClick: onAddSet },
              { key: "busy", icon: <Clock3 size={15} />, label: t("Occupée"), onClick: onBusy },
              { key: "swap", icon: <Repeat size={15} />, label: t("Changer"), onClick: onReplace },
              { key: "more", icon: <MoreHorizontal size={15} />, label: t("Plus"), onClick: () => togglePanel("more") },
            ].map((a) => (
              <button
                key={a.key}
                type="button"
                onClick={a.onClick}
                aria-expanded={a.key === "more" ? panel === "more" : undefined}
                className="ep-ex-act"
              >
                {a.icon}
                {a.label}
              </button>
            ))}
          </div>
          {panel === "more" && (
            <div className="ep-ex-more">
              {canMoveUp && <button type="button" onClick={() => onMove(-1)}><ChevronUp size={18} aria-hidden />{t("Le faire plus tôt")}</button>}
              {canMoveDown && <button type="button" onClick={() => onMove(1)}><ChevronDown size={18} aria-hidden />{t("Le faire plus tard")}</button>}
              {total > 1 && activeIdx !== -1 && <button type="button" onClick={() => onRemoveSet(activeIdx)}><Minus size={18} aria-hidden />{t("Enlever une série")}</button>}
              <button type="button" onClick={() => setPainOpen((v) => !v)} aria-expanded={painOpen} data-warn=""><HeartPulse size={18} aria-hidden />{t("J'ai mal")}</button>
              <button type="button" onClick={onRemove} data-danger=""><Trash2 size={18} aria-hidden />{t("Enlever l'exercice")}</button>
            </div>
          )}
          {/* Douleur pendant l'exercice (C63) : réponse sûre, jamais de
              diagnostic ni de « force », jamais de remplacement automatique
              (règle Douleur de lib/coaching-knowledge.ts). La personne
              arrête l'exercice ou note la gêne pour son coach. */}
          {panel === "more" && painOpen && (
            <div className="rounded-xl border border-(--ep-warn)/40 bg-(--ep-s2) p-3 space-y-2.5" role="region" aria-label={t("Douleur pendant l'exercice")}>
              <p className="text-[12px] font-semibold leading-snug" style={{ color: "var(--ep-bad)" }}>{t(PAIN_RED_FLAGS)}</p>
              <p className="text-[12px] text-(--ep-ink)/70 leading-snug">{t(hasCoach ? PAIN_GUIDANCE : PAIN_GUIDANCE_SOLO)}</p>
              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  disabled={painNoted}
                  onClick={() => {
                    // Arrête l'exercice : les séries pas encore faites sont retirées
                    // (de la dernière à la première), les séries faites restent.
                    for (let i = ex.sets.length - 1; i >= 0; i--) if (!ex.sets[i].validated) onRemoveSet(i);
                    if (!ex.clientNotes.includes(PAIN_NOTE)) onNotesChange(ex.clientNotes ? `${ex.clientNotes}\n${PAIN_NOTE}` : PAIN_NOTE);
                    setPainNoted(true);
                  }}
                  className="min-h-11 rounded-xl text-[12px] font-semibold disabled:opacity-50"
                  style={{ background: "var(--ep-warn)", color: "var(--ep-bg)" }}
                >
                  {t(hasCoach ? (painNoted ? "Exercice arrêté, gêne notée pour ton coach" : "Arrêter cet exercice et le noter pour mon coach") : painNoted ? "Exercice arrêté, douleur notée" : "Arrêter cet exercice et le noter")}
                </button>
                {!painNoted && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!ex.clientNotes.includes(PAIN_NOTE)) onNotesChange(ex.clientNotes ? `${ex.clientNotes}\n${PAIN_NOTE}` : PAIN_NOTE);
                      setPainNoted(true);
                    }}
                    className="min-h-11 rounded-xl border border-(--ep-line)/35 text-[12px] font-semibold text-(--ep-strong)"
                  >
                    {t(hasCoach ? "Juste le noter pour mon coach" : "Juste le noter")}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
