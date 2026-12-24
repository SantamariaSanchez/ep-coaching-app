"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Lock,
  Shuffle,
  Sliders,
  ChevronDown,
  ChevronUp,
  PlayCircle,
  AlertTriangle,
  LayoutTemplate,
  BookmarkPlus,
  Check,
  ExternalLink,
  Search,
  ClipboardCheck,
  ShoppingCart,
  RefreshCw,
} from "lucide-react";
import type { Food, DietPlanWithMeals, DietMode, DietStructure, DayOfWeek } from "@/utils/nutrition";
import { calculateNutrients } from "@/utils/nutrition-utils";
import type { DietPlanMealInput } from "@/app/dashboard/coach/clients/[id]/nutrition/diet-plan-actions";
import type { DietPlanTemplateWithMeals } from "@/utils/diet-templates";
import type { ClientIntake } from "@/utils/client-intake";
import { buildFoodWatchContext, hasFoodWatchContext, summarizeFoodWatchContext, checkFoodWatch } from "@/lib/food-watch-keywords";
import { CATEGORY_ORDER } from "@/lib/shopping-list";
import { updateFoodPrepNotes } from "@/app/dashboard/client/nutrition/actions";
import { findFoodSwapCandidate } from "@/lib/food-swap";
import type { RoadmapWithData } from "@/utils/roadmap";
import PhaseHeader from "./PhaseHeader";
import RoadmapContextPanel from "./RoadmapContextPanel";
import MicroBarList from "./MicroBarList";
import { useConfirm } from "./ConfirmDialogProvider";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";

export interface MacroTargets {
  calories: number;
  proteins: number;
  carbs: number;
  fats: number;
}

// Barre de couverture d'un macro : ce que le plan en construction apporte
// par rapport à l'objectif fixé dans "Objectifs TDEE". C'est le repère qui
// manquait pour concevoir une diète en partant de la répartition macro au
// lieu d'empiler des aliments à l'aveugle et de compter à la fin.
export function MacroCoverage({
  label,
  current,
  target,
  unit,
  color,
}: {
  label: string;
  current: number;
  target: number;
  unit: string;
  color: string;
}) {
  const tr = useT();
  const pct = target > 0 ? Math.min(150, (current / target) * 100) : 0;
  const delta = Math.round(target - current);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{label}</p>
        <p className="text-[11px] text-(--ep-muted)">
          <span className="font-semibold" style={{ color }}>{Math.round(current)}</span>
          {target > 0 ? ` / ${Math.round(target)}` : ""}{unit}
        </p>
      </div>
      <div className="h-1.5 rounded-full bg-(--ep-line)/20 overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      {target > 0 && (
        <p className="text-[11px] mt-1 text-(--ep-muted)">
          {delta > 0 ? `Reste ${delta}${unit}` : delta < 0 ? `Dépasse de ${-delta}${unit}` : tr("Pile sur la cible")}
        </p>
      )}
    </div>
  );
}

// ── Auto-ajustement des grammages sur une cible macro ───────────────────
// Plutôt que de faire varier chaque aliment à la main jusqu'à tomber juste
// (essai-erreur), on répartit les aliments du jour en 3 groupes selon leur
// macro dominante (protéine/glucide/lipide, celle qui pèse le plus lourd en
// kcal dans l'aliment), puis on résout un système 3x3 : un facteur d'échelle
// par groupe, tel que la somme des 3 groupes tombe exactement sur la cible
// protéines/glucides/lipides (les calories en découlent, 4/4/9 kcal par g).
// Le detail item par item DANS un groupe garde ses proportions relatives
// (un groupe scale d'un seul facteur, pas item par item), ce qui préserve
// l'équilibre du repas tel que le coach l'a construit plutôt que de
// réinventer la diète.
type MacroGroup = "proteins" | "carbs" | "fats";

function dominantMacroGroup(food: Food): MacroGroup {
  const pKcal = (food.proteins_per_100 ?? 0) * 4;
  const cKcal = (food.carbs_per_100 ?? 0) * 4;
  const fKcal = (food.fats_per_100 ?? 0) * 9;
  if (pKcal >= cKcal && pKcal >= fKcal) return "proteins";
  if (cKcal >= fKcal) return "carbs";
  return "fats";
}

// Résolution d'un système linéaire 3x3 par la règle de Cramer — overkill
// pour un solveur générique, largement suffisant ici (3 inconnues fixes).
function solve3x3(A: number[][], b: number[]): number[] | null {
  const det = (m: number[][]) =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const d = det(A);
  if (Math.abs(d) < 1e-9) return null;
  const withCol = (col: number) => A.map((row, i) => row.map((v, j) => (j === col ? b[i] : v)));
  return [det(withCol(0)) / d, det(withCol(1)) / d, det(withCol(2)) / d];
}

const AUTO_ADJUST_MIN_SCALE = 0.2; // jamais moins d'1/5 de la quantité d'origine
const AUTO_ADJUST_MAX_SCALE = 4; // jamais plus de x4 — au delà, il manque un aliment dans le repas, pas un facteur d'échelle

/**
 * Renvoie les nouvelles quantités (localId -> grammes, arrondi à 5g près)
 * pour que les repas du jour visé collent à `targets`. `null` si le système
 * n'est pas résoluble (ex. un seul groupe macro présent) — dans ce cas
 * mieux vaut ne rien changer que produire un résultat aberrant.
 */
export function autoAdjustQuantities(
  dayMeals: PlanMealRow[],
  foods: Food[],
  targets: MacroTargets
): Record<string, number> | null {
  const groups: Record<MacroGroup, { rows: PlanMealRow[]; p: number; c: number; f: number }> = {
    proteins: { rows: [], p: 0, c: 0, f: 0 },
    carbs: { rows: [], p: 0, c: 0, f: 0 },
    fats: { rows: [], p: 0, c: 0, f: 0 },
  };

  for (const m of dayMeals) {
    const food = foods.find((f) => f.id === m.foodId);
    if (!food) continue;
    const group = groups[dominantMacroGroup(food)];
    const n = calculateNutrients(food, m.quantityG);
    group.rows.push(m);
    group.p += n.proteins;
    group.c += n.carbs;
    group.f += n.fats;
  }

  const order: MacroGroup[] = ["proteins", "carbs", "fats"];
  // Ligne = équation macro (protéines puis glucides puis lipides), colonne
  // = groupe (protéines puis glucides puis lipides).
  const A: number[][] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  (["p", "c", "f"] as const).forEach((macroKey, i) => {
    order.forEach((group, j) => {
      A[i][j] = groups[group][macroKey];
    });
  });
  const b = [targets.proteins, targets.carbs, targets.fats];

  const solved = solve3x3(A, b);
  if (!solved) return null;

  const result: Record<string, number> = {};
  order.forEach((group, i) => {
    const rawScale = solved[i];
    if (groups[group].rows.length === 0) return; // rien à mettre à l'échelle dans ce groupe
    const scale = Number.isFinite(rawScale)
      ? Math.max(AUTO_ADJUST_MIN_SCALE, Math.min(AUTO_ADJUST_MAX_SCALE, rawScale))
      : 1;
    for (const row of groups[group].rows) {
      result[row.localId] = Math.max(5, Math.round((row.quantityG * scale) / 5) * 5);
    }
  });

  return result;
}

// ── Contexte nutritionnel ────────────────────────────────────────────────
// Avant de raisonner en macros : pourquoi CE total calorique pour CE client
// précis ? Un chiffre sorti d'une formule (Mifflin-St Jeor + activité) ne
// dit rien de son appétit réel, de son stress, de ses habitudes déjà en
// place — les mêmes 1800 kcal sont réalistes pour l'un et intenables pour
// l'autre. Ce panneau met ces signaux sous les yeux avant la conception,
// pas une checklist à part : des observations concrètes tirées de la fiche
// client, jamais une recommandation calculée à sa place.
function NutritionalContextPanel({ intake }: { intake: ClientIntake | null }) {
  const tr = useT();
  if (!intake) {
    return (
      <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-4">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
          {tr("Contexte nutritionnel")}
        </p>
        <p className="text-[11px] text-(--ep-muted)">
          {tr("Fiche client absente, impossible de raisonner appétit/stress/habitudes sans elle.")}
        </p>
      </div>
    );
  }

  const signals: { label: string; value: string; flag?: boolean }[] = [];
  if (intake.stress_level != null) {
    signals.push({
      label: tr("Niveau de stress"),
      value: `${intake.stress_level}/10${intake.stress_level >= 7 ? " (élevé)" : ""}`,
      flag: intake.stress_level >= 7,
    });
  }
  if (intake.sleep_quality != null) {
    signals.push({
      label: tr("Qualité du sommeil"),
      value: `${intake.sleep_quality}/10${intake.sleep_quality <= 4 ? " (faible)" : ""}`,
      flag: intake.sleep_quality <= 4,
    });
  }
  if (intake.sleep_hours != null) {
    signals.push({ label: tr("Sommeil"), value: `${intake.sleep_hours}h/nuit en moyenne`, flag: intake.sleep_hours < 6.5 });
  }
  if (intake.meals_current != null || intake.meals_ideal != null) {
    signals.push({
      label: tr("Nombre de repas"),
      value: `${intake.meals_current ?? "?"} actuellement${intake.meals_ideal != null ? `, ${intake.meals_ideal} visés` : ""}`,
    });
  }
  if (intake.cheat_meals_per_week != null) {
    signals.push({
      label: tr("Écarts/semaine"),
      value: `${intake.cheat_meals_per_week}${intake.cheat_meal_impact ? ` (${intake.cheat_meal_impact})` : ""}`,
    });
  }
  if (intake.known_calories != null) {
    signals.push({
      label: tr("Apport actuel connu"),
      value: `~${intake.known_calories} kcal${intake.known_protein ? ` · P ${intake.known_protein}g` : ""}${intake.known_carbs ? ` · G ${intake.known_carbs}g` : ""}${intake.known_fat ? ` · L ${intake.known_fat}g` : ""}`,
    });
  }
  if (intake.typical_day) signals.push({ label: tr("Journée type"), value: intake.typical_day });
  if (intake.supplement_budget != null) {
    signals.push({ label: tr("Budget compléments"), value: `${intake.supplement_budget}€/mois` });
  }

  const highStressPoorSleep = (intake.stress_level ?? 0) >= 7 && (intake.sleep_quality ?? 10) <= 4;

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-4">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
        {tr("Contexte nutritionnel")}
      </p>
      <p className="text-[11px] text-(--ep-muted) mb-3 leading-relaxed">
        {tr("Ce que la cible calorique/macro (onglet Objectifs TDEE) ne dit pas à elle seule, à prendre en compte avant de fixer un total définitif, pas après.")}
      </p>
      {signals.length === 0 ? (
        <p className="text-[11px] text-(--ep-muted) italic">{tr("Rien de renseigné sur ces points dans la fiche client.")}</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 mb-3">
          {signals.map((s) => (
            <div key={s.label} className="flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{s.label}</span>
              <span className={`text-xs leading-relaxed ${s.flag ? "text-amber-300" : "text-(--ep-ink)/75"}`}>{s.value}</span>
            </div>
          ))}
        </div>
      )}
      {highStressPoorSleep && (
        <p className="text-[11px] text-amber-300 leading-relaxed border-t border-amber-500/20 pt-2.5">
          {tr("Stress élevé + sommeil faible : risque réel d'appétit dérégulé. Une marge plus généreuse qu'un déficit agressif est souvent plus tenable ici, une décision à toi, pas une règle automatique.")}
        </p>
      )}
    </div>
  );
}

export const MEAL_SLOTS = [
  { key: "breakfast", label: "Petit-déjeuner" },
  { key: "morning", label: "Collation matin" },
  { key: "lunch", label: "Déjeuner" },
  { key: "afternoon", label: "Collation après-midi" },
  { key: "preworkout", label: "Pré-entraînement" },
  { key: "intraworkout", label: "Intra-entraînement" },
  { key: "postworkout", label: "Post-entraînement" },
  { key: "dinner", label: "Dîner" },
];

export const DAY_TABS: { key: DayOfWeek; label: string }[] = [
  { key: "lun", label: "Lun" },
  { key: "mar", label: "Mar" },
  { key: "mer", label: "Mer" },
  { key: "jeu", label: "Jeu" },
  { key: "ven", label: "Ven" },
  { key: "sam", label: "Sam" },
  { key: "dim", label: "Dim" },
  { key: "high", label: "High" },
];

const MODES: { key: DietMode; label: string; icon: React.ElementType; desc: string }[] = [
  { key: "flexible", label: "Flexible", icon: Shuffle, desc: "Tu logues librement tes repas" },
  { key: "fixed", label: "Fixe", icon: Lock, desc: "Plan strict, coche chaque aliment au fil de la journée" },
  { key: "fixed_flexible", label: "Fixe Flexible", icon: Sliders, desc: "Plan avec swaps autorisés dans la même catégorie" },
];

export const MODE_LABELS: Record<DietMode, string> = {
  flexible: "Flexible",
  fixed: "Fixe",
  fixed_flexible: "Fixe flexible",
};

const inputCls =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/60 transition-colors";

// ── Plan builder ──────────────────────────────────────────────────────────────

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

export interface PlanMealRow {
  localId: string;
  slotKey: string;
  foodId: string;
  foodName: string;
  quantityG: number;
  day: DayOfWeek | null;
  // Pourquoi ce choix pour ce repas précis — décision du coach, jamais
  // déduite (migration 20260807 diet_meal_reasoning_and_food_prep_notes).
  notes: string;
  // undefined/1 = repas principal (compte dans les totaux). >=2 = variante
  // alternative pour ce créneau (ex : flocons d'avoine OU pain le matin) —
  // affichée à côté mais jamais additionnée avec l'option principale.
  variantGroup?: number;
}

// Filtre l'option "principale" de chaque créneau/jour — c'est sur CE
// sous-ensemble que les totaux macro et la liste de courses se calculent,
// jamais sur l'ensemble des variantes (sinon un repas à 2 choix compterait
// comme si les deux étaient mangés le même jour).
function primaryOnly(rows: PlanMealRow[]): PlanMealRow[] {
  return rows.filter((m) => !m.variantGroup || m.variantGroup === 1);
}

export function PlanBuilder({
  foods,
  onCreate,
  intake,
  templates = [],
  targets = null,
  saveAsTemplate,
  templatesHref,
  subjectLabel = "ce client",
  roadmap = null,
  roadmapHref,
}: {
  foods: Food[];
  // MASTERCLASS.md Axe B : ce contrat était Promise<void> — impossible pour
  // handleSave ci-dessous de savoir si la création a réussi. En pratique le
  // formulaire (parfois des dizaines de repas saisis à la main) était
  // effacé et "Enregistré" affiché même quand la sauvegarde échouait
  // côté serveur, un vrai risque de perte de travail pour le coach.
  onCreate: (
    name: string,
    mode: DietMode,
    meals: DietPlanMealInput[],
    structure: DietStructure,
    objective?: string,
    dayNotes?: Record<string, string>,
    socialNotes?: string
  ) => Promise<{ error?: string }>;
  intake?: ClientIntake | null;
  /**
   * Modèles de diète du coach, proposés en point de départ : on charge la
   * structure de repas d'un modèle et on la personnalise immédiatement pour
   * ce client. Le modèle d'origine n'est jamais modifié.
   */
  templates?: DietPlanTemplateWithMeals[];
  /** Objectifs macro du client (onglet Objectifs TDEE) — repère de conception. */
  targets?: MacroTargets | null;
  /** Fournie, permet de capitaliser le plan sur mesure en modèle réutilisable. */
  saveAsTemplate?: (
    name: string,
    mode: DietMode,
    meals: DietPlanMealInput[],
    structure: DietStructure,
    objective?: string
  ) => Promise<{ error?: string; id?: string }>;
  templatesHref?: string;
  subjectLabel?: string;
  /** Road map déjà posée pour ce client — affichée en phase 1 pour concevoir la diète dans son contexte réel. */
  roadmap?: RoadmapWithData | null;
  roadmapHref?: string;
}) {
  const tr = useT();
  const confirm = useConfirm();
  const [planName, setPlanName] = useState("");
  const [objective, setObjective] = useState("");
  const [mode, setMode] = useState<DietMode>("fixed");
  const [structure, setStructure] = useState<DietStructure>("daily");
  const [activeDay, setActiveDay] = useState<DayOfWeek>("lun");
  const [meals, setMeals] = useState<PlanMealRow[]>([]);
  const [addingToSlot, setAddingToSlot] = useState<string | null>(null);
  // undefined = ajoute au repas principal du créneau ; un nombre = ajoute
  // comme variante alternative (ex : 2 pour "2e choix : pain").
  const [addingVariantGroup, setAddingVariantGroup] = useState<number | undefined>(undefined);

  // MASTERCLASS.md Axe C (suite) : le fond se fermait déjà au clic, rien
  // au clavier avant ça.
  useEffect(() => {
    if (!addingToSlot) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAddingToSlot(null);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [addingToSlot]);

  const [search, setSearch] = useState("");
  const [qty, setQty] = useState("100");
  const [mealNotes, setMealNotes] = useState("");
  const [dayNotes, setDayNotes] = useState<Partial<Record<DayOfWeek, string>>>({});
  const [socialNotes, setSocialNotes] = useState("");
  const [selectedFood, setSelectedFood] = useState<Food | null>(null);
  const [editingPrepNotes, setEditingPrepNotes] = useState(false);
  const [prepNotesDraft, setPrepNotesDraft] = useState("");
  const [savingPrepNotes, setSavingPrepNotes] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Accordéon des 4 phases (2026-08-19, même retour direct que
  // ProgramEditor.tsx : "ya beaucoup de chose comme ça dans l'appli où
  // faut mettre des choses dans des boutons pas tout sur la même page").
  // DietPlanManager partage PhaseHeader.tsx avec ProgramEditor, donc le
  // même traitement s'applique ici : une seule phase dépliée à la fois.
  const [openPhase, setOpenPhase] = useState(1);
  function togglePhase(n: number) {
    setOpenPhase((prev) => (prev === n ? 0 : n));
  }

  const [showStartingPoint, setShowStartingPoint] = useState(false);
  const [loadedTemplateName, setLoadedTemplateName] = useState<string | null>(null);

  const [templateFormOpen, setTemplateFormOpen] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [templateBusy, setTemplateBusy] = useState(false);
  const [templateSaved, setTemplateSaved] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);

  const currentDay = structure === "weekly" ? activeDay : null;

  const watchContext = useMemo(() => buildFoodWatchContext(intake), [intake]);
  const hasWatch = hasFoodWatchContext(watchContext);

  // Masquer les aliments non compatibles avec le régime déclaré du client
  // (Axe FG, MASTERCLASS.md) — activé par défaut dès qu'un régime
  // restrictif existe, mais uniquement sur les aliments dont on est SÛR
  // (food.diet_tags renseigné) : un aliment pas encore vérifié (diet_tags
  // null) reste toujours affiché, jamais masqué par supposition.
  const [hideIncompatible, setHideIncompatible] = useState(true);

  const searchMatches = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return foods;
    return foods.filter((f) => fuzzyMatchAny([f.name, f.category], q));
  }, [foods, search]);

  const diet = watchContext.diet;

  const incompatibleCount = useMemo(() => {
    if (!diet) return 0;
    return searchMatches.filter((f) => f.diet_tags && !f.diet_tags.includes(diet)).length;
  }, [searchMatches, diet]);

  const filtered = useMemo(() => {
    const base =
      diet && hideIncompatible
        ? searchMatches.filter((f) => !f.diet_tags || f.diet_tags.includes(diet))
        : searchMatches;
    return base.slice(0, 30);
  }, [searchMatches, diet, hideIncompatible]);

  const dayMeals = useMemo(
    () => meals.filter((m) => m.day === currentDay),
    [meals, currentDay]
  );

  const planTotals = useMemo(() => {
    return primaryOnly(dayMeals).reduce(
      (acc, m) => {
        const food = foods.find((f) => f.id === m.foodId);
        if (!food) return acc;
        const n = calculateNutrients(food, m.quantityG);
        return {
          calories: acc.calories + n.calories,
          proteins: acc.proteins + n.proteins,
          carbs: acc.carbs + n.carbs,
          fats: acc.fats + n.fats,
        };
      },
      { calories: 0, proteins: 0, carbs: 0, fats: 0 }
    );
  }, [dayMeals, foods]);

  const [autoAdjustError, setAutoAdjustError] = useState<string | null>(null);
  const [autoAdjustDone, setAutoAdjustDone] = useState(false);

  function handleAutoAdjust() {
    if (!targets) return;
    setAutoAdjustError(null);
    setAutoAdjustDone(false);
    // primaryOnly (même convention que planTotals/draftShoppingItems
    // ci-dessus, ci-dessous) : sans ça, une variante alternative (2e choix
    // du créneau) entrait dans l'équation macro comme si elle était mangée
    // EN PLUS de l'option principale le même jour, faussant les facteurs
    // d'échelle calculés pour atteindre les objectifs.
    const newQuantities = autoAdjustQuantities(primaryOnly(dayMeals), foods, targets);
    if (!newQuantities) {
      setAutoAdjustError(
        "Pas assez de variété dans ce repas pour ajuster automatiquement (il faut au moins un aliment par macro dominante : protéine, glucide, lipide)."
      );
      return;
    }
    setMeals((prev) =>
      prev.map((m) => (m.localId in newQuantities ? { ...m, quantityG: newQuantities[m.localId] } : m))
    );
    setAutoAdjustDone(true);
    setTimeout(() => setAutoAdjustDone(false), 2500);
  }

  // Micronutriments projetés du plan en cours de construction — réutilise
  // exactement la même logique que le suivi réel (getMicroDeficiencyOrder),
  // juste appliquée aux repas PLANIFIÉS plutôt qu'aux logs réels. primaryOnly
  // (même convention que planTotals/draftShoppingItems/handleAutoAdjust) :
  // sans ça, une variante alternative comptait en plus de l'option
  // principale, gonflant les micronutriments projetés du jour.
  const microLogs = useMemo(
    () => primaryOnly(dayMeals).map((m) => ({ foods: foods.find((f) => f.id === m.foodId) ?? null, quantity_g: m.quantityG })),
    [dayMeals, foods]
  );

  // Liste de courses du plan en cours de construction (avant même
  // d'enregistrer) — journalier : le jour affiché répété sur 7 jours ;
  // hebdomadaire : somme réelle de tous les jours déjà remplis.
  const draftShoppingItems = useMemo(() => {
    const totals = new Map<string, { name: string; category: string; grams: number }>();
    // Liste de courses = option principale seulement : une variante alternative
    // (flocons OU pain) n'est pas achetée en plus, elle remplace l'option 1.
    const rows = primaryOnly(structure === "weekly" ? meals : dayMeals);
    const multiplier = structure === "weekly" ? 1 : 7;
    for (const m of rows) {
      const food = foods.find((f) => f.id === m.foodId);
      if (!food) continue;
      const existing = totals.get(food.id) ?? { name: food.name, category: food.category ?? "Divers", grams: 0 };
      existing.grams += m.quantityG * multiplier;
      totals.set(food.id, existing);
    }
    return [...totals.values()]
      .map((v) => ({ ...v, grams: Math.round(v.grams / 10) * 10 }))
      .sort((a, b) => {
        const ai = CATEGORY_ORDER.indexOf(a.category);
        const bi = CATEGORY_ORDER.indexOf(b.category);
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi) || a.name.localeCompare(b.name, "fr");
      });
  }, [meals, dayMeals, foods, structure]);

  // Macros apportées par un créneau du jour affiché — permet de raisonner
  // repas par repas ("mon petit-déj couvre 40 g de protéines") au lieu de ne
  // voir que le total de fin de journée.
  function slotTotals(slotKey: string) {
    return primaryOnly(dayMeals)
      .filter((m) => m.slotKey === slotKey)
      .reduce(
        (acc, m) => {
          const food = foods.find((f) => f.id === m.foodId);
          if (!food) return acc;
          const n = calculateNutrients(food, m.quantityG);
          return {
            calories: acc.calories + n.calories,
            proteins: acc.proteins + n.proteins,
            carbs: acc.carbs + n.carbs,
            fats: acc.fats + n.fats,
          };
        },
        { calories: 0, proteins: 0, carbs: 0, fats: 0 }
      );
  }

  function addMeal() {
    if (!selectedFood || !addingToSlot) return;
    const q = parseFloat(qty);
    if (isNaN(q) || q <= 0) return;

    setMeals((prev) => [
      ...prev,
      {
        localId: uid(),
        slotKey: addingToSlot,
        foodId: selectedFood.id,
        foodName: selectedFood.name,
        quantityG: q,
        day: currentDay,
        notes: mealNotes.trim(),
        variantGroup: addingVariantGroup,
      },
    ]);
    setAddingToSlot(null);
    setAddingVariantGroup(undefined);
    setSelectedFood(null);
    setSearch("");
    setQty("100");
    setMealNotes("");
  }

  // Prochain numéro de variante disponible pour ce créneau/jour (1 = option
  // principale déjà implicite, donc on démarre toujours à 2 pour une
  // nouvelle alternative, même si la précédente a été supprimée entre temps).
  function nextVariantGroup(slotKey: string): number {
    const used = dayMeals
      .filter((m) => m.slotKey === slotKey)
      .map((m) => m.variantGroup ?? 1);
    let n = 2;
    while (used.includes(n)) n++;
    return n;
  }

  // Remplace un aliment par un autre de la même catégorie (rotation, ou
  // aliment qui ne convient plus) — une seule suggestion, jamais imposée
  // silencieusement : le nom change ici mais reste visible et annulable
  // (Annuler l'enregistrement) tant que le plan n'est pas sauvegardé.
  function swapFood(localId: string) {
    const row = meals.find((m) => m.localId === localId);
    if (!row) return;
    const current = foods.find((f) => f.id === row.foodId);
    if (!current) return;
    const namesInMeal = meals.filter((m) => m.day === row.day && m.slotKey === row.slotKey).map((m) => m.foodId);
    const next = findFoodSwapCandidate(current, foods, intake, namesInMeal);
    if (!next) return;
    setMeals((prev) => prev.map((m) => (m.localId === localId ? { ...m, foodId: next.id, foodName: next.name } : m)));
  }

  function canSwapFood(foodId: string): boolean {
    const food = foods.find((f) => f.id === foodId);
    return !!food?.category;
  }

  // Charge un modèle de diète dans le constructeur : copie de travail
  // entièrement modifiable pour ce client, le modèle n'est jamais touché.
  async function loadTemplate(template: DietPlanTemplateWithMeals) {
    if (
      meals.length > 0 &&
      !(await confirm(`Charger « ${template.name} » va remplacer les repas en cours de construction. Continuer ?`))
    ) {
      return;
    }
    setPlanName((n) => n.trim() || template.name);
    setObjective((o) => o.trim() || template.objective || "");
    setMode(template.mode);
    setStructure(template.structure);
    setMeals(
      template.diet_plan_template_meals.map((m) => ({
        localId: uid(),
        slotKey: m.meal_slot,
        foodId: m.food_id,
        foodName: m.foods?.name ?? foods.find((f) => f.id === m.food_id)?.name ?? "Aliment",
        quantityG: m.quantity_g,
        day: m.day_of_week,
        notes: m.notes ?? "",
        variantGroup: m.variant_group ?? undefined,
      }))
    );
    setLoadedTemplateName(template.name);
    setShowStartingPoint(false);
  }

  function buildMealInputs(): DietPlanMealInput[] {
    return meals.map((m, i) => ({
      meal_slot: m.slotKey,
      food_id: m.foodId,
      quantity_g: m.quantityG,
      position: i,
      day_of_week: m.day,
      notes: m.notes.trim() || null,
      variant_group: m.variantGroup ?? null,
    }));
  }

  async function handleSaveAsTemplate() {
    if (!saveAsTemplate) return;
    const name = templateName.trim() || planName.trim();
    if (!name) { setTemplateError("Donne un nom au modèle."); return; }
    setTemplateError(null);
    setTemplateBusy(true);
    const result = await saveAsTemplate(name, mode, buildMealInputs(), structure, objective.trim() || undefined);
    setTemplateBusy(false);
    if (result.error) { setTemplateError(result.error); return; }
    setTemplateSaved(true);
    setTemplateFormOpen(false);
    setTimeout(() => setTemplateSaved(false), 4000);
  }

  async function handleSave() {
    if (!planName.trim()) { setError("Nom du plan requis."); return; }
    setSaving(true);
    setError(null);
    const cleanDayNotes = Object.fromEntries(
      Object.entries(dayNotes).filter(([, v]) => (v ?? "").trim() !== "")
    ) as Record<string, string>;
    const result = await onCreate(
      planName.trim(),
      mode,
      buildMealInputs(),
      structure,
      objective.trim() || undefined,
      Object.keys(cleanDayNotes).length > 0 ? cleanDayNotes : undefined,
      socialNotes.trim() || undefined
    );
    setSaving(false);
    // Échec : on garde tout le formulaire tel quel (rien de pire que de
    // perdre un plan saisi à la main parce que le serveur a renvoyé une
    // erreur) et on l'affiche clairement au lieu d'un faux "Enregistré".
    if (result.error) {
      setError(result.error);
      return;
    }
    setSuccess(true);
    setPlanName("");
    setObjective("");
    setMeals([]);
    setDayNotes({});
    setSocialNotes("");
    setLoadedTemplateName(null);
  }

  if (success) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <CheckCircle2 size={40} className="text-green-400" />
        <p className="text-sm font-semibold text-(--ep-strong)">{tr("Plan activé.")}</p>
        <button onClick={() => setSuccess(false)} className="text-xs text-(--ep-accent) hover:underline">
          {tr("Créer un autre plan")}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PhaseHeader
        id="diet-phase-contexte"
        n={1}
        title={tr("Réflexion & contexte")}
        subtitle={tr("Pourquoi ce total calorique, pas juste combien : appétit, stress, habitudes déjà en place.")}
        open={openPhase === 1}
        onToggle={() => togglePhase(1)}
      />

      {openPhase === 1 && (
        <>
          {roadmap && (
            <RoadmapContextPanel roadmap={roadmap} roadmapHref={roadmapHref} subjectLabel={subjectLabel} workTypeLabel="cette diète" />
          )}

          <NutritionalContextPanel intake={intake ?? null} />
        </>
      )}

      <PhaseHeader
        id="diet-phase-programmation"
        n={2}
        title={tr("Programmation")}
        subtitle={tr("Structure de la semaine, nombre de repas, répartition macro visée, avant le moindre aliment.")}
        open={openPhase === 2}
        onToggle={() => togglePhase(2)}
      />

      {openPhase === 2 && (
      <>
      {/* ── 0. Point de départ ────────────────────────────────────────────── */}
      {(templates.length > 0 || templatesHref) && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/30 rounded-xl p-4">
          <div className="flex items-center justify-between gap-3 mb-1">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
              {tr("Point de départ")}{" "}<span className="text-(--ep-muted) font-normal normal-case tracking-normal">{tr("(optionnel)")}</span>
            </p>
            {templates.length > 0 && (
              <button
                onClick={() => setShowStartingPoint((v) => !v)}
                className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) transition-colors flex-shrink-0"
              >
                {showStartingPoint ? tr("Masquer") : `Voir mes ${templates.length} modèle${templates.length !== 1 ? "s" : ""}`}
              </button>
            )}
          </div>
          <p className="text-[11px] text-(--ep-muted) leading-relaxed">
            {tr("Pars d'un de tes modèles de diète et ajuste le pour")}{" "}{subjectLabel}{tr(", ou construis tout sur mesure ci dessous.")}
          </p>

          {loadedTemplateName && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) bg-(--ep-accent)/10 border border-(--ep-accent)/30 rounded-lg px-3 py-1.5">
              <Check size={11} />
              {tr("Chargé depuis «")}{" "}{loadedTemplateName}{" "}{tr("», ajuste librement")}
            </p>
          )}

          {showStartingPoint && templates.length > 0 && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {templates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => loadTemplate(t)}
                  className="text-left bg-(--ep-s2) border border-(--ep-line)/25 hover:border-(--ep-accent)/45 rounded-xl px-4 py-3 transition-colors group"
                >
                  <p className="text-sm font-semibold text-(--ep-strong) leading-tight">{t.name}</p>
                  {t.objective && <p className="text-[11px] text-(--ep-muted) mt-1">{t.objective}</p>}
                  <p className="text-[11px] text-(--ep-muted) mt-1.5">
                    {MODE_LABELS[t.mode]}
                    {t.structure === "weekly" ? tr(" · hebdo") : ""} · {t.diet_plan_template_meals.length}{" "}{tr("aliment")}
                    {t.diet_plan_template_meals.length !== 1 ? "s" : ""}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) group-hover:text-(--ep-accent) transition-colors">
                    <LayoutTemplate size={11} />
                    {tr("Charger et personnaliser")}
                  </span>
                </button>
              ))}
            </div>
          )}

          {templatesHref && (
            <Link
              href={templatesHref}
              className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors"
            >
              <ExternalLink size={11} />
              {tr("Gérer la bibliothèque de modèles")}
            </Link>
          )}
        </div>
      )}

      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
        {tr("1. Objectif & structure")}
      </p>

      {/* Plan name + mode */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 block">
            {tr("Nom du plan")}
          </label>
          <input
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
            placeholder={tr("Ex. Prise de muscle semaine 1")} aria-label={tr("Nom du plan")}
            className={inputCls}
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 block">
            {tr("Mode")}
          </label>
          <div className="flex gap-2">
            {MODES.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setMode(key)}
                className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-lg border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                  mode === key
                    ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                    : "bg-(--ep-s1) border-(--ep-line)/20 text-(--ep-muted) hover:border-(--ep-line)/40"
                }`}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-(--ep-muted) mt-1.5">
            {MODES.find((m) => m.key === mode)?.desc}
          </p>
        </div>
      </div>

      <div>
        <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 block">
          {tr("Objectif du plan")}{" "}<span className="text-(--ep-muted) font-normal">{tr("(optionnel)")}</span>
        </label>
        <input
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          placeholder={tr("Ex. Perte de gras progressive, 400 kcal sous la maintenance, protéines hautes")} aria-label={tr("Objectif")}
          className={inputCls}
        />
      </div>

      <div>
        <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 block">
          {tr("Sorties, repas en famille, contraintes sociales connues")}{" "}<span className="text-(--ep-muted) font-normal">{tr("(optionnel)")}</span>
        </label>
        <textarea
          value={socialNotes}
          onChange={(e) => setSocialNotes(e.target.value)}
          rows={2}
          placeholder={tr("Ex. Repas de famille le dimanche midi, sort au restaurant le vendredi soir avec ses amis…")} aria-label={tr("Notes sur le contexte social")}
          className={`${inputCls} resize-none`}
        />
        <p className="text-[11px] text-(--ep-muted) mt-1.5">
          {tr("Pour que la diète reste tenable dans sa vraie vie, pas seulement sur le papier, à prendre en compte dans la structure de la semaine ci-dessous.")}
        </p>
      </div>

      {/* Structure: daily (simple) vs weekly (different days, optional) */}
      {mode !== "flexible" && (
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 block">
            {tr("Structure")}{" "}<span className="text-(--ep-muted) font-normal">{tr("(optionnel)")}</span>
          </label>
          <div className="flex gap-2 mb-2">
            {[
              { key: "daily" as const, label: tr("Journalier"), desc: tr("Mêmes repas chaque jour") },
              { key: "weekly" as const, label: tr("Hebdomadaire"), desc: tr("Repas différents par jour + jour high") },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setStructure(key)}
                className={`flex-1 py-2 rounded-lg border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                  structure === key
                    ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                    : "bg-(--ep-s1) border-(--ep-line)/20 text-(--ep-muted) hover:border-(--ep-line)/40"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-(--ep-muted)">
            {structure === "weekly"
              ? tr("Construis chaque jour séparément, utile pour des jours \"on\"/\"off\" ou un jour de recharge glucidique.")
              : tr("Un seul jour-type, répété tous les jours.")}
          </p>
        </div>
      )}

      {/* Day tabs — only in weekly structure */}
      {mode !== "flexible" && structure === "weekly" && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {DAY_TABS.map((d) => {
            const count = meals.filter((m) => m.day === d.key).length;
            return (
              <button
                key={d.key}
                onClick={() => setActiveDay(d.key)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                  activeDay === d.key
                    ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                    : "border-(--ep-line)/25 text-(--ep-muted)"
                }`}
              >
                {d.label}
                {count > 0 && <span className="ml-1 opacity-60">· {count}</span>}
              </button>
            );
          })}
        </div>
      )}

      {mode !== "flexible" && structure === "weekly" && (
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 block">
            {tr("Pourquoi")}{" "}{DAY_TABS.find((d) => d.key === activeDay)?.label}{" "}{tr("est structuré ainsi")}{" "}<span className="text-(--ep-muted) font-normal">{tr("(optionnel)")}</span>
          </label>
          <textarea
            value={dayNotes[activeDay] ?? ""}
            onChange={(e) => setDayNotes((prev) => ({ ...prev, [activeDay]: e.target.value }))}
            rows={2}
            placeholder={tr("Ex. Jour haut en glucides avant la séance jambes du lendemain matin. / Jour off, déficit plus marqué, journée sédentaire.")} aria-label={tr("Notes du jour")}
            className={`${inputCls} resize-none`}
          />
        </div>
      )}

      {/* Mode flexible: no meals needed */}
      {mode === "flexible" && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl p-5 text-center">
          <p className="text-xs text-(--ep-muted)">
            {tr("En mode Flexible, tu logues librement tes repas, aucun plan prédéfini nécessaire.")}
          </p>
        </div>
      )}

      {/* Répartition macro : la cible d'abord, le détail des aliments ensuite */}
      {mode !== "flexible" && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3">
            {tr("Répartition macro")}
            {structure === "weekly" ? ` · ${DAY_TABS.find((d) => d.key === activeDay)?.label}` : ""}
            {!targets && (
              <span className="ml-2 font-normal normal-case tracking-normal text-(--ep-muted)">
                {tr("aucune cible définie, remplis l'onglet Objectifs TDEE pour piloter au macro près")}
              </span>
            )}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <MacroCoverage label={tr("Calories")} current={planTotals.calories} target={targets?.calories ?? 0} unit=" kcal" color="var(--ep-accent)" />
            <MacroCoverage label={tr("Protéines")} current={planTotals.proteins} target={targets?.proteins ?? 0} unit="g" color="var(--ep-info)" />
            <MacroCoverage label={tr("Glucides")} current={planTotals.carbs} target={targets?.carbs ?? 0} unit="g" color="var(--ep-warn)" />
            <MacroCoverage label={tr("Lipides")} current={planTotals.fats} target={targets?.fats ?? 0} unit="g" color="#fb7185" />
          </div>

          {targets && dayMeals.length > 0 && (
            <div className="mt-3 pt-3 border-t border-(--ep-line)/15">
              <button
                type="button"
                onClick={handleAutoAdjust}
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/80 transition-colors"
              >
                <RefreshCw size={11} />{" "}{tr("Ajuster automatiquement les grammages sur la cible")}
              </button>
              <p className="text-[11px] text-(--ep-muted) mt-1">
                {tr("Garde les aliments choisis, réajuste seulement les quantités par macro dominante (protéine/glucide/lipide) pour coller à l'objectif.")}
              </p>
              {autoAdjustDone && (
                <p className="text-[11px] text-green-400 font-semibold mt-1.5">{tr("✓ Grammages ajustés")}</p>
              )}
              {autoAdjustError && (
                <p className="text-[11px] text-red-400 mt-1.5">{autoAdjustError}</p>
              )}
            </div>
          )}
        </div>
      )}
      </>
      )}

      {mode !== "flexible" && (
        <PhaseHeader
          id="diet-phase-construction"
          n={3}
          title={tr("Construction")}
          subtitle={tr("Chaque aliment ajouté porte sa raison d'être, pas juste un nom et un grammage.")}
          open={openPhase === 3}
          onToggle={() => togglePhase(3)}
        />
      )}

      {/* Meal slots for fixed modes */}
      {mode !== "flexible" && openPhase === 3 && (
        <>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
            {tr("Détail des repas")}
          </p>
          <div className="space-y-3">
            {MEAL_SLOTS.map((slot) => {
              const slotMeals = dayMeals.filter((m) => m.slotKey === slot.key);
              const st = slotTotals(slot.key);
              // Groupe par variante : 1 (ou sans variantGroup) = option
              // principale, les groupes >=2 s'affichent en "2e choix"/"3e choix".
              const variantGroups = [...new Set(slotMeals.map((m) => m.variantGroup ?? 1))].sort((a, b) => a - b);
              return (
                <div key={slot.key} className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-widest text-(--ep-ink)/70">
                        {slot.label}
                      </p>
                      {slotMeals.length > 0 && (
                        <p className="text-[11px] text-(--ep-muted) mt-0.5">
                          {Math.round(st.calories)}{" "}{tr("kcal · P")}{" "}{Math.round(st.proteins)}g · G {Math.round(st.carbs)}g · L{" "}
                          {Math.round(st.fats)}g
                          {variantGroups.length > 1 && tr(" · option principale")}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      {slotMeals.length > 0 && variantGroups.length < 3 && (
                        <button
                          onClick={() => {
                            setAddingToSlot(slot.key);
                            setAddingVariantGroup(nextVariantGroup(slot.key));
                            setSelectedFood(null);
                            setSearch("");
                            setQty("100");
                          }}
                          title={tr("Ajouter une option alternative pour ce créneau (ex : 2e choix)")}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-(--ep-muted) hover:text-(--ep-ink)/80 transition-colors"
                        >
                          <Shuffle size={11} />{" "}{tr("Variante")}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setAddingToSlot(slot.key);
                          setAddingVariantGroup(undefined);
                          setSelectedFood(null);
                          setSearch("");
                          setQty("100");
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-(--ep-accent) hover:text-(--ep-accent-hi) transition-colors"
                      >
                        <Plus size={11} />{" "}{tr("Ajouter")}
                      </button>
                    </div>
                  </div>
                  {slotMeals.length === 0 ? (
                    <p className="text-[11px] text-(--ep-muted) italic">{tr("Aucun aliment")}</p>
                  ) : (
                    <div className="space-y-3">
                      {variantGroups.map((vg) => (
                        <div key={vg}>
                          {variantGroups.length > 1 && (
                            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
                              {vg === 1 ? tr("Option principale") : `${vg}e choix`}
                            </p>
                          )}
                          <div className="space-y-1">
                            {slotMeals
                              .filter((m) => (m.variantGroup ?? 1) === vg)
                              .map((m) => (
                                <div
                                  key={m.localId}
                                  className="flex items-center justify-between py-1 border-b border-(--ep-line)/10 last:border-0"
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs text-(--ep-strong)">{m.foodName}</p>
                                    <p className="text-[11px] text-(--ep-muted)">{m.quantityG}g</p>
                                    {m.notes && <p className="text-[11px] text-(--ep-muted) italic mt-0.5">{m.notes}</p>}
                                  </div>
                                  <div className="flex items-center gap-1 flex-shrink-0">
                                    {canSwapFood(m.foodId) && (
                                      <button
                                        onClick={() => swapFood(m.localId)}
                                        title={tr("Remplacer par un autre aliment de la même catégorie (rotation)")} aria-label={tr("Remplacer par un autre aliment de la même catégorie (rotation)")}
                                        className="text-(--ep-muted) hover:text-green-400 transition-colors p-0.5"
                                      >
                                        <RefreshCw size={12} />
                                      </button>
                                    )}
                                    <button
                                      onClick={() => setMeals((prev) => prev.filter((meal) => meal.localId !== m.localId))}
                                      aria-label={tr("Supprimer cet aliment")}
                                      className="text-(--ep-muted) hover:text-red-500 transition-colors p-0.5"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </div>
                                </div>
                              ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </>
      )}

      <PhaseHeader
        id="diet-phase-livraison"
        n={4}
        title={tr("Livraison")}
        subtitle={tr("Couverture des carences, liste de courses, bilan avant sauvegarde : ce que ce client recevra.")}
        open={openPhase === 4}
        onToggle={() => togglePhase(4)}
      />

      {openPhase === 4 && (
      <>
      {mode !== "flexible" && dayMeals.length > 0 && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3">
            {tr("Couverture des micronutriments")}{" "}{structure === "weekly" && currentDay ? `· ${DAY_TABS.find((d) => d.key === currentDay)?.label ?? ""}` : ""}
          </p>
          <MicroBarList logs={microLogs} foods={foods} />
        </div>
      )}

      {draftShoppingItems.length > 0 && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
            <ShoppingCart size={12} />
            {tr("Liste de courses de ce plan")}
          </p>
          <p className="text-[11px] text-(--ep-muted) mb-3 leading-relaxed">
            {structure === "weekly"
              ? tr("Somme réelle des jours déjà remplis.")
              : tr("Le jour affiché, extrapolé sur 7 jours (structure journalière : mêmes repas chaque jour).")}
          </p>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1">
            {draftShoppingItems.map((item) => (
              <div key={item.name} className="flex items-center justify-between py-1 border-b border-(--ep-line)/10">
                <span className="text-xs text-(--ep-ink)/70">{item.name}</span>
                <span className="text-xs font-semibold text-(--ep-strong) flex-shrink-0">{item.grams >= 1000 ? `${(item.grams / 1000).toFixed(1)}kg` : `${item.grams}g`}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {draftShoppingItems.length > 0 && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-2">
            {tr("Organisation des préparations de repas")}
          </p>
          <ul className="space-y-1.5">
            {[
              "Cuire les féculents et les protéines en grande quantité 1 à 2 fois par semaine plutôt qu'à chaque repas, la plupart se conservent 3 à 4 jours au frigo dans une boîte hermétique.",
              "Portionner tout de suite après cuisson (dans les contenants du repas) : ce qui est déjà pesé et rangé se mange, ce qui reste dans une grande casserole se perd.",
              "Congeler ce qui ne sera pas mangé sous 3-4 jours (viande cuite, poisson, plats en sauce) plutôt que de le jeter. Décongeler au frigo la veille, jamais à température ambiante.",
              "Légumes et crudités se préparent la veille pour le lendemain, pas plusieurs jours à l'avance (perte de vitamines et de texture).",
              "Un jour de préparation type : féculent + protéine de la semaine cuits ensemble, légumes lavés/coupés pour 2-3 jours, sauces/assaisonnements préparés à part pour varier le goût sans recuisiner.",
            ].map((tip) => (
              <li key={tip} className="text-[11px] text-(--ep-muted) leading-relaxed flex gap-2">
                <span className="text-(--ep-accent) flex-shrink-0">•</span>
                {tip}
              </li>
            ))}
          </ul>
        </div>
      )}

      {mode !== "flexible" && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/30 rounded-xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3">
            <ClipboardCheck size={12} />
            {tr("Bilan avant sauvegarde")}
          </p>
          <div className="space-y-1.5">
            {(() => {
              const scopedMeals = structure === "weekly" ? meals : dayMeals;
              const withoutReason = scopedMeals.filter((m) => !m.notes.trim()).length;
              const emptyDays = structure === "weekly" ? DAY_TABS.filter((d) => meals.filter((m) => m.day === d.key).length === 0).length : 0;
              const items = [
                {
                  ok: !!targets,
                  okText: "Cible macro définie (onglet Objectifs TDEE).",
                  warnText: "Pas de cible macro définie, la répartition ci-dessus n'a rien à viser.",
                },
                {
                  ok: withoutReason === 0,
                  okText: "Chaque aliment porte une raison de choix.",
                  warnText: `${withoutReason} aliment${withoutReason > 1 ? "s" : ""} sans raison de choix renseignée.`,
                },
                ...(structure === "weekly"
                  ? [
                      {
                        ok: emptyDays === 0,
                        okText: "Tous les jours de la semaine sont remplis.",
                        warnText: `${emptyDays} jour${emptyDays > 1 ? "s" : ""} de la semaine encore vide${emptyDays > 1 ? "s" : ""}.`,
                      },
                    ]
                  : []),
              ];
              return items.map((item, i) => (
                <p key={i} className={`text-[11px] flex items-start gap-2 ${item.ok ? "text-(--ep-muted)" : "text-amber-300"}`}>
                  <span className="flex-shrink-0 mt-0.5">{item.ok ? "✓" : "!"}</span>
                  {item.ok ? item.okText : item.warnText}
                </p>
              ));
            })()}
          </div>
          <p className="text-[11px] text-(--ep-muted) mt-3 leading-relaxed">
            {tr("Rien ici n'empêche d'enregistrer, un rappel, pas un blocage.")}
          </p>
        </div>
      )}

      {/* Capitaliser ce plan sur mesure en modèle réutilisable */}
      {saveAsTemplate && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/30 rounded-xl p-4">
          {templateSaved ? (
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-green-400">
              <Check size={13} />
              {tr("Modèle enregistré dans ta bibliothèque")}
            </p>
          ) : templateFormOpen ? (
            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 block">
                  {tr("Nom du modèle")}
                </label>
                <input aria-label={tr("Nom du modèle")}
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder={planName || tr("Ex. Perte de gras 2000 kcal, 4 repas")}
                  className={inputCls}
                />
              </div>
              {templateError && <p className="text-xs text-red-400">{templateError}</p>}
              <div className="flex gap-2">
                <button
                  onClick={() => { setTemplateFormOpen(false); setTemplateError(null); }}
                  className="px-4 py-2 text-[11px] font-semibold uppercase tracking-widest border border-(--ep-line)/40 rounded-lg text-(--ep-muted) hover:text-(--ep-ink)/80 transition-colors"
                >
                  {tr("Annuler")}
                </button>
                <button
                  onClick={handleSaveAsTemplate}
                  disabled={templateBusy}
                  className="px-4 py-2 text-[11px] font-semibold uppercase tracking-widest bg-(--ep-accent)/15 border border-(--ep-accent)/40 rounded-lg text-(--ep-accent) hover:bg-(--ep-accent)/25 disabled:opacity-50 transition-colors"
                >
                  {templateBusy ? tr("Enregistrement…") : tr("Enregistrer le modèle")}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="text-[11px] text-(--ep-muted) leading-relaxed max-w-md">
                {tr("Cette structure de repas te resservira ? Enregistre la comme modèle réutilisable, sans quitter cette page.")}
              </p>
              <button
                onClick={() => { setTemplateName(planName); setTemplateFormOpen(true); }}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) transition-colors flex-shrink-0"
              >
                <BookmarkPlus size={12} />
                {tr("Enregistrer comme modèle")}
              </button>
            </div>
          )}
        </div>
      )}
      </>
      )}

      {/* Toujours visible quelle que soit la phase ouverte : enregistrer ne
          doit jamais dépendre de l'accordéon sur lequel on se trouve. */}
      {error && <p className="text-xs text-red-400">{tr(error)}</p>}

      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full py-3 text-xs font-semibold uppercase tracking-widest bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent) rounded-xl disabled:opacity-50 transition-colors"
      >
        {saving ? tr("Activation…") : tr("Activer ce plan")}
      </button>

      {/* Food search modal */}
      {addingToSlot && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="ep-modal-overlay absolute inset-0 bg-(--ep-shade)/75 backdrop-blur-sm" onClick={() => setAddingToSlot(null)} />
          <div className="ep-modal-panel relative w-full sm:max-w-md bg-(--ep-s2) border border-(--ep-line)/40 rounded-t-2xl sm:rounded-2xl max-h-[80vh] flex flex-col z-10">
            <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-(--ep-line)/20 flex-shrink-0">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-(--ep-strong)">
                  {selectedFood ? selectedFood.name : MEAL_SLOTS.find((s) => s.key === addingToSlot)?.label}
                </p>
                {addingVariantGroup && (
                  <p className="text-[11px] text-(--ep-muted) mt-0.5">
                    {addingVariantGroup}{tr("e choix, une option alternative pour ce créneau")}
                  </p>
                )}
              </div>
              <button onClick={() => setAddingToSlot(null)} aria-label={tr("Fermer")} className="text-(--ep-muted) hover:text-(--ep-strong)">
                <X size={16} />
              </button>
            </div>

            {!selectedFood ? (
              <>
                {hasWatch && (
                  <div className="mx-5 mt-3 mb-1 flex items-start gap-2 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2 flex-shrink-0">
                    <AlertTriangle size={12} className="text-amber-400 flex-shrink-0 mt-0.5" />
                    <p className="text-[11px] text-amber-300 leading-relaxed">
                      {tr("À surveiller pour ce client :")}{" "}{summarizeFoodWatchContext(watchContext)}{tr(". Détection approximative sur le nom/la catégorie, vérifie toujours toi-même.")}
                    </p>
                  </div>
                )}
                <div className="px-5 py-3 flex-shrink-0 space-y-2">
                  <input
                    autoFocus
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tr("Rechercher un aliment…")} aria-label={tr("Rechercher un aliment…")}
                    className={inputCls}
                  />
                  {watchContext.diet && (
                    <label className="flex items-center gap-2 text-[11px] text-(--ep-muted) cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={hideIncompatible}
                        onChange={(e) => setHideIncompatible(e.target.checked)}
                        className="accent-(--ep-accent)"
                      />
                      {tr("Masquer les aliments non compatibles régime")}{" "}{watchContext.dietLabel?.toLowerCase()}
                      {incompatibleCount > 0 && ` (${incompatibleCount})`}
                    </label>
                  )}
                </div>
                <div className="flex-1 overflow-y-auto px-2 pb-2">
                  {filtered.length === 0 && search.trim() && (
                    <div className="px-3 py-8 flex flex-col items-center gap-2 text-center">
                      <Search size={18} className="text-(--ep-ink)/15" strokeWidth={1.5} />
                      <p className="text-xs text-(--ep-muted) leading-relaxed">
                        {tr("Aucun aliment ne correspond à")}
                        <span className="text-(--ep-strong) font-semibold"> « {search.trim()} »</span>.
                        <br />
                        {tr("Essaie un autre terme, ou ajoute le à la bibliothèque d'aliments.")}
                        {hideIncompatible && watchContext.diet && tr(" Le filtre régime peut aussi en cacher certains.")}
                      </p>
                    </div>
                  )}
                  {filtered.length === 0 && !search.trim() && (
                    <div className="px-3 py-8 flex flex-col items-center gap-2 text-center">
                      <Search size={18} className="text-(--ep-ink)/15" strokeWidth={1.5} />
                      <p className="text-xs text-(--ep-muted) leading-relaxed">
                        {tr("Aucun aliment compatible régime")}{" "}{watchContext.dietLabel?.toLowerCase()}{" "}{tr("trouvé.")}
                        <br />
                        {tr("Désactive le filtre ci-dessus pour voir aussi les aliments non vérifiés.")}
                      </p>
                    </div>
                  )}
                  {filtered.map((food) => {
                    const watchHits = hasWatch ? checkFoodWatch(food, watchContext) : [];
                    return (
                      <button
                        key={food.id}
                        onClick={() => { setSelectedFood(food); setQty("100"); setMealNotes(""); setEditingPrepNotes(false); setPrepNotesDraft(food.prep_notes ?? ""); }}
                        className="w-full text-left px-3 py-2.5 hover:bg-(--ep-s1) rounded-lg transition-colors"
                      >
                        <p className="text-sm text-(--ep-strong) font-medium flex items-center gap-1.5">
                          {food.name}
                          {watchHits.length > 0 && <AlertTriangle size={11} className="text-amber-400 flex-shrink-0" />}
                        </p>
                        <p className="text-[11px] text-(--ep-muted)">
                          {food.calories_per_100}{" "}{tr("kcal/100g · P")}{" "}{food.proteins_per_100}g
                          {watchHits.length > 0 && (
                            <span className="text-amber-400"> · {watchHits.join(", ")}</span>
                          )}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="px-5 py-4 flex flex-col gap-4">
                {(() => {
                  const hits = hasWatch ? checkFoodWatch(selectedFood, watchContext) : [];
                  if (hits.length === 0) return null;
                  return (
                    <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2.5">
                      <AlertTriangle size={13} className="text-amber-400 flex-shrink-0 mt-0.5" />
                      <p className="text-[11px] text-amber-300 leading-relaxed">
                        {selectedFood.name} : {hits.join(", ")}.
                      </p>
                    </div>
                  );
                })()}
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 block">
                    {tr("Quantité (g)")}
                  </label>
                  <input aria-label={tr("Quantité (g)")}
                    autoFocus
                    type="number"
                    min="1"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className={inputCls}
                  />
                </div>

                {/* Pourquoi ce choix — décision propre à ce repas, ce client. */}
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 block">
                    {tr("Pourquoi ce choix pour ce repas")}{" "}<span className="text-(--ep-muted) font-normal">{tr("(optionnel)")}</span>
                  </label>
                  <textarea
                    value={mealNotes}
                    onChange={(e) => setMealNotes(e.target.value)}
                    rows={2}
                    placeholder={tr("Ex. Remplace le poisson qu'il déteste, pratique à emporter au travail, source de glucides avant la séance du soir…")} aria-label={tr("Notes sur le repas")}
                    className={`${inputCls} resize-none`}
                  />
                </div>

                {/* Référence partagée sur l'aliment — cuisson, association, conservation. */}
                <div className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-lg p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">
                    {tr("Préparation & association (fiche partagée de l'aliment)")}
                  </p>
                  {editingPrepNotes ? (
                    <>
                      <textarea
                        value={prepNotesDraft}
                        onChange={(e) => setPrepNotesDraft(e.target.value)}
                        rows={2}
                        placeholder={tr("Ex. Se mange froid ou chaud, s'associe bien avec du citron et de l'aneth, se conserve 2 jours au frigo…")} aria-label={tr("Notes de préparation")}
                        className="w-full bg-(--ep-bg) border border-(--ep-line)/30 focus:border-(--ep-accent)/60 rounded-lg px-3 py-2 text-xs text-(--ep-strong) placeholder-(--ep-ink)/20 outline-none transition-colors resize-none"
                      />
                      <div className="flex gap-2 mt-2">
                        <button
                          type="button"
                          onClick={async () => {
                            setSavingPrepNotes(true);
                            const res = await updateFoodPrepNotes(selectedFood.id, prepNotesDraft);
                            setSavingPrepNotes(false);
                            if (!res.error) {
                              setSelectedFood({ ...selectedFood, prep_notes: prepNotesDraft.trim() || null });
                              setEditingPrepNotes(false);
                            }
                          }}
                          disabled={savingPrepNotes}
                          className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) disabled:opacity-50"
                        >
                          {savingPrepNotes ? tr("Enregistrement…") : tr("Enregistrer")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPrepNotes(false)}
                          className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70"
                        >
                          {tr("Annuler")}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-xs text-(--ep-ink)/60 italic mb-1.5">
                        {selectedFood.prep_notes || tr("Aucune note pour l'instant.")}
                      </p>
                      <button
                        type="button"
                        onClick={() => setEditingPrepNotes(true)}
                        className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi)"
                      >
                        {selectedFood.prep_notes ? tr("Modifier") : tr("Ajouter une note")}
                      </button>
                    </>
                  )}
                </div>

                {qty && parseFloat(qty) > 0 && (
                  <div className="bg-(--ep-s1) rounded-lg p-3 flex gap-4 text-xs">
                    {(() => {
                      const n = calculateNutrients(selectedFood, parseFloat(qty));
                      return (
                        <>
                          <div>
                            <p className="text-(--ep-accent) font-semibold text-base">{Math.round(n.calories)}</p>
                            <p className="text-(--ep-muted) text-[11px]">{tr("kcal")}</p>
                          </div>
                          <div>
                            <p className="text-blue-300 font-semibold">{Math.round(n.proteins)}g</p>
                            <p className="text-(--ep-muted) text-[11px]">{tr("Prot.")}</p>
                          </div>
                          <div>
                            <p className="text-amber-300 font-semibold">{Math.round(n.carbs)}g</p>
                            <p className="text-(--ep-muted) text-[11px]">{tr("Gluc.")}</p>
                          </div>
                          <div>
                            <p className="text-rose-300 font-semibold">{Math.round(n.fats)}g</p>
                            <p className="text-(--ep-muted) text-[11px]">{tr("Lip.")}</p>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={() => setSelectedFood(null)}
                    className="flex-1 py-2.5 text-xs font-semibold uppercase tracking-widest border border-(--ep-line)/40 rounded-lg text-(--ep-ink)/60"
                  >
                    {tr("Retour")}
                  </button>
                  <button
                    onClick={addMeal}
                    className="flex-1 py-2.5 text-xs font-semibold uppercase tracking-widest bg-(--ep-accent) text-(--ep-on-accent) rounded-lg"
                  >
                    {tr("Ajouter")}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Plans list ────────────────────────────────────────────────────────────────

function PlanDetailRow({
  plan,
  foods,
  onActivate,
  onDeactivate,
  onDelete,
}: {
  plan: DietPlanWithMeals;
  foods: Food[];
  onActivate: () => void;
  onDeactivate: () => void;
  onDelete: () => void;
}) {
  const tr = useT();
  const confirm = useConfirm();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const isWeekly = plan.structure === "weekly";
  const firstDayWithMeals = plan.diet_plan_meals.find((m) => m.day_of_week)?.day_of_week ?? "lun";
  const [viewDay, setViewDay] = useState<DayOfWeek>(firstDayWithMeals);

  const visibleMeals = useMemo(
    () => (isWeekly ? plan.diet_plan_meals.filter((m) => m.day_of_week === viewDay) : plan.diet_plan_meals),
    [plan.diet_plan_meals, isWeekly, viewDay]
  );

  const bySlot = useMemo(() => {
    const map: Record<string, typeof plan.diet_plan_meals> = {};
    for (const m of visibleMeals) {
      if (!map[m.meal_slot]) map[m.meal_slot] = [];
      map[m.meal_slot].push(m);
    }
    for (const key of Object.keys(map)) map[key].sort((a, b) => a.position - b.position);
    return map;
  }, [visibleMeals, plan]);

  const totals = useMemo(() => {
    // Option principale seulement (voir DietPlanMeal.variant_group) : une
    // variante alternative (2e choix) ne s'additionne pas à côté, sinon les
    // totaux compteraient les 2 options comme mangées le même jour.
    return visibleMeals
      .filter((m) => !m.variant_group || m.variant_group === 1)
      .reduce(
        (acc, m) => {
          const food = m.foods ?? foods.find((f) => f.id === m.food_id);
          if (!food) return acc;
          const n = calculateNutrients(food, m.quantity_g);
          return {
            calories: acc.calories + n.calories,
            proteins: acc.proteins + n.proteins,
            carbs: acc.carbs + n.carbs,
            fats: acc.fats + n.fats,
          };
        },
        { calories: 0, proteins: 0, carbs: 0, fats: 0 }
      );
  }, [visibleMeals, foods]);

  return (
    <div
      className={`rounded-xl border overflow-hidden ${
        plan.is_active ? "border-(--ep-accent)/40 bg-(--ep-s1)" : "border-(--ep-line)/20 bg-(--ep-s2)"
      }`}
    >
      <button
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between px-4 py-3 text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          {plan.is_active && <CheckCircle2 size={13} className="text-green-400 flex-shrink-0" />}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-(--ep-strong) truncate">{plan.name}</p>
            {plan.objective && (
              <p className="text-[11px] text-(--ep-muted) truncate">{plan.objective}</p>
            )}
            <p className="text-[11px] text-(--ep-muted) uppercase tracking-widest">
              {plan.mode === "flexible" ? tr("Flexible") : tr("Fixe")} {isWeekly && tr("· hebdo")} · {plan.diet_plan_meals.length}{" "}{tr("aliment")}{plan.diet_plan_meals.length !== 1 ? "s" : ""} ·{" "}
              {new Date(plan.created_at).toLocaleDateString("fr-FR")}
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp size={14} className="text-(--ep-muted) flex-shrink-0" />
        ) : (
          <ChevronDown size={14} className="text-(--ep-muted) flex-shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-(--ep-line)/15 pt-3 space-y-3">
          {isWeekly && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {DAY_TABS.map((d) => (
                <button
                  key={d.key}
                  onClick={() => setViewDay(d.key)}
                  className={`flex-shrink-0 px-2.5 py-1 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                    viewDay === d.key
                      ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                      : "border-(--ep-line)/25 text-(--ep-muted)"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}
          {plan.diet_plan_meals.length === 0 ? (
            <p className="text-[11px] text-(--ep-muted) italic">{tr("Plan flexible, aucun aliment prédéfini.")}</p>
          ) : visibleMeals.length === 0 ? (
            <p className="text-[11px] text-(--ep-muted) italic">{tr("Aucun aliment pour ce jour.")}</p>
          ) : (
            <>
              {MEAL_SLOTS.filter((slot) => bySlot[slot.key]?.length).map((slot) => {
                const variantGroups = [...new Set(bySlot[slot.key].map((m) => m.variant_group ?? 1))].sort(
                  (a, b) => a - b
                );
                return (
                  <div key={slot.key}>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">
                      {slot.label}
                    </p>
                    <div className="space-y-2">
                      {variantGroups.map((vg) => (
                        <div key={vg}>
                          {variantGroups.length > 1 && (
                            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
                              {vg === 1 ? tr("Option principale") : `${vg}e choix`}
                            </p>
                          )}
                          <div className="space-y-1">
                            {bySlot[slot.key]
                              .filter((m) => (m.variant_group ?? 1) === vg)
                              .map((m) => (
                                <div key={m.id} className="flex items-center justify-between py-1">
                                  <div className="min-w-0">
                                    <p className="text-xs text-(--ep-strong)">{m.foods?.name ?? tr("Aliment")}</p>
                                    {m.notes && <p className="text-[11px] text-(--ep-muted) italic">{m.notes}</p>}
                                  </div>
                                  <p className="text-[11px] text-(--ep-muted) flex-shrink-0">{m.quantity_g}g</p>
                                </div>
                              ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
              <div className="flex gap-4 pt-2 border-t border-(--ep-line)/15 text-xs">
                <span className="text-(--ep-accent) font-semibold">{Math.round(totals.calories)}{" "}{tr("kcal")}</span>
                <span className="text-blue-300">P {Math.round(totals.proteins)}g</span>
                <span className="text-amber-300">G {Math.round(totals.carbs)}g</span>
                <span className="text-rose-300">L {Math.round(totals.fats)}g</span>
              </div>
            </>
          )}

          <div className="flex gap-2 pt-2">
            {plan.is_active ? (
              <button
                disabled={busy}
                onClick={async () => { setBusy(true); await onDeactivate(); setBusy(false); }}
                className="flex-1 py-2 text-[11px] font-semibold uppercase tracking-widest border border-(--ep-line)/40 rounded-lg text-(--ep-ink)/60 hover:text-(--ep-ink)/80 transition-colors disabled:opacity-50"
              >
                {tr("Désactiver")}
              </button>
            ) : (
              <button
                disabled={busy}
                onClick={async () => { setBusy(true); await onActivate(); setBusy(false); }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold uppercase tracking-widest bg-(--ep-accent)/15 border border-(--ep-accent)/40 rounded-lg text-(--ep-accent) hover:bg-(--ep-accent)/25 transition-colors disabled:opacity-50"
              >
                <PlayCircle size={12} />{" "}{tr("Activer")}
              </button>
            )}
            <button
              disabled={busy}
              onClick={async () => {
                if (!(await confirm("Supprimer ce plan définitivement ?"))) return;
                setBusy(true);
                await onDelete();
                setBusy(false);
              }}
              aria-label={tr("Supprimer le plan")}
              className="px-3 py-2 text-(--ep-muted) hover:text-red-400 transition-colors disabled:opacity-50"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function PlansListView({
  plans,
  foods,
  onActivate,
  onDeactivate,
  onDelete,
}: {
  plans: DietPlanWithMeals[];
  foods: Food[];
  onActivate: (planId: string) => Promise<void>;
  onDeactivate: (planId: string) => Promise<void>;
  onDelete: (planId: string) => Promise<void>;
}) {
  const tr = useT();
  if (plans.length === 0) {
    return (
      <p className="text-xs text-(--ep-muted) italic text-center py-6">
        {tr("Aucun plan créé pour l'instant.")}
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      {plans.map((plan) => (
        <PlanDetailRow
          key={plan.id}
          plan={plan}
          foods={foods}
          onActivate={() => onActivate(plan.id)}
          onDeactivate={() => onDeactivate(plan.id)}
          onDelete={() => onDelete(plan.id)}
        />
      ))}
    </div>
  );
}
