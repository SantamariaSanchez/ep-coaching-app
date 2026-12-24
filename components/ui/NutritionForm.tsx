"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { proteinGPerKgFor, fatGPerKgFor, NUTRITION_RULES } from "@/lib/coaching-knowledge";
import {
  EATING_RELATION_OPTIONS,
  EATING_RELATION_QUESTION,
  EATING_STOP_MESSAGE,
  EATING_STOP_TITLE,
  EATING_WATCH_MESSAGE,
  deficitAllowed,
  eatingSafetyLevel,
  type EatingRelation,
  type EatingSafetyLevel,
} from "@/lib/eating-safety";
import { useState, useMemo, useEffect } from "react";
import type { NutritionProfile, NutritionProfileInput } from "@/utils/nutrition";
import type { DailyLog } from "@/utils/daily-logs";
import { computeObservedTdee } from "@/lib/tdee-suggestion";
import { AlertCircle, Check, FlameKindling, TrendingUp, ChevronDown } from "lucide-react";

const TRAINING_TYPES = [
  { label: "Musculation", kcal_per_hour: 45 },
  { label: "Cardio léger", kcal_per_hour: 200 },
  { label: "Cardio modéré", kcal_per_hour: 350 },
  { label: "Cardio intense", kcal_per_hour: 500 },
];

// Activité professionnelle uniquement — volontairement indépendante des pas
// quotidiens (déjà comptés séparément juste en dessous). Avant cette
// correction, les deux termes se chevauchaient (marcher = pas ET "niveau
// d'activité"), ce qui gonflait artificiellement le TDEE de toute personne
// remplissant les deux champs.
const ACTIVITY_LEVELS = [
  { label: "Assis (bureau)", value: 0 },
  { label: "Debout / déplacements", value: 150 },
  { label: "Physique (manutention, chantier)", value: 350 },
  { label: "Très physique", value: 600 },
];

const PHASE_ADJUSTMENTS: Record<string, { label: string; value: number }[]> = {
  deficit: [
    { label: "−300 kcal", value: -300 },
    { label: "−400 kcal", value: -400 },
    { label: "−500 kcal", value: -500 },
  ],
  maintenance: [{ label: "0 kcal", value: 0 }],
  surplus: [
    { label: "+200 kcal", value: 200 },
    { label: "+300 kcal", value: 300 },
    { label: "+400 kcal", value: 400 },
  ],
};

const inputCls =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/60 transition-colors";

const labelCls =
  "text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 block";

// Repliable (2026-08-19, retour direct : "regarde sur toute l'appli si tu
// trouve des endroit où c'est mieux de mettre un bouton... pour pas que ya
// trop de truc d'un coup") : ce calculateur enchaîne 8 blocs, chacun
// alimentant le suivant — pas un vrai wizard (le coach doit pouvoir revenir
// corriger n'importe quel bloc librement), donc pas d'onglets. Seuls les 3
// blocs de saisie les plus longs (données de base, activité sportive,
// activité quotidienne) sont repliables ; objectif, résultats calculés et
// objectifs à enregistrer restent toujours visibles, ce sont eux qu'on
// consulte en ajustant les blocs repliables au-dessus.
function CollapsibleSection({
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  title: string;
  summary?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={`w-full flex items-center gap-2 text-left ${open ? "mb-4" : ""}`}
      >
        <p className={labelCls + " mb-0 flex-shrink-0"}>{title}</p>
        {!open && summary && (
          <span className="text-[11px] text-(--ep-muted) truncate">{summary}</span>
        )}
        <ChevronDown
          size={14}
          className="flex-shrink-0 ml-auto text-(--ep-muted) transition-transform"
          style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)" }}
        />
      </button>
      {open && children}
    </div>
  );
}

export default function NutritionForm({
  clientId,
  existingProfile,
  clientWeight,
  recentDailyLogs = [],
  saveNutritionProfile,
  eatingRelation = null,
  setEatingRelation,
  viewerIsCoach = false,
}: {
  clientId: string;
  existingProfile: NutritionProfile | null;
  /** Réponse déjà enregistrée sur la relation à l'alimentation (null = jamais posée). */
  eatingRelation?: EatingRelation | null;
  /** Si fourni, la question est posée dans le formulaire tant qu'elle n'a pas de réponse. */
  setEatingRelation?: (value: string) => Promise<{ error?: string; level?: EatingSafetyLevel }>;
  viewerIsCoach?: boolean;
  clientWeight: number | null;
  /** Bilans des ~21 derniers jours — sert à comparer le TDEE formule vs réel */
  recentDailyLogs?: DailyLog[];
  saveNutritionProfile: (
    clientId: string,
    data: NutritionProfileInput
  ) => Promise<{ error?: string }>;
}) {
  const tr = useT();
  const lsKey = `ep-tdee-${clientId}`;

  // Dépistage avant tout déficit chiffré (lib/eating-safety.ts) : « actuel »
  // ou « je ne sais pas » bloque le déficit, « passé » prévient seulement.
  const [relation, setRelation] = useState<EatingRelation | null>(eatingRelation);
  const [relationSaving, setRelationSaving] = useState(false);
  const safetyLevel = eatingSafetyLevel(relation);
  const mustAskRelation = !!setEatingRelation && relation === null;
  const deficitBlocked = !deficitAllowed(safetyLevel) || mustAskRelation;
  async function answerRelation(value: EatingRelation) {
    if (!setEatingRelation) return;
    setRelationSaving(true);
    const res = await setEatingRelation(value);
    setRelationSaving(false);
    if (res.error) return;
    setRelation(value);
    if (!deficitAllowed(eatingSafetyLevel(value))) {
      setForm((f) => (f.phase === "deficit" ? { ...f, phase: "maintenance", adjustment: "0" } : f));
    }
  }

  const [form, setForm] = useState(() => {
    return {
      gender: (existingProfile?.gender ?? "Homme") as "Homme" | "Femme",
      // La valeur sauvegardée par le coach (override) prime sur le dernier
      // poids loggé par le client — sinon toute correction manuelle était
      // écrasée au rechargement suivant.
      weight: existingProfile?.weight != null ? String(existingProfile.weight) : clientWeight ? String(clientWeight) : "",
      height: existingProfile?.height != null ? String(existingProfile.height) : "",
      age: existingProfile?.age != null ? String(existingProfile.age) : "",
      trainingType: existingProfile?.training_type ?? "Musculation",
      sessionsPerWeek: existingProfile?.sessions_per_week != null ? String(existingProfile.sessions_per_week) : "",
      sessionDuration: existingProfile?.session_duration != null ? String(existingProfile.session_duration) : "",
      stepsPerDay: existingProfile?.steps_per_day != null ? String(existingProfile.steps_per_day) : "",
      activityLevel: existingProfile?.activity_level != null ? String(existingProfile.activity_level) : "0",
      phase: existingProfile?.phase ?? "maintenance",
      adjustment: existingProfile?.phase === "deficit"
        ? "-300"
        : existingProfile?.phase === "surplus"
        ? "200"
        : "0",
      offsetRest: existingProfile?.calories_offset_rest != null ? String(existingProfile.calories_offset_rest) : "",
      offsetHigh: existingProfile?.calories_offset_high != null ? String(existingProfile.calories_offset_high) : "",
    };
  });

  // Repliés par défaut quand un profil existe déjà (déjà rempli, on vient
  // surtout consulter/ajuster), dépliés d'entrée sur un profil vierge.
  const [openBase, setOpenBase] = useState(!existingProfile);
  const [openSport, setOpenSport] = useState(!existingProfile);
  const [openDaily, setOpenDaily] = useState(!existingProfile);

  // Restore saved inputs from localStorage on mount (only as a fallback when
  // no profile is saved in the DB yet — DB values always take priority)
  useEffect(() => {
    if (existingProfile) return;
    try {
      const saved = localStorage.getItem(lsKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        setForm((prev) => ({ ...prev, ...parsed }));
      }
    } catch {}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lsKey]);

  // Persist inputs to localStorage on every change
  useEffect(() => {
    try {
      localStorage.setItem(lsKey, JSON.stringify(form));
    } catch {}
  }, [form, lsKey]);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Objectifs enregistrés — décorrélés du calcul TDEE ────────────────────
  // Le TDEE (ci-dessous, "calc") reste affiché comme repère de maintenance,
  // mais ce n'est plus lui qui verrouille les valeurs sauvegardées. Tant que
  // le coach n'a rien tapé manuellement, les champs suivent le calcul en
  // direct (zéro friction pour une première configuration). Dès qu'il tape
  // une valeur, le calcul arrête de les écraser — modifier calories/macros
  // devient un geste direct et rapide, plus besoin de bidouiller poids/âge
  // pour forcer un chiffre rond.
  const [targetsTouched, setTargetsTouched] = useState(
    existingProfile?.calories_target != null
  );
  const [manualTargets, setManualTargets] = useState({
    calories: existingProfile?.calories_target != null ? String(existingProfile.calories_target) : "",
    proteins: existingProfile?.proteins_target != null ? String(existingProfile.proteins_target) : "",
    carbs: existingProfile?.carbs_target != null ? String(existingProfile.carbs_target) : "",
    fats: existingProfile?.fats_target != null ? String(existingProfile.fats_target) : "",
  });

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "phase") {
        const adj = PHASE_ADJUSTMENTS[value as string];
        if (adj) next.adjustment = String(adj[0].value);
      }
      return next;
    });
  }

  const calc = useMemo(() => {
    const w = parseFloat(form.weight);
    const h = parseFloat(form.height);
    const a = parseFloat(form.age);
    if (!w || !h || !a || w <= 0 || h <= 0 || a <= 0) return null;

    const bmr =
      form.gender === "Homme"
        ? 10 * w + 6.25 * h - 5 * a + 5
        : 10 * w + 6.25 * h - 5 * a - 161;

    const kcalPerHour =
      TRAINING_TYPES.find((t) => t.label === form.trainingType)
        ?.kcal_per_hour ?? 45;
    const sessions = parseFloat(form.sessionsPerWeek) || 0;
    const duration = parseFloat(form.sessionDuration) || 0;
    const eat = kcalPerHour * (duration / 60) * sessions / 7;

    const steps = parseFloat(form.stepsPerDay) || 0;
    const neatSteps = steps * 0.04;
    const neatActivity = parseFloat(form.activityLevel) || 0;
    const neat = neatSteps + neatActivity;

    const tef = 0.1 * (bmr + eat + neat);
    const tdee = bmr + eat + neat + tef;

    const adj = parseFloat(form.adjustment) || 0;
    const caloriesTarget = tdee + adj;

    // Protéines plus hautes en déficit, lipides jamais sous 20 % des
    // calories (règles partagées : lib/coaching-knowledge.ts).
    const phaseKey = form.phase === "deficit" || form.phase === "surplus" ? form.phase : "maintenance";
    const proteinsG = proteinGPerKgFor(phaseKey) * w;
    const fatsG = Math.max(fatGPerKgFor(phaseKey) * w, (NUTRITION_RULES.fatPctKcal.min * caloriesTarget) / 9);
    const proteinsKcal = proteinsG * 4;
    const fatsKcal = fatsG * 9;
    const carbsG = Math.max(0, (caloriesTarget - proteinsKcal - fatsKcal) / 4);

    return {
      bmr: Math.round(bmr),
      eat: Math.round(eat),
      neat: Math.round(neat),
      tef: Math.round(tef),
      tdee: Math.round(tdee),
      caloriesTarget: Math.round(caloriesTarget),
      proteinsG: Math.round(proteinsG),
      fatsG: Math.round(fatsG),
      carbsG: Math.round(carbsG),
    };
  }, [form]);

  const effectiveTargets = targetsTouched
    ? manualTargets
    : calc
    ? {
        calories: String(calc.caloriesTarget),
        proteins: String(calc.proteinsG),
        carbs: String(calc.carbsG),
        fats: String(calc.fatsG),
      }
    : manualTargets;

  function setTarget(key: keyof typeof manualTargets, value: string) {
    setManualTargets({ ...effectiveTargets, [key]: value });
    setTargetsTouched(true);
  }

  function resetTargetsToCalc() {
    if (!calc) return;
    setManualTargets({
      calories: String(calc.caloriesTarget),
      proteins: String(calc.proteinsG),
      carbs: String(calc.carbsG),
      fats: String(calc.fatsG),
    });
    setTargetsTouched(false);
  }

  // Compare le TDEE formule (ci-dessus, jamais mis à jour tout seul) au TDEE
  // observé réellement à partir du bilan quotidien — poids qui dérive
  // + calories loggées. N'affiche une suggestion que si l'écart est assez
  // grand pour valoir la peine (bruit habituel sinon).
  const observed = useMemo(() => computeObservedTdee(recentDailyLogs), [recentDailyLogs]);
  const tdeeGap = observed && calc ? observed.tdee - calc.tdee : 0;
  const showSuggestion = observed && calc && Math.abs(tdeeGap) >= 150;

  function applySuggestion() {
    if (!observed || !calc) return;
    const currentAdj = parseFloat(form.adjustment) || 0;
    set("adjustment", String(Math.round(currentAdj + tdeeGap)));
  }

  async function handleSave() {
    if (!calc) {
      setError("Remplis tous les champs obligatoires (poids, taille, âge).");
      return;
    }
    if (form.phase === "deficit" && deficitBlocked) {
      setError("Aucun déficit chiffré n'est proposé tant que la relation à l'alimentation n'est pas clarifiée avec un professionnel de santé.");
      return;
    }
    const caloriesTarget = parseInt(effectiveTargets.calories, 10);
    const proteinsTarget = parseInt(effectiveTargets.proteins, 10);
    const carbsTarget = parseInt(effectiveTargets.carbs, 10);
    const fatsTarget = parseInt(effectiveTargets.fats, 10);
    if (!caloriesTarget || !proteinsTarget || !carbsTarget || !fatsTarget) {
      setError("Calories et macros doivent être renseignées et supérieures à 0.");
      return;
    }
    setError(null);
    setSaving(true);
    const result = await saveNutritionProfile(clientId, {
      calories_target: caloriesTarget,
      proteins_target: proteinsTarget,
      carbs_target: carbsTarget,
      fats_target: fatsTarget,
      calories_offset_rest: form.offsetRest ? parseInt(form.offsetRest) : null,
      calories_offset_high: form.offsetHigh ? parseInt(form.offsetHigh) : null,
      tdee: calc.tdee,
      bmr: calc.bmr,
      phase: form.phase,
      gender: form.gender,
      weight: parseFloat(form.weight) || null,
      height: parseFloat(form.height) || 0,
      age: parseFloat(form.age) || 0,
      training_type: form.trainingType,
      sessions_per_week: parseFloat(form.sessionsPerWeek) || 0,
      session_duration: parseFloat(form.sessionDuration) || 0,
      steps_per_day: parseFloat(form.stepsPerDay) || 0,
      activity_level: parseFloat(form.activityLevel) || 0,
    });
    setSaving(false);
    if (result.error) {
      setError(result.error);
    } else {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
  }

  return (
    <div className="space-y-5">
      {/* Dépistage de la relation à l'alimentation, avant tout chiffre de déficit. */}
      {mustAskRelation && (
        <div className="bg-(--ep-s1) border border-(--ep-ink)/10 rounded-2xl p-5">
          <p className="text-[15px] font-semibold leading-snug text-(--ep-strong) mb-1.5">{tr(EATING_RELATION_QUESTION)}</p>
          <p className="text-[11px] text-(--ep-muted) mb-3 leading-relaxed">
            {tr("Une seule question, pour te proposer un objectif qui respecte ta santé. Ta réponse reste privée.")}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {EATING_RELATION_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                disabled={relationSaving}
                onClick={() => answerRelation(o.value)}
                className="py-2.5 px-3 text-xs font-semibold rounded-lg border border-(--ep-line)/30 text-(--ep-ink)/70 hover:border-(--ep-accent)/50 hover:text-(--ep-accent) transition-colors disabled:opacity-50"
              >
                {tr(o.label)}
              </button>
            ))}
          </div>
        </div>
      )}
      {safetyLevel === "stop" && (
        <div role="note" className="bg-(--ep-warn)/8 border border-(--ep-warn)/30 rounded-xl p-5">
          <p className="text-sm font-semibold text-(--ep-strong) mb-1">
            {viewerIsCoach ? tr("Aucun déficit chiffré pour ce client") : tr(EATING_STOP_TITLE)}
          </p>
          <p className="text-[12px] text-(--ep-ink)/65 leading-relaxed">
            {viewerIsCoach
              ? tr("Il a répondu « actuellement » ou « je ne sais pas » à la question sur la relation à l'alimentation. Oriente-le vers un professionnel de santé, ne lui propose pas de déficit, parle du factuel et de la santé, jamais de l'apparence.")
              : tr(EATING_STOP_MESSAGE)}
          </p>
        </div>
      )}
      {safetyLevel === "watch" && (
        <p className="text-[11px] text-(--ep-muted) leading-relaxed bg-(--ep-s1) border border-(--ep-line)/30 rounded-xl px-4 py-3">
          {viewerIsCoach
            ? tr("Il a déjà eu un trouble alimentaire : avance sans pression sur les chiffres, privilégie la maintenance et les habitudes.")
            : tr(EATING_WATCH_MESSAGE)}
        </p>
      )}

      {/* Current targets banner */}
      {existingProfile && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
          <p className={labelCls}>{tr("Objectifs actuels")}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: tr("Calories"), value: existingProfile.calories_target, unit: "kcal" },
              { label: tr("Protéines"), value: existingProfile.proteins_target, unit: "g" },
              { label: tr("Glucides"), value: existingProfile.carbs_target, unit: "g" },
              { label: tr("Lipides"), value: existingProfile.fats_target, unit: "g" },
            ].map(({ label, value, unit }) => (
              <div key={label}>
                <p className="text-[11px] text-(--ep-muted) uppercase tracking-widest font-semibold">
                  {label}
                </p>
                <p className="text-2xl font-semibold text-(--ep-strong)">
                  {value ?? "-"}
                  <span className="text-xs font-normal text-(--ep-muted) ml-1">{unit}</span>
                </p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-(--ep-muted) mt-3">
            {tr("Phase :")}{" "}
            <span className="text-(--ep-accent) font-semibold capitalize">
              {existingProfile.phase ?? "-"}
            </span>{" "}
            {tr("· TDEE :")}{" "}
            <span className="text-(--ep-strong) font-semibold">
              {existingProfile.tdee ?? "-"}{" "}{tr("kcal")}
            </span>
          </p>
        </div>
      )}

      {/* TDEE observé vs formule — le TDEE ci-dessus est une estimation
          théorique (Mifflin-St Jeor) qui ne bouge jamais toute seule ;
          celui-ci vient du poids et des calories réellement loggés dans le
          bilan quotidien sur les ~3 dernières semaines. */}
      {showSuggestion && observed && (
        <div className="bg-amber-500/8 border border-amber-500/25 rounded-xl p-4">
          <div className="flex items-start gap-2.5">
            <TrendingUp size={16} className="text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-xs font-semibold text-amber-400 mb-1">
                {tr("Écart entre TDEE formule et TDEE réel observé")}
              </p>
              <p className="text-[11px] text-(--ep-muted) leading-relaxed">
                {tr("Sur les")}{" "}{observed.days}{" "}{tr("derniers jours,")}{" "}{observed.weightChangeKg >= 0 ? "+" : ""}
                {observed.weightChangeKg}{tr("kg pour ~")}{observed.avgCalories}{" "}{tr("kcal/jour loggés → TDEE réel estimé à ~")}{observed.tdee}{" "}{tr("kcal, contre")}{" "}{calc?.tdee}{" "}{tr("kcal côté formule (")}{tdeeGap > 0 ? "+" : ""}{tdeeGap}{" "}{tr("kcal).")}
              </p>
              <p className="text-[11px] text-(--ep-muted) leading-relaxed mt-1">
                {tr("Le poids varie avec l'eau et le glycogène : seule la moyenne sur plusieurs semaines compte, jamais une pesée isolée.")}
              </p>
              <button
                onClick={applySuggestion}
                className="mt-2.5 text-[11px] font-semibold uppercase tracking-widest text-amber-400 hover:text-amber-300 transition-colors underline"
              >
                {tr("Ajuster l'objectif en conséquence")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Section: Données de base */}
      <CollapsibleSection
        title={tr("Données de base")}
        summary={`${form.gender} · ${form.weight || "?"}kg · ${form.height || "?"}cm · ${form.age || "?"} ans`}
        open={openBase}
        onToggle={() => setOpenBase((v) => !v)}
      >
        {/* Gender */}
        <div className="mb-4">
          <label className={labelCls}>{tr("Sexe")}</label>
          <div className="flex gap-2">
            {(["Homme", "Femme"] as const).map((g) => (
              <button
                key={g}
                onClick={() => set("gender", g)}
                className={`flex-1 py-2 text-xs font-semibold uppercase tracking-widest rounded-lg border transition-colors ${
                  form.gender === g
                    ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                    : "border-(--ep-line)/30 text-(--ep-muted) hover:text-(--ep-ink)/70"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>{tr("Poids (kg)")}</label>
            <input
              type="number"
              value={form.weight}
              onChange={(e) => set("weight", e.target.value)}
              placeholder="62" aria-label="Poids (kg)"
              className={inputCls}
            />
            {clientWeight != null && String(clientWeight) !== form.weight && (
              <button
                type="button"
                onClick={() => set("weight", String(clientWeight))}
                className="text-[11px] font-semibold text-(--ep-muted) hover:text-(--ep-ink)/60 mt-1"
              >
                {tr("Dernier pesé :")}{" "}{clientWeight}{tr("kg, utiliser")}
              </button>
            )}
          </div>
          <div>
            <label className={labelCls}>{tr("Taille (cm)")}</label>
            <input
              type="number"
              value={form.height}
              onChange={(e) => set("height", e.target.value)}
              placeholder="165" aria-label="Taille (cm)"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{tr("Âge")}</label>
            <input
              type="number"
              value={form.age}
              onChange={(e) => set("age", e.target.value)}
              placeholder="22" aria-label="Âge"
              className={inputCls}
            />
          </div>
        </div>
      </CollapsibleSection>

      {/* Section: Activité sportive */}
      <CollapsibleSection
        title={tr("Activité sportive")}
        summary={`${form.trainingType} · ${form.sessionsPerWeek || "?"}x/sem · ${form.sessionDuration || "?"}min`}
        open={openSport}
        onToggle={() => setOpenSport((v) => !v)}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>{tr("Type d'entraînement")}</label>
            <Select aria-label={tr("Type d'entraînement")}
              value={form.trainingType}
              onChange={(e) => set("trainingType", e.target.value)}
              className={inputCls}
            >
              {TRAINING_TYPES.map((t) => (
                <option key={t.label} value={t.label}>
                  {t.label} ({t.kcal_per_hour}{" "}{tr("kcal/h)")}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className={labelCls}>{tr("Séances / semaine")}</label>
            <input
              type="number"
              min="0"
              max="14"
              value={form.sessionsPerWeek}
              onChange={(e) => set("sessionsPerWeek", e.target.value)}
              placeholder="4" aria-label="Séances / semaine"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{tr("Durée séance (min)")}</label>
            <input
              type="number"
              min="0"
              value={form.sessionDuration}
              onChange={(e) => set("sessionDuration", e.target.value)}
              placeholder="60" aria-label="Durée séance (min)"
              className={inputCls}
            />
          </div>
        </div>
      </CollapsibleSection>

      {/* Section: Activité quotidienne */}
      <CollapsibleSection
        title={tr("Activité quotidienne")}
        summary={`${form.stepsPerDay || "?"} pas/j · ${ACTIVITY_LEVELS.find((a) => String(a.value) === form.activityLevel)?.label ?? ""}`}
        open={openDaily}
        onToggle={() => setOpenDaily((v) => !v)}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>{tr("Pas par jour")}</label>
            <input
              type="number"
              min="0"
              value={form.stepsPerDay}
              onChange={(e) => set("stepsPerDay", e.target.value)}
              placeholder="8000" aria-label="Pas par jour"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{tr("Activité professionnelle")}</label>
            <Select aria-label={tr("Activité professionnelle")}
              value={form.activityLevel}
              onChange={(e) => set("activityLevel", e.target.value)}
              className={inputCls}
            >
              {ACTIVITY_LEVELS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label} (+{a.value}{" "}{tr("kcal)")}
                </option>
              ))}
            </Select>
            <p className="text-[11px] text-(--ep-muted) mt-1.5">
              {tr("Indépendant de tes pas quotidiens, déjà comptés ci-contre.")}
            </p>
          </div>
        </div>
      </CollapsibleSection>

      {/* Section: Objectif */}
      <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
        <p className={labelCls + " mb-4"}>{tr("Objectif")}</p>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {(["deficit", "maintenance", "surplus"] as const).map((p) => (
            <button
              key={p}
              onClick={() => set("phase", p)}
              disabled={p === "deficit" && deficitBlocked}
              className={`py-2.5 text-xs font-semibold uppercase tracking-widest rounded-lg border transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                form.phase === p
                  ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                  : "border-(--ep-line)/30 text-(--ep-muted) hover:text-(--ep-ink)/70"
              }`}
            >
              {p === "deficit" ? tr("Déficit") : p === "maintenance" ? tr("Maintenance") : tr("Surplus")}
            </button>
          ))}
        </div>
        <div>
          <label className={labelCls}>{tr("Ajustement calorique")}</label>
          <Select aria-label={tr("Ajustement calorique")}
            value={form.adjustment}
            onChange={(e) => set("adjustment", e.target.value)}
            disabled={form.phase === "maintenance"}
            className={inputCls + " disabled:opacity-50"}
          >
            {(PHASE_ADJUSTMENTS[form.phase] ?? []).map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Section: Carb cycling — objectif de base ci-dessus = jour
          d'entraînement par défaut. Écarts optionnels pour repos/high day,
          absorbés en glucides (protéines/lipides stables). */}
      <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
        <p className={labelCls + " mb-1"}>{tr("Jours de repos / high day (optionnel)")}</p>
        <p className="text-[11px] text-(--ep-muted) mb-4">
          {tr("L'objectif ci-dessus est celui des jours d'entraînement. Défini un écart pour les jours de repos ou les journées « high ». L'écart est absorbé en glucides, protéines et lipides restent stables.")}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>{tr("Jour de repos (kcal)")}</label>
            <input
              type="number"
              value={form.offsetRest}
              onChange={(e) => set("offsetRest", e.target.value)}
              placeholder={tr("Ex. -200")} aria-label={tr("Ajustement calorique jour de repos")}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{tr("Jour high (kcal)")}</label>
            <input
              type="number"
              value={form.offsetHigh}
              onChange={(e) => set("offsetHigh", e.target.value)}
              placeholder={tr("Ex. +400")} aria-label={tr("Ajustement calorique jour haut")}
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Results */}
      {calc ? (
        <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <FlameKindling size={14} className="text-(--ep-accent)" />
            <p className={labelCls + " mb-0"}>{tr("Résultats calculés")}</p>
          </div>

          {/* TDEE breakdown */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 pb-5 border-b border-(--ep-line)/20">
            {[
              { label: tr("BMR"), value: calc.bmr },
              { label: tr("EAT"), value: calc.eat },
              { label: tr("NEAT"), value: calc.neat },
              { label: tr("TEF"), value: calc.tef },
            ].map(({ label, value }) => (
              <div
                key={label}
                className="bg-(--ep-s2) border border-(--ep-line)/20 rounded-lg px-3 py-2.5"
              >
                <p className="text-[11px] text-(--ep-muted) uppercase tracking-widest font-semibold">
                  {label}
                </p>
                <p className="text-xl font-semibold text-(--ep-strong)">
                  {value}
                  <span className="text-[11px] text-(--ep-muted) ml-1">{tr("kcal")}</span>
                </p>
              </div>
            ))}
          </div>

          {/* TDEE — repère de maintenance, jamais modifié directement */}
          <div className="bg-(--ep-line)/15 border border-(--ep-line)/30 rounded-lg px-3 py-2.5 mb-4">
            <p className="text-[11px] text-(--ep-muted) uppercase tracking-widest font-semibold">
              {tr("TDEE total (repère de maintenance)")}
            </p>
            <p className="text-3xl font-semibold text-(--ep-accent)">
              {calc.tdee}
              <span className="text-sm text-(--ep-muted) ml-1 font-normal">{tr("kcal/j")}</span>
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-(--ep-s1) border border-dashed border-(--ep-line)/25 rounded-xl p-8 text-center">
          <p className="text-xs text-(--ep-muted) font-semibold uppercase tracking-widest">
            {tr("Remplis poids, taille et âge pour voir le calcul")}
          </p>
        </div>
      )}

      {/* Objectifs à enregistrer — décorrélés du TDEE, éditables librement.
          Pré-remplis depuis le calcul tant que le coach n'a rien tapé, mais
          modifiables à tout moment sans que le calcul ne les écrase. */}
      <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
        <div className="flex items-center justify-between mb-1">
          <p className={labelCls + " mb-0"}>{tr("Objectifs à enregistrer")}</p>
          {calc && targetsTouched && (
            <button
              type="button"
              onClick={resetTargetsToCalc}
              className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/60 transition-colors"
            >
              {tr("Recalculer depuis le TDEE")}
            </button>
          )}
        </div>
        <p className="text-[11px] text-(--ep-muted) mb-4">
          {tr("Modifiable librement, indépendamment du calcul TDEE ci-dessus (qui reste un repère de maintenance). Pré-rempli par le calcul tant que rien n'est tapé ici.")}
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(
            [
              { key: "calories" as const, label: tr("Objectif calorique"), unit: "kcal", color: "text-(--ep-strong)" },
              { key: "proteins" as const, label: tr("Protéines"), unit: "g", color: "text-blue-300" },
              { key: "carbs" as const, label: tr("Glucides"), unit: "g", color: "text-amber-300" },
              { key: "fats" as const, label: tr("Lipides"), unit: "g", color: "text-rose-300" },
            ]
          ).map(({ key, label, unit, color }) => (
            <div key={key} className="bg-(--ep-s2) border border-(--ep-line)/20 rounded-lg px-3 py-2.5">
              <label className="text-[11px] text-(--ep-muted) uppercase tracking-widest font-semibold block mb-1">
                {label}
              </label>
              <div className="flex items-baseline gap-1">
                <input
                  type="number"
                  value={effectiveTargets[key]}
                  onChange={(e) => setTarget(key, e.target.value)}
                  aria-label={label}
                  className={`w-full bg-transparent text-2xl font-semibold ${color} focus:outline-none`}
                />
                <span className="text-[11px] text-(--ep-muted) font-normal">{unit}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 bg-red-950/40 border border-red-500/30 rounded-lg px-4 py-3">
          <AlertCircle size={14} className="text-red-400 flex-shrink-0" />
          <p className="text-sm text-red-400">{tr(error)}</p>
        </div>
      )}

      <div className="flex justify-end pt-2">
        <button
          onClick={handleSave}
          disabled={!calc || saving || saved}
          className={`inline-flex items-center gap-2 text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-6 py-2.5 rounded-lg transition-colors ${
            saved
              ? "bg-green-800/60 border border-green-600/30"
              : "bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50"
          }`}
        >
          {saved ? (
            <>
              <Check size={13} />
              {tr("Sauvegardé")}
            </>
          ) : saving ? (
            tr("Sauvegarde…")
          ) : (
            tr("Sauvegarder les objectifs")
          )}
        </button>
      </div>
    </div>
  );
}
