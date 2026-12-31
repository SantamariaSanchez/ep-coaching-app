"use client";

// Ses calories, sur un seul écran : on règle la fiche, le chiffre suit. Le
// calcul vient de lib/energy-needs.ts et lib/coaching-knowledge.ts ; on peut
// toujours taper son propre chiffre par-dessus.

import { useState } from "react";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import { frNumber } from "@/lib/fr-number";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { estimateEnergy } from "@/lib/energy-needs";
import { LOW_WEIGHT_MESSAGE, computeMacroTargets, deficitFloor, lowForHeight, macrosToKcal, type NutritionPhase } from "@/lib/coaching-knowledge";
import { MATERNITY_FOOD_MESSAGE } from "@/lib/maternity";
import { EATING_RELATION_OPTIONS, EATING_RELATION_QUESTION, EATING_STOP_MESSAGE, deficitAllowed, eatingSafetyLevel, type EatingRelation } from "@/lib/eating-safety";
import type { NutritionProfile, NutritionProfileInput } from "@/utils/nutrition";

const GOALS: { key: NutritionPhase; label: string }[] = [
  { key: "deficit", label: "Perdre" },
  { key: "maintenance", label: "Maintenir" },
  { key: "surplus", label: "Prendre" },
];
const DAYS_AT_WORK = [
  { key: 0, label: "Sur une chaise" },
  { key: 150, label: "Debout" },
  { key: 350, label: "Physique" },
];

const num = (s: string) => parseFloat(s.replace(",", ".")) || 0;
const plain = (n: number | null | undefined) => (n ? String(n) : "");

export function useTargets(profile: NutritionProfile | null, weight: number | null, relation: EatingRelation | null, askRelation: boolean, maternity = false, self = false) {
  const locale = useLocale();
  const str = (n: number | null | undefined) => (locale === "fr" ? plain(n).replace(".", ",") : plain(n));
  const [f, setF] = useState({
    gender: profile?.gender ?? "Femme",
    weight: str(profile?.weight ?? weight),
    height: str(profile?.height),
    age: str(profile?.age),
    sessions: str(profile?.sessions_per_week ?? 3),
    steps: str(profile?.steps_per_day ?? 7000),
    work: profile?.activity_level ?? 0,
    phase: (profile?.phase ?? "maintenance") as NutritionPhase,
  });
  // Ses propres chiffres, quand elle en a tapé (ou déjà enregistré).
  const [own, setOwn] = useState<{ p: number; c: number; f: number } | null>(
    profile?.calories_target ? { p: profile.proteins_target ?? 0, c: profile.carbs_target ?? 0, f: profile.fats_target ?? 0 } : null
  );
  const [kcalText, setKcalText] = useState<string | null>(null);
  const [savedKcal, setSavedKcal] = useState(profile?.calories_target ?? null);
  const [rel, setRel] = useState(relation);
  // Seule, elle ne peut pas viser moins quand son poids est déjà bas. Un coach décide.
  const light = self && lowForHeight(num(f.weight), num(f.height));
  const blocked = maternity || light || !deficitAllowed(eatingSafetyLevel(rel));
  const energy = estimateEnergy({ gender: f.gender, weight: num(f.weight), height: num(f.height), age: num(f.age), trainingType: profile?.training_type ?? "Musculation", sessionsPerWeek: num(f.sessions), sessionMinutes: profile?.session_duration || 60, stepsPerDay: num(f.steps), activityKcal: f.work });
  const phase: NutritionPhase = f.phase === "deficit" && (blocked || (askRelation && rel === null)) ? "maintenance" : f.phase;
  const auto = energy ? computeMacroTargets({ weightKg: num(f.weight), heightCm: num(f.height), gender: f.gender, tdee: energy.tdee, phase, level: "debutant" }) : null;
  const macros = own ?? (auto ? { p: auto.proteins, c: auto.carbs, f: auto.fats } : null);
  const calories = own ? savedKcal ?? macrosToKcal({ protein: own.p, carbs: own.c, fat: own.f }) : auto?.calories ?? 0;
  const value = macros ? { calories, proteins: macros.p, carbs: macros.c, fats: macros.f } : null;

  // Le moins qu'elle peut viser sans coach, si son chiffre passe dessous.
  const floor = self && energy ? Math.round(deficitFloor(f.gender, energy.tdee) / 10) * 10 : 0;

  return {
    f, value, kcalText, blocked, rel, phase,
    tooLow: value && floor && value.calories < floor - 10 ? floor : null,
    /** Pourquoi « Perdre » n'est pas proposé. */
    why: maternity ? MATERNITY_FOOD_MESSAGE : !deficitAllowed(eatingSafetyLevel(rel)) ? EATING_STOP_MESSAGE : LOW_WEIGHT_MESSAGE,
    needsAnswer: !blocked && f.phase === "deficit" && askRelation && rel === null,
    setRel,
    /** Changer la fiche relance le calcul. */
    set(patch: Partial<typeof f>) { setF({ ...f, ...patch }); setOwn(null); setSavedKcal(null); setKcalText(null); },
    setKcal(text: string) {
      setKcalText(text);
      const k = num(text);
      if (!k) return;
      // Les glucides absorbent l'écart : protéines et lipides ne bougent pas.
      const base = macros ?? { p: Math.round((k * 0.25) / 4), c: 0, f: Math.round((k * 0.3) / 9) };
      setOwn({ ...base, c: Math.max(0, Math.round((k - base.p * 4 - base.f * 9) / 4)) });
      setSavedKcal(Math.round(k));
    },
    setMacro(key: "p" | "c" | "f", text: string) { setOwn({ ...(macros ?? { p: 0, c: 0, f: 0 }), [key]: Math.round(num(text)) }); setSavedKcal(null); setKcalText(null); },
    input(): NutritionProfileInput | null {
      if (!value || value.calories < Math.max(800, floor - 10) || !energy) return null;
      return {
        calories_target: value.calories, proteins_target: value.proteins, carbs_target: value.carbs, fats_target: value.fats,
        calories_offset_rest: profile?.calories_offset_rest ?? null, calories_offset_high: profile?.calories_offset_high ?? null,
        tdee: Math.round(energy.tdee), bmr: Math.round(energy.bmr), phase, gender: f.gender,
        weight: num(f.weight), height: num(f.height), age: num(f.age),
        training_type: profile?.training_type ?? "Musculation", sessions_per_week: num(f.sessions), session_duration: profile?.session_duration || 60,
        steps_per_day: num(f.steps), activity_level: f.work,
      };
    },
  };
}

export type Targets = ReturnType<typeof useTargets>;

export default function TargetsForm({ s, onAnswer, bare = false }: { s: Targets; onAnswer?: (v: EatingRelation) => void; /** Un modèle : juste les chiffres, sans la fiche de quelqu'un. */ bare?: boolean }) {
  const t = useT();
  const quiet = useQuietFood();
  const field = (label: string, unit: string, value: string, change: (v: string) => void) => (
    <label className="ep-tf-cell">
      <small>{t(label)}</small>
      <span><input data-big inputMode="decimal" value={value} onChange={(e) => change(e.target.value)} onFocus={(e) => e.currentTarget.select()} placeholder="0" aria-label={t(label)} />{unit && <i>{unit}</i>}</span>
    </label>
  );
  const seg = <T extends string | number>(label: string, options: { key: T; label: string }[], value: T, pick: (v: T) => void) => (
    <div className="ep-seg" role="radiogroup" aria-label={t(label)}>
      {options.map((o) => <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => pick(o.key)}>{t(o.label)}</button>)}
    </div>
  );
  if (quiet) return <p className="ep-tf-note">{t(EATING_STOP_MESSAGE)}</p>;
  return (
    <div className="ep-tf">
      <label className="ep-tf-kcal" data-hue="kcal">
        <input data-big inputMode="numeric" value={s.kcalText ?? (s.value ? String(s.value.calories) : "")} onChange={(e) => s.setKcal(e.target.value)} onFocus={(e) => e.currentTarget.select()} placeholder="0" aria-label={t("Calories par jour")} />
        <span>kcal</span>
      </label>
      <div className="ep-tf-macros">
        {([["p", "Protéines", "prot", s.value?.proteins], ["c", "Glucides", "glu", s.value?.carbs], ["f", "Lipides", "lip", s.value?.fats]] as const).map(([key, label, hue, v]) => (
          <label key={key} data-hue={hue}><span><input data-big inputMode="numeric" value={v ? String(v) : ""} onChange={(e) => s.setMacro(key, e.target.value)} onFocus={(e) => e.currentTarget.select()} placeholder="0" aria-label={t(label)} />g</span><small>{t(label)}</small></label>
        ))}
      </div>
      {!bare && <>
      {seg("Objectif", s.blocked ? GOALS.filter((g) => g.key !== "deficit") : GOALS, s.f.phase === "deficit" && s.blocked ? "maintenance" : s.f.phase, (phase) => s.set({ phase }))}
      {s.needsAnswer && onAnswer && (
        <div className="ep-tf-ask">
          <p>{t(EATING_RELATION_QUESTION)}</p>
          <div className="ep-chips" data-wrap>{EATING_RELATION_OPTIONS.map((o) => <button key={o.value} type="button" className="ep-chip" onClick={() => onAnswer(o.value)}>{t(o.label)}</button>)}</div>
        </div>
      )}
      {s.tooLow && <p className="ep-tf-note">{t("Sans coach, garde au moins {n} kcal par jour.", { n: frNumber(s.tooLow) })}</p>}
      {s.blocked && <p className="ep-tf-note">{t(s.why)}</p>}
      <div className="ep-tf-grid">
        {field("Poids", "kg", s.f.weight, (weight) => s.set({ weight }))}
        {field("Taille", "cm", s.f.height, (height) => s.set({ height }))}
        {field("Âge", "ans", s.f.age, (age) => s.set({ age }))}
        {field("Séances", "/ sem", s.f.sessions, (sessions) => s.set({ sessions }))}
        {field("Pas", "/ jour", s.f.steps, (steps) => s.set({ steps }))}
        <button type="button" className="ep-tf-cell" onClick={() => s.set({ gender: s.f.gender === "Femme" ? "Homme" : "Femme" })}><small>{t("Sexe")}</small><span>{t(s.f.gender)}</span></button>
      </div>
      {seg("Travail", DAYS_AT_WORK, DAYS_AT_WORK.reduce((a, b) => (Math.abs(b.key - s.f.work) < Math.abs(a.key - s.f.work) ? b : a)).key, (work) => s.set({ work }))}
      </>}
    </div>
  );
}
