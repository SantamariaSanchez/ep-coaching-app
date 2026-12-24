"use client";

import Glyph from "@/components/ui/Glyph";
import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowLeft, Sparkles, Check, Loader2 } from "lucide-react";
import {
  GOAL_LABELS, LEVEL_LABELS, EQUIPMENT_PREF_LABELS, SESSION_LENGTH_LABELS,
  DAYS_OPTIONS, generateProgram,
  type Goal, type Level, type EquipmentPref, type SessionLength, type DaysPerWeek,
  type ProgramCreatorAnswers,
} from "@/lib/program-creator";
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/volume-data";
import type { ProgramInput } from "@/utils/programs";

type StepKey = "goal" | "level" | "days" | "equipment" | "length" | "priority" | "result";
const STEP_ORDER: StepKey[] = ["goal", "level", "days", "equipment", "length", "priority", "result"];

function OptionGrid<T extends string>({
  options,
  labels,
  value,
  onSelect,
  cols = 2,
}: {
  options: T[];
  labels: Record<string, string>;
  value: T | null;
  onSelect: (v: T) => void;
  cols?: number;
}) {
  return (
    <div className={`grid gap-2.5`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            onClick={() => onSelect(opt)}
            className={`text-left px-4 py-3.5 rounded-xl border text-sm font-semibold transition-all ${
              active
                ? "bg-(--ep-accent)/15 border-(--ep-accent)/50 text-(--ep-strong)"
                : "bg-(--ep-s1) border-(--ep-line)/25 text-(--ep-muted) hover:border-(--ep-line)/50"
            }`}
          >
            {labels[opt]}
          </button>
        );
      })}
    </div>
  );
}

export default function ProgramCreatorWizard({
  saveProgram,
  clientId,
  onSaved,
}: {
  saveProgram: (clientId: string, input: ProgramInput) => Promise<{ error?: string }>;
  clientId: string;
  onSaved?: () => void;
}) {
  const t = useT();
  const [stepIdx, setStepIdx] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);

  const [goal, setGoal] = useState<Goal | null>(null);
  const [level, setLevel] = useState<Level | null>(null);
  const [daysPerWeek, setDaysPerWeek] = useState<DaysPerWeek | null>(null);
  const [equipment, setEquipment] = useState<EquipmentPref | null>(null);
  const [sessionLength, setSessionLength] = useState<SessionLength | null>(null);
  const [priorityGroups, setPriorityGroups] = useState<Set<MuscleGroup>>(new Set());

  const [result, setResult] = useState<ProgramInput | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");

  const step = STEP_ORDER[stepIdx];

  function togglePriority(g: MuscleGroup) {
    setPriorityGroups((prev) => {
      const next = new Set(prev);
      if (next.has(g)) next.delete(g);
      else if (next.size < 3) next.add(g);
      return next;
    });
  }

  function go(next: number, dir: 1 | -1) {
    setDirection(dir);
    setStepIdx(next);
  }

  function canAdvance(): boolean {
    if (step === "goal") return !!goal;
    if (step === "level") return !!level;
    if (step === "days") return !!daysPerWeek;
    if (step === "equipment") return !!equipment;
    if (step === "length") return !!sessionLength;
    return true; // priority optional
  }

  function handleNext() {
    if (step === "priority") {
      const answers: ProgramCreatorAnswers = {
        goal: goal!,
        level: level!,
        daysPerWeek: daysPerWeek!,
        equipment: equipment!,
        sessionLength: sessionLength!,
        priorityGroups: [...priorityGroups],
      };
      setResult(generateProgram(answers));
    }
    go(stepIdx + 1, 1);
  }

  function handleRestart() {
    setStepIdx(0);
    setGoal(null);
    setLevel(null);
    setDaysPerWeek(null);
    setEquipment(null);
    setSessionLength(null);
    setPriorityGroups(new Set());
    setResult(null);
    setSaveStatus("idle");
  }

  async function handleSave() {
    if (!result) return;
    setSaveStatus("saving");
    const res = await saveProgram(clientId, result);
    if (res.error) {
      setSaveStatus("error");
      setSaveError(res.error);
    } else {
      setSaveStatus("saved");
      onSaved?.();
    }
  }

  const progress = ((stepIdx + 1) / STEP_ORDER.length) * 100;
  const totalExercises = result?.days.reduce((sum, d) => sum + d.exercises.length, 0) ?? 0;

  return (
    <div className="bg-(--ep-s2) border border-(--ep-line)/20 rounded-2xl p-5 md:p-8 max-w-xl mx-auto">
      {step !== "result" && (
        <div className="h-1 bg-(--ep-line)/15 rounded-full mb-7 overflow-hidden">
          <div className="h-full bg-(--ep-accent) rounded-full transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}

      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={step}
          custom={direction}
          // transform explicite, pas le raccourci x (voir OnboardingTour.tsx)
          initial={{ opacity: 0, transform: `translateX(${direction > 0 ? 30 : -30}px)` }}
          animate={{ opacity: 1, transform: "translateX(0px)" }}
          exit={{ opacity: 0, transform: `translateX(${direction > 0 ? -30 : 30}px)` }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        >
          {step === "goal" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{t("Ton objectif principal ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{t("On calibre séries, reps et repos en fonction.")}</p>
              <OptionGrid options={Object.keys(GOAL_LABELS) as Goal[]} labels={GOAL_LABELS} value={goal} onSelect={setGoal} />
            </div>
          )}

          {step === "level" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{t("Ton niveau ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{t("Pour choisir des exercices adaptés à ta maîtrise technique.")}</p>
              <OptionGrid options={Object.keys(LEVEL_LABELS) as Level[]} labels={LEVEL_LABELS} value={level} onSelect={setLevel} cols={1} />
            </div>
          )}

          {step === "days" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{t("Combien de jours par semaine ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{t("On choisit le split (full body, haut/bas, push/pull/legs...) en fonction.")}</p>
              <div className="grid grid-cols-5 gap-2">
                {DAYS_OPTIONS.map((d) => (
                  <button
                    key={d}
                    onClick={() => setDaysPerWeek(d)}
                    className={`py-3.5 rounded-xl border text-sm font-semibold transition-all ${
                      daysPerWeek === d
                        ? "bg-(--ep-accent)/15 border-(--ep-accent)/50 text-(--ep-strong)"
                        : "bg-(--ep-s1) border-(--ep-line)/25 text-(--ep-muted) hover:border-(--ep-line)/50"
                    }`}
                  >
                    {d}j
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === "equipment" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{t("Quel matériel as-tu ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{t("On ne te proposera que des exercices réalisables.")}</p>
              <OptionGrid options={Object.keys(EQUIPMENT_PREF_LABELS) as EquipmentPref[]} labels={EQUIPMENT_PREF_LABELS} value={equipment} onSelect={setEquipment} cols={1} />
            </div>
          )}

          {step === "length" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{t("Durée de séance visée ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{t("Détermine le nombre d'exercices par séance.")}</p>
              <OptionGrid options={Object.keys(SESSION_LENGTH_LABELS) as SessionLength[]} labels={SESSION_LENGTH_LABELS} value={sessionLength} onSelect={setSessionLength} cols={1} />
            </div>
          )}

          {step === "priority" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">
                {t("Des zones à prioriser ?")}{" "}<span className="text-(--ep-muted) font-normal text-sm">{t("(optionnel, max 3)")}</span>
              </h2>
              <p className="text-xs text-(--ep-muted) mb-5">{t("Elles recevront un exercice de plus à chaque séance où elles apparaissent.")}</p>
              <div className="flex flex-wrap gap-2">
                {MUSCLE_GROUPS.map((g) => {
                  const active = priorityGroups.has(g);
                  return (
                    <button
                      key={g}
                      onClick={() => togglePriority(g)}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                        active
                          ? "bg-(--ep-accent) border-(--ep-accent) text-(--ep-on-accent)"
                          : "bg-(--ep-s1) border-(--ep-line)/25 text-(--ep-muted) hover:border-(--ep-line)/50"
                      }`}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === "result" && (
            <div>
              {!result ? (
                <p className="text-sm text-(--ep-muted) text-center py-10">{t("Erreur de génération, réessaie.")}</p>
              ) : (
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles size={16} className="text-(--ep-accent)" />
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent)">
                      {t("Ton programme sur mesure")}
                    </p>
                  </div>
                  <h2 className="text-2xl font-semibold text-(--ep-strong) mb-1">{result.name}</h2>
                  <p className="text-xs text-(--ep-muted) mb-5">
                    {result.days.length}{" "}{t("séance")}{result.days.length !== 1 ? "s" : ""} · {totalExercises}{" "}{t("exercice")}{totalExercises !== 1 ? "s" : ""}{" "}{t("au total")}
                  </p>

                  <div className="space-y-3 mb-5 max-h-80 overflow-y-auto pr-1">
                    {result.days.map((day, di) => (
                      <div key={di} className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) mb-2">
                          {day.day_label}
                        </p>
                        <div className="space-y-1.5">
                          {day.exercises.map((ex, ei) => (
                            <div key={ei} className="flex items-center justify-between gap-2">
                              <p className="text-xs text-(--ep-ink)/75 truncate">{ex.name}</p>
                              <p className="text-[11px] text-(--ep-muted) flex-shrink-0">
                                {ex.sets} × {ex.reps}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2 flex-wrap">
                    <button
                      onClick={handleRestart}
                      className="flex-1 text-xs font-semibold uppercase tracking-widest text-(--ep-muted) border border-(--ep-line)/25 hover:border-(--ep-line)/50 rounded-lg px-4 py-2.5"
                    >
                      {t("Recommencer")}
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={saveStatus === "saving" || saveStatus === "saved"}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-60 text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-4 py-2.5 rounded-lg transition-colors"
                    >
                      {saveStatus === "saving" ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : saveStatus === "saved" ? (
                        <>
                          <Check size={13} />{" "}{t("Programme activé")}
                        </>
                      ) : (
                        t("Activer ce programme")
                      )}
                    </button>
                  </div>
                  {saveStatus === "error" && (
                    <p className="text-[11px] text-red-400 font-semibold mt-2"><Glyph value="⚠" /> {t(saveError)}</p>
                  )}
                  {saveStatus === "saved" && (
                    <p className="text-[11px] text-(--ep-muted) mt-2">
                      {t("Remplace ton programme actif, visible dans l'onglet Programme.")}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {step !== "result" && (
        <div className="flex gap-2 mt-7">
          {stepIdx > 0 && (
            <button
              onClick={() => go(stepIdx - 1, -1)}
              aria-label={t("Étape précédente")}
              className="w-12 h-12 flex items-center justify-center rounded-xl border border-(--ep-line)/25 text-(--ep-muted) flex-shrink-0"
            >
              <ArrowLeft size={16} />
            </button>
          )}
          <button
            onClick={handleNext}
            disabled={!canAdvance()}
            className="flex-1 flex items-center justify-center gap-2 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-40 text-(--ep-on-accent) text-sm font-semibold uppercase tracking-widest h-12 rounded-xl transition-colors"
          >
            {step === "priority" ? t("Créer mon programme") : t("Suivant")} <ArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
