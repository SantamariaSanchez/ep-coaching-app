"use client";

import Glyph from "@/components/ui/Glyph";
import { useT } from "@/components/i18n/I18nProvider";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight, ArrowLeft, Sparkles, Check, Loader2, Search, X, Minus, Plus,
} from "lucide-react";
import {
  MEAL_LABELS, DIET_LABELS, PHASE_LABELS, TEMP_LABELS, ALLERGEN_LABELS,
  type MealType, type Diet, type Phase, type Temp, type Allergen,
} from "@/lib/recipes-data";
import {
  buildFoodGroups, FOOD_GROUP_LABELS, TIME_LABELS, generateRecipe,
  MACRO_PROFILE_LABELS, MACRO_PROFILE_DESC,
  type FoodGroupKey, type MealCreatorAnswers, type GeneratedRecipe, type PrepTime, type MacroProfile,
} from "@/lib/meal-creator";
import type { Food } from "@/utils/nutrition";
import type { CommunityRecipeInput } from "@/app/dashboard/client/recettes/actions";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";

const FOOD_GROUP_ORDER: FoodGroupKey[] = ["proteine", "glucide", "legume", "matiere_grasse"];

type StepKey = "meal" | "diet" | "phase" | "macroProfile" | "allergens" | "aliments" | "temp" | "time" | "result";
const BASE_STEP_ORDER: StepKey[] = ["meal", "diet", "phase", "macroProfile", "allergens", "aliments", "temp", "time", "result"];

function OptionGrid<T extends string>({
  options,
  labels,
  value,
  onSelect,
}: {
  options: T[];
  labels: Record<string, string>;
  value: T | null;
  onSelect: (v: T) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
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

function MultiChips<T extends string>({
  options,
  labels,
  selected,
  toggle,
}: {
  options: T[];
  labels: Record<string, string>;
  selected: Set<T>;
  toggle: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = selected.has(opt);
        return (
          <button
            key={opt}
            onClick={() => toggle(opt)}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
              active
                ? "bg-(--ep-accent) border-(--ep-accent) text-(--ep-on-accent)"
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

function FoodGroupPicker({
  label,
  hint,
  options,
  selected,
  toggle,
  search,
  setSearch,
  onCreateFood,
}: {
  label: string;
  hint: string;
  options: { name: string }[];
  selected: Set<string>;
  toggle: (name: string) => void;
  search: string;
  setSearch: (v: string) => void;
  onCreateFood?: (name: string, macros: { calories: number; protein: number; carbs: number; fat: number }) => Promise<void>;
}) {
  const tr = useT();
  const query = search.trim().toLowerCase();
  const filtered = query ? options.filter((o) => fuzzyMatchAny([o.name], query)) : options;

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [macros, setMacros] = useState({ calories: "", protein: "", carbs: "", fat: "" });

  async function handleCreate() {
    const calories = parseFloat(macros.calories) || 0;
    if (!search.trim() || calories <= 0) {
      setCreateError("Nom et calories obligatoires.");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      await onCreateFood?.(search.trim(), {
        calories,
        protein: parseFloat(macros.protein) || 0,
        carbs: parseFloat(macros.carbs) || 0,
        fat: parseFloat(macros.fat) || 0,
      });
      setShowCreate(false);
      setMacros({ calories: "", protein: "", carbs: "", fat: "" });
    } catch {
      setCreateError("Erreur lors de la création.");
    }
    setCreating(false);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-sm font-semibold text-(--ep-strong)">{label}</h3>
        {selected.size > 0 && (
          <span className="text-[11px] font-semibold text-(--ep-accent)">{selected.size}{" "}{tr("sélectionné")}{selected.size > 1 ? "s" : ""}</span>
        )}
      </div>
      <p className="text-[11px] text-(--ep-muted) mb-2">{hint}</p>
      <div className="relative mb-2">
        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-muted)" />
        <input
          type="text"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setShowCreate(false); }}
          placeholder={tr("Rechercher un aliment...")} aria-label={tr("Rechercher un aliment...")}
          className="w-full bg-(--ep-s1) border border-(--ep-line)/25 rounded-lg pl-8 pr-8 py-2 text-xs text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-line)/60"
        />
        {search && (
          <button
            onClick={() => { setSearch(""); setShowCreate(false); }}
            aria-label={tr("Effacer la recherche")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-(--ep-muted) hover:text-(--ep-ink)/60"
          >
            <X size={13} />
          </button>
        )}
      </div>
      <div className="max-h-44 overflow-y-auto pr-1 grid grid-cols-2 gap-2 rounded-lg">
        {filtered.map(({ name }) => {
          const active = selected.has(name);
          return (
            <button
              key={name}
              onClick={() => toggle(name)}
              className={`text-left px-3 py-2.5 rounded-lg border text-xs font-semibold transition-all flex items-center gap-1.5 ${
                active
                  ? "bg-(--ep-accent)/15 border-(--ep-accent)/50 text-(--ep-strong)"
                  : "bg-(--ep-s1) border-(--ep-line)/25 text-(--ep-muted) hover:border-(--ep-line)/50"
              }`}
            >
              {active && <Check size={11} className="text-(--ep-accent) flex-shrink-0" />}
              <span className="truncate">{name}</span>
            </button>
          );
        })}
        {filtered.length === 0 && (
          <p className="col-span-2 text-xs text-(--ep-muted) italic py-2">
            {query ? tr("Aucun résultat pour cette recherche.") : tr("Aucune option compatible avec ton régime/allergies.")}
          </p>
        )}
      </div>
      {query && filtered.length === 0 && onCreateFood && !showCreate && (
        <button
          onClick={() => setShowCreate(true)}
          className="mt-2 w-full flex items-center justify-center gap-1.5 border border-dashed border-(--ep-line)/30 hover:border-(--ep-line)/55 rounded-lg px-3 py-2 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) transition-colors"
        >
          {tr("+ Créer \"")}{search.trim()}{tr("\" comme nouvel aliment")}
        </button>
      )}
      {showCreate && (
        <div className="mt-2 bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg p-3 space-y-2">
          <p className="text-[11px] text-(--ep-muted)">{tr("Valeurs pour 100g de \"")}{search.trim()}&quot;</p>
          <div className="grid grid-cols-4 gap-1.5">
            {([
              { key: "calories", label: tr("Kcal") },
              { key: "protein", label: tr("Prot.") },
              { key: "carbs", label: tr("Gluc.") },
              { key: "fat", label: tr("Lip.") },
            ] as const).map(({ key, label: l }) => (
              <div key={key}>
                <input
                  type="number"
                  inputMode="decimal"
                  value={macros[key]}
                  onChange={(e) => setMacros((m) => ({ ...m, [key]: e.target.value }))}
                  placeholder="0" aria-label="0"
                  className="w-full bg-(--ep-s1) border border-(--ep-line)/25 rounded-lg px-2 py-1.5 text-xs text-(--ep-strong) text-center placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/50"
                />
                <p className="text-[11px] text-(--ep-muted) text-center mt-0.5">{l}</p>
              </div>
            ))}
          </div>
          {createError && <p className="text-[11px] text-red-400">{createError}</p>}
          <div className="flex gap-1.5">
            <button
              onClick={() => setShowCreate(false)}
              className="flex-1 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) border border-(--ep-line)/25 rounded-lg py-2"
            >
              {tr("Annuler")}
            </button>
            <button
              onClick={handleCreate}
              disabled={creating}
              className="flex-1 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) text-[11px] font-semibold uppercase tracking-widest rounded-lg py-2 transition-colors"
            >
              {creating ? tr("Création…") : tr("Créer et ajouter")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Catégorie représentative de chaque groupe du wizard — utilisée pour
// classer un aliment créé à la volée (voir CATEGORY_TO_GROUP dans
// lib/meal-creator.ts, qui fait le chemin inverse).
const GROUP_DEFAULT_CATEGORY: Record<FoodGroupKey, string> = {
  proteine: "Viandes",
  glucide: "Feculents",
  legume: "Legumes",
  matiere_grasse: "Oleagineux",
};

export default function MealCreatorWizard({
  foods,
  onSaveRecipe,
  createCustomFood,
  onFoodCreated,
  presetDiet,
  presetAllergens,
  checkGenerationQuota,
}: {
  foods: Food[];
  onSaveRecipe?: (input: CommunityRecipeInput) => Promise<{ error?: string; id?: string }>;
  // Quota mensuel des membres gratuits (voir lib/free-tier.ts et
  // checkRecipeGenerationQuota dans app/dashboard/client/recettes/actions.ts).
  // Absent = pas de limite (coach, client accompagné) : le composant ne
  // connaît pas le rôle de qui l'utilise, seul l'appelant le sait.
  checkGenerationQuota?: () => Promise<{ allowed: boolean; message?: string }>;
  createCustomFood?: (params: {
    name: string;
    category: string;
    calories_per_100: number;
    proteins_per_100: number;
    carbs_per_100: number;
    fats_per_100: number;
    fibers_per_100: number;
  }) => Promise<{ food?: Food; error?: string }>;
  onFoodCreated?: (food: Food) => void;
  // Régime/allergies déjà connus (fiche client remplie par le coach) —
  // quand fournis, on n'a pas besoin de reposer ces deux questions à
  // chaque fois, les étapes correspondantes sont sautées.
  presetDiet?: Diet | null;
  presetAllergens?: Allergen[] | null;
}) {
  const tr = useT();
  const [stepIdx, setStepIdx] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);

  const STEP_ORDER = useMemo(
    () =>
      BASE_STEP_ORDER.filter(
        (s) => !((s === "diet" && presetDiet) || (s === "allergens" && presetAllergens))
      ),
    [presetDiet, presetAllergens]
  );

  const [meal, setMeal] = useState<MealType | null>(null);
  const [diet, setDiet] = useState<Diet | null>(presetDiet ?? null);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [macroProfile, setMacroProfile] = useState<MacroProfile | null>(null);
  const [allergens, setAllergens] = useState<Set<Allergen>>(new Set(presetAllergens ?? []));
  const [choices, setChoices] = useState<Record<FoodGroupKey, Set<string>>>({
    proteine: new Set(), glucide: new Set(), legume: new Set(), matiere_grasse: new Set(),
  });
  const [foodSearch, setFoodSearch] = useState<Record<FoodGroupKey, string>>({
    proteine: "", glucide: "", legume: "", matiere_grasse: "",
  });
  const [temp, setTemp] = useState<Temp | null>(null);
  const [prepTime, setPrepTime] = useState<PrepTime | null>(null);
  // Meal prep (retour direct 2026-09-10, "encore plus de parametres pour
  // le generateur") : cuisiner une fois pour plusieurs jours. 1 a 6, comme
  // les bornes deja utilisees ailleurs pour un choix borne sans avoir a
  // ouvrir un clavier numerique.
  const [portions, setPortions] = useState(1);

  const [result, setResult] = useState<GeneratedRecipe | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const [checkingQuota, setCheckingQuota] = useState(false);
  const [quotaError, setQuotaError] = useState("");

  const step = STEP_ORDER[stepIdx];

  function toggleAllergen(a: Allergen) {
    setAllergens((prev) => {
      const next = new Set(prev);
      if (next.has(a)) next.delete(a);
      else next.add(a);
      return next;
    });
  }

  function toggleFood(group: FoodGroupKey, name: string) {
    setChoices((prev) => {
      const next = new Set(prev[group]);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return { ...prev, [group]: next };
    });
  }

  async function handleCreateFoodForGroup(
    group: FoodGroupKey,
    name: string,
    macros: { calories: number; protein: number; carbs: number; fat: number }
  ) {
    if (!createCustomFood) return;
    const result = await createCustomFood({
      name,
      category: GROUP_DEFAULT_CATEGORY[group],
      calories_per_100: macros.calories,
      proteins_per_100: macros.protein,
      carbs_per_100: macros.carbs,
      fats_per_100: macros.fat,
      fibers_per_100: 0,
    });
    if (result.error || !result.food) throw new Error(result.error ?? "Erreur");
    onFoodCreated?.(result.food);
    toggleFood(group, result.food.name);
    setFoodSearch((prev) => ({ ...prev, [group]: "" }));
  }

  function go(next: number, dir: 1 | -1) {
    setDirection(dir);
    setStepIdx(next);
  }

  function canAdvance(): boolean {
    if (step === "meal") return !!meal;
    if (step === "diet") return !!diet;
    if (step === "phase") return !!phase;
    if (step === "macroProfile") return !!macroProfile;
    if (step === "allergens") return true;
    if (step === "aliments") return choices.proteine.size > 0;
    if (step === "temp") return !!temp;
    if (step === "time") return !!prepTime;
    return true;
  }

  async function handleNext() {
    if (step === "time") {
      setQuotaError("");
      if (checkGenerationQuota) {
        setCheckingQuota(true);
        const quota = await checkGenerationQuota();
        setCheckingQuota(false);
        if (!quota.allowed) {
          setQuotaError(quota.message ?? "Limite de générations atteinte pour ce mois-ci.");
          return;
        }
      }
      // Generate on the way into "result"
      const answers: MealCreatorAnswers = {
        meal: meal!,
        diet: diet!,
        phase: phase!,
        macroProfile: macroProfile!,
        allergens: [...allergens],
        temp: temp!,
        prepTime: prepTime!,
        choices: {
          proteine: [...choices.proteine],
          glucide: [...choices.glucide],
          legume: [...choices.legume],
          matiere_grasse: [...choices.matiere_grasse],
        },
        portions,
      };
      setResult(generateRecipe(answers, foods));
    }
    go(stepIdx + 1, 1);
  }

  function handleRestart() {
    setStepIdx(0);
    setMeal(null);
    setDiet(presetDiet ?? null);
    setPhase(null);
    setMacroProfile(null);
    setAllergens(new Set(presetAllergens ?? []));
    setChoices({ proteine: new Set(), glucide: new Set(), legume: new Set(), matiere_grasse: new Set() });
    setFoodSearch({ proteine: "", glucide: "", legume: "", matiere_grasse: "" });
    setTemp(null);
    setPrepTime(null);
    setPortions(1);
    setResult(null);
    setSaveStatus("idle");
    setQuotaError("");
  }

  const foodGroups = useMemo(() => buildFoodGroups(foods), [foods]);

  const foodGroupOptions = useMemo(() => {
    if (!diet) return {} as Record<FoodGroupKey, { name: string; disabled: boolean }[]>;
    const out: Record<FoodGroupKey, { name: string; disabled: boolean }[]> = {
      proteine: [], glucide: [], legume: [], matiere_grasse: [],
    };
    for (const key of FOOD_GROUP_ORDER) {
      out[key] = foodGroups[key]
        .filter((f) => f.diet.includes(diet))
        .map((f) => ({
          name: f.name,
          disabled: f.allergens.some((a) => allergens.has(a)),
        }))
        .filter((f) => !f.disabled);
    }
    return out;
  }, [diet, allergens, foodGroups]);

  async function handleSave() {
    if (!result || !onSaveRecipe) return;
    setSaveStatus("saving");
    const input: CommunityRecipeInput = {
      name: result.name,
      meal: meal!,
      diet: [diet!],
      phases: [phase!],
      season: ["toute-saison"],
      temp: temp!,
      texture: [],
      price: 1,
      region: "France entière",
      prep_minutes: result.prepMinutes,
      kcal: result.kcal,
      protein: result.protein,
      carbs: result.carbs,
      fat: result.fat,
      allergens: result.allergens,
      ingredients: result.ingredients,
      steps: result.steps,
      tip: result.tip,
      foods_used: result.foodsUsed.map((f) => ({ food_id: f.foodId, grams: f.grams })),
    };
    const res = await onSaveRecipe(input);
    if (res.error) {
      setSaveStatus("error");
      setSaveError(res.error);
    } else {
      setSaveStatus("saved");
    }
  }

  const progress = ((stepIdx + 1) / STEP_ORDER.length) * 100;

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
          {step === "meal" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{tr("Quel repas tu veux créer ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{tr("On part de là pour calibrer les calories.")}</p>
              <OptionGrid options={Object.keys(MEAL_LABELS) as MealType[]} labels={MEAL_LABELS} value={meal} onSelect={setMeal} />
            </div>
          )}

          {step === "diet" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{tr("Ton régime alimentaire ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{tr("Pour ne te proposer que des aliments compatibles.")}</p>
              <OptionGrid options={Object.keys(DIET_LABELS) as Diet[]} labels={DIET_LABELS} value={diet} onSelect={setDiet} />
            </div>
          )}

          {step === "phase" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{tr("Ta phase actuelle ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{tr("On ajuste les calories et les portions en fonction.")}</p>
              <OptionGrid options={Object.keys(PHASE_LABELS) as Phase[]} labels={PHASE_LABELS} value={phase} onSelect={setPhase} />
            </div>
          )}

          {step === "macroProfile" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{tr("Quel profil de macros ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{tr("Pour varier : plus riche en glucides, en protéines, ou équilibré.")}</p>
              <div className="flex flex-col gap-2.5">
                {(Object.keys(MACRO_PROFILE_LABELS) as MacroProfile[]).map((p) => (
                  <button
                    key={p}
                    onClick={() => setMacroProfile(p)}
                    className={`text-left px-4 py-3.5 rounded-xl border transition-all ${
                      macroProfile === p
                        ? "bg-(--ep-accent)/15 border-(--ep-accent)/50 text-(--ep-strong)"
                        : "bg-(--ep-s1) border-(--ep-line)/25 text-(--ep-muted) hover:border-(--ep-line)/50"
                    }`}
                  >
                    <span className="block text-sm font-semibold">{MACRO_PROFILE_LABELS[p]}</span>
                    <span className="block text-[11px] text-(--ep-muted) mt-0.5">{MACRO_PROFILE_DESC[p]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === "allergens" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{tr("Des allergies à éviter ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{tr("Optionnel, laisse vide si aucune.")}</p>
              <MultiChips options={Object.keys(ALLERGEN_LABELS) as Allergen[]} labels={ALLERGEN_LABELS} selected={allergens} toggle={toggleAllergen} />
            </div>
          )}

          {step === "aliments" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{tr("Choisis tes aliments")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">
                {tr("Sélectionne autant d'aliments que tu veux par catégorie (protéine obligatoire, le reste est optionnel).")}
              </p>
              <div className="flex flex-col gap-6 max-h-[26rem] overflow-y-auto pr-1 -mr-1">
                {FOOD_GROUP_ORDER.map((key) => (
                  <FoodGroupPicker
                    key={key}
                    label={FOOD_GROUP_LABELS[key] + (key === "proteine" ? "" : " (optionnel)")}
                    hint={key === "proteine" ? tr("La base de ta recette.") : tr("Choisis-en un ou plusieurs, ou passe.")}
                    options={foodGroupOptions[key] ?? []}
                    selected={choices[key]}
                    toggle={(name) => toggleFood(key, name)}
                    search={foodSearch[key]}
                    setSearch={(v) => setFoodSearch((prev) => ({ ...prev, [key]: v }))}
                    onCreateFood={
                      createCustomFood
                        ? (name, macros) => handleCreateFoodForGroup(key, name, macros)
                        : undefined
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {step === "temp" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{tr("Chaud ou froid ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{tr("Pour orienter la préparation.")}</p>
              <OptionGrid options={Object.keys(TEMP_LABELS) as Temp[]} labels={TEMP_LABELS} value={temp} onSelect={setTemp} />
            </div>
          )}

          {step === "time" && (
            <div>
              <h2 className="text-xl font-semibold text-(--ep-strong) mb-1">{tr("Combien de temps tu as ?")}</h2>
              <p className="text-xs text-(--ep-muted) mb-5">{tr("Dernière question avant ta recette.")}</p>
              <div className="flex flex-col gap-2.5">
                {(Object.keys(TIME_LABELS) as PrepTime[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => setPrepTime(t)}
                    className={`text-left px-4 py-3.5 rounded-xl border text-sm font-semibold transition-all ${
                      prepTime === t
                        ? "bg-(--ep-accent)/15 border-(--ep-accent)/50 text-(--ep-strong)"
                        : "bg-(--ep-s1) border-(--ep-line)/25 text-(--ep-muted) hover:border-(--ep-line)/50"
                    }`}
                  >
                    {TIME_LABELS[t]}
                  </button>
                ))}
              </div>

              {/* Meal prep : cuisiner une fois pour plusieurs jours. */}
              <div className="mt-5 pt-5 border-t border-(--ep-line)/15">
                <p className="text-xs font-semibold text-(--ep-strong) mb-1">{tr("Tu prépares pour combien de portions ?")}</p>
                <p className="text-[11px] text-(--ep-muted) mb-3">
                  {tr("Les quantités s'ajustent, la valeur nutritionnelle affichée reste toujours pour UNE portion.")}
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPortions((p) => Math.max(1, p - 1))}
                    disabled={portions <= 1}
                    aria-label={tr("Moins de portions")}
                    className="w-9 h-9 flex items-center justify-center rounded-lg border border-(--ep-line)/30 text-(--ep-ink)/60 disabled:opacity-30 hover:border-(--ep-accent)/50 transition-colors"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="text-lg font-semibold text-(--ep-strong) w-10 text-center tabular-nums">{portions}</span>
                  <button
                    type="button"
                    onClick={() => setPortions((p) => Math.min(6, p + 1))}
                    disabled={portions >= 6}
                    aria-label={tr("Plus de portions")}
                    className="w-9 h-9 flex items-center justify-center rounded-lg border border-(--ep-line)/30 text-(--ep-ink)/60 disabled:opacity-30 hover:border-(--ep-accent)/50 transition-colors"
                  >
                    <Plus size={14} />
                  </button>
                  <span className="text-[11px] text-(--ep-muted)">
                    {portions === 1 ? tr("juste pour maintenant") : `de quoi manger ${portions} fois`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {step === "result" && (
            <div>
              {!result ? (
                <div className="text-center py-10">
                  <p className="text-sm text-(--ep-muted)">
                    {tr("Aucune combinaison trouvée, essaie avec d'autres choix.")}
                  </p>
                  <button onClick={handleRestart} className="mt-4 text-xs font-semibold text-(--ep-accent)">
                    {tr("Recommencer")}
                  </button>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles size={16} className="text-(--ep-accent)" />
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent)">
                      {tr("Ta recette sur mesure")}
                    </p>
                  </div>
                  <h2 className="text-2xl font-semibold text-(--ep-strong) mb-3">{result.name}</h2>
                  <div className="flex items-center gap-3 flex-wrap mb-1">
                    <span className="text-xs font-semibold text-(--ep-accent)">{result.kcal}{" "}{tr("kcal")}</span>
                    <span className="text-xs text-(--ep-muted)">P {result.protein}g</span>
                    <span className="text-xs text-(--ep-muted)">G {result.carbs}g</span>
                    <span className="text-xs text-(--ep-muted)">L {result.fat}g</span>
                    <span className="text-xs text-(--ep-muted)">· {result.prepMinutes}{" "}{tr("min")}</span>
                  </div>
                  <p className="text-[11px] text-(--ep-muted) mb-4">
                    {result.portions > 1
                      ? `Valeurs pour 1 portion · ingrédients ci-dessous pour ${result.portions} portions au total`
                      : tr("Pour 1 portion")}
                  </p>

                  <div className="grid md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">
                        {tr("Ingrédients")}
                      </p>
                      <ul className="space-y-1">
                        {result.ingredients.map((ing, i) => (
                          <li key={i} className="text-xs text-(--ep-ink)/65 flex gap-2">
                            <span className="text-(--ep-accent)">•</span> {ing}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">
                        {tr("Préparation")}
                      </p>
                      <ol className="space-y-1">
                        {result.steps.map((s, i) => (
                          <li key={i} className="text-xs text-(--ep-ink)/65 flex gap-2">
                            <span className="text-(--ep-accent) font-semibold">{i + 1}.</span> {s}
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>

                  {result.allergens.length > 0 && (
                    <p className="text-[11px] text-(--ep-muted) mb-3">
                      <span className="font-semibold text-(--ep-muted)">{tr("Allergènes :")}{" "}</span>
                      {result.allergens.map((a) => ALLERGEN_LABELS[a]).join(", ")}
                    </p>
                  )}

                  <p className="text-xs text-(--ep-muted) italic mb-5 pt-3 border-t border-(--ep-line)/10">
                    <Glyph value="💡" /> {result.tip}
                  </p>

                  <div className="flex gap-2 flex-wrap">
                    <button
                      onClick={handleRestart}
                      className="flex-1 text-xs font-semibold uppercase tracking-widest text-(--ep-muted) border border-(--ep-line)/25 hover:border-(--ep-line)/50 rounded-lg px-4 py-2.5"
                    >
                      {tr("Recommencer")}
                    </button>
                    {onSaveRecipe && (
                      <button
                        onClick={handleSave}
                        disabled={saveStatus === "saving" || saveStatus === "saved"}
                        className="flex-1 flex items-center justify-center gap-1.5 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-60 text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-4 py-2.5 rounded-lg transition-colors"
                      >
                        {saveStatus === "saving" ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : saveStatus === "saved" ? (
                          <>
                            <Check size={13} />{" "}{tr("Enregistrée")}
                          </>
                        ) : (
                          tr("Enregistrer dans Recettes")
                        )}
                      </button>
                    )}
                  </div>
                  {saveStatus === "error" && (
                    <p className="text-[11px] text-red-400 font-semibold mt-2"><Glyph value="⚠" /> {tr(saveError)}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {step !== "result" && (
        <div className="mt-7">
          {quotaError && (
            <div className="flex items-start gap-2 bg-(--ep-accent)/10 border border-(--ep-accent)/25 rounded-xl px-4 py-3 mb-2.5">
              <Sparkles size={13} className="text-(--ep-accent) flex-shrink-0 mt-0.5" />
              <p className="text-[12px] text-(--ep-ink)/75 leading-snug">{quotaError}</p>
            </div>
          )}
          <div className="flex gap-2">
            {stepIdx > 0 && (
              <button
                onClick={() => go(stepIdx - 1, -1)}
                aria-label={tr("Étape précédente")}
                className="w-12 h-12 flex items-center justify-center rounded-xl border border-(--ep-line)/25 text-(--ep-muted) flex-shrink-0"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <button
              onClick={handleNext}
              disabled={!canAdvance() || checkingQuota}
              className="flex-1 flex items-center justify-center gap-2 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-40 text-(--ep-on-accent) text-sm font-semibold uppercase tracking-widest h-12 rounded-xl transition-colors"
            >
              {checkingQuota ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <>
                  {step === "time" ? tr("Créer ma recette") : tr("Suivant")} <ArrowRight size={15} />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
