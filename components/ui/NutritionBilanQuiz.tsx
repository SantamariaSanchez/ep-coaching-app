"use client";

import Glyph from "@/components/ui/Glyph";
import { useT } from "@/components/i18n/I18nProvider";
import { useState, useMemo, useEffect, useRef } from "react";
import {
  Check, ChevronRight, ChevronLeft, Sparkles, Search, X, Plus,
} from "lucide-react";
import type { NutritionProfile, Food, FoodLogWithFood } from "@/utils/nutrition";

// ── Types ─────────────────────────────────────────────────────────────────────

interface MealSlotDef {
  key: string;
  label: string;
  emoji: string;
}

// Doit rester aligné avec MEAL_SLOTS dans ClientNutritionView.tsx et les
// créneaux proposés côté coach dans DietPlanManager.tsx — "preworkout" y
// manquait, un client avec un repas pré-entraînement dans son plan n'avait
// alors aucun moyen de le loguer depuis ce quiz rapide (uniquement depuis
// la page nutrition complète).
const ALL_SLOTS: MealSlotDef[] = [
  { key: "breakfast",   label: "Petit-déjeuner",       emoji: "☀️" },
  { key: "morning",     label: "Collation matin",      emoji: "🍎" },
  { key: "lunch",       label: "Déjeuner",             emoji: "🍽️" },
  { key: "afternoon",   label: "Collation après-midi", emoji: "🥜" },
  { key: "preworkout",  label: "Pré-entraînement",     emoji: "🔥" },
  { key: "intraworkout", label: "Intra-entraînement",   emoji: "⚡" },
  { key: "postworkout", label: "Post-entraînement",    emoji: "💪" },
  { key: "dinner",      label: "Dîner",                emoji: "🌙" },
];

interface SelectedFood {
  food: Food;
  qty: "petit" | "moyen" | "grand" | "double";
}

// qty → grammes (pour les calculs macros)
const QTY_G: Record<string, number> = {
  petit:  70,
  moyen: 120,
  grand: 180,
  double: 250,
};

function calcMacros(food: Food, qtyKey: string) {
  const g = QTY_G[qtyKey] ?? 100;
  return {
    calories: Math.round(food.calories_per_100 * g / 100),
    proteins: Math.round(food.proteins_per_100 * g / 100),
    carbs:    Math.round(food.carbs_per_100    * g / 100),
    fats:     Math.round(food.fats_per_100     * g / 100),
  };
}

// ── LocalStorage photo helpers ─────────────────────────────────────────────────
// Photos taken during the day live in localStorage under ep-meal-{date}-{slot}.
// They're used as visual cues during the evening quiz to jog memory.

function photoKey(date: string, slot: string) {
  return `ep-meal-${date}-${slot}`;
}

export function saveMealPhoto(date: string, slot: string, dataUrl: string) {
  try { localStorage.setItem(photoKey(date, slot), dataUrl); } catch {}
}

export function loadMealPhoto(date: string, slot: string): string | null {
  try { return localStorage.getItem(photoKey(date, slot)); } catch { return null; }
}

export function clearMealPhotos(date: string) {
  ALL_SLOTS.forEach((s) => {
    try { localStorage.removeItem(photoKey(date, s.key)); } catch {}
  });
}

// ── Main Quiz Component ────────────────────────────────────────────────────────

interface Props {
  nutritionProfile: NutritionProfile | null;
  today: string;
  historyLogs: FoodLogWithFood[];
  allFoods: Food[];
  addFoodLog: (params: {
    foodId: string | null;
    mealSlot: string;
    quantityG: number;
    calories: number;
    proteins: number;
    carbs: number;
    fats: number;
    loggedAt: string;
  }) => Promise<{ id?: string; error?: string }>;
  createCustomFood: (params: {
    name: string;
    category: string;
    calories_per_100: number;
    proteins_per_100: number;
    carbs_per_100: number;
    fats_per_100: number;
    fibers_per_100: number;
  }) => Promise<{ food?: Food; error?: string }>;
}

type Phase = "slots" | "meal" | "summary" | "done";

export default function NutritionBilanQuiz({
  today,
  historyLogs,
  allFoods,
  addFoodLog,
  createCustomFood,
}: Props) {
  const t = useT();
  // ── Phase & navigation state ────────────────────────────────────────────────
  const [phase, setPhase] = useState<Phase>("slots");
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [currentSlotIdx, setCurrentSlotIdx] = useState(0);
  const [mealFoods, setMealFoods] = useState<Record<string, SelectedFood[]>>({});

  // ── Food search state ───────────────────────────────────────────────────────
  const [searchQ, setSearchQ] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // ── Custom food creation (when search finds nothing) ───────────────────────
  const [foods, setFoods] = useState<Food[]>(allFoods);
  const [showCreateFood, setShowCreateFood] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "", calories: "", proteins: "", carbs: "", fats: "",
  });
  const [creatingFood, setCreatingFood] = useState(false);
  const [createFoodError, setCreateFoodError] = useState<string | null>(null);

  // ── Submission state ────────────────────────────────────────────────────────
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<{ cal: number; prot: number; carbs: number; fat: number } | null>(null);

  // ── Photos (from localStorage) ──────────────────────────────────────────────
  const [photos, setPhotos] = useState<Record<string, string>>({});
  useEffect(() => {
    const p: Record<string, string> = {};
    ALL_SLOTS.forEach((s) => {
      const url = loadMealPhoto(today, s.key);
      if (url) p[s.key] = url;
    });
    setPhotos(p);
  }, [today]);

  // ── Current meal ────────────────────────────────────────────────────────────
  const activeMealKeys = useMemo(
    () => selectedSlots.filter((k) => ALL_SLOTS.find((s) => s.key === k)),
    [selectedSlots]
  );
  const currentSlotKey = activeMealKeys[currentSlotIdx] ?? null;
  const currentSlot = ALL_SLOTS.find((s) => s.key === currentSlotKey) ?? null;
  const currentSelections = mealFoods[currentSlotKey ?? ""] ?? [];

  // ── History suggestions for current slot ───────────────────────────────────
  const historySuggestions = useMemo(() => {
    if (!currentSlotKey) return [];
    const counts: Record<string, { food: Food; count: number }> = {};
    for (const log of historyLogs) {
      if (log.meal_slot !== currentSlotKey || !log.foods) continue;
      const name = log.foods.name;
      if (!counts[name]) counts[name] = { food: log.foods, count: 0 };
      counts[name].count++;
    }
    return Object.values(counts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
      .map((e) => e.food);
  }, [historyLogs, currentSlotKey]);

  // ── Food search results ──────────────────────────────────────────────────────
  const searchResults = useMemo(() => {
    const q = searchQ.toLowerCase().trim();
    if (!q) return [];
    return foods
      .filter((f) => f.name.toLowerCase().includes(q))
      .slice(0, 10);
  }, [foods, searchQ]);

  function openCreateFood() {
    setCreateForm({ name: searchQ.trim(), calories: "", proteins: "", carbs: "", fats: "" });
    setCreateFoodError(null);
    setShowCreateFood(true);
  }

  async function handleCreateFood() {
    const calories = parseFloat(createForm.calories) || 0;
    if (!createForm.name.trim() || calories <= 0) {
      setCreateFoodError("Nom et calories obligatoires.");
      return;
    }
    setCreatingFood(true);
    setCreateFoodError(null);

    const result = await createCustomFood({
      name: createForm.name.trim(),
      category: "Divers",
      calories_per_100: calories,
      proteins_per_100: parseFloat(createForm.proteins) || 0,
      carbs_per_100: parseFloat(createForm.carbs) || 0,
      fats_per_100: parseFloat(createForm.fats) || 0,
      fibers_per_100: 0,
    });

    setCreatingFood(false);

    if (result.error || !result.food) {
      setCreateFoodError(result.error ?? "Erreur lors de la création.");
      return;
    }

    setFoods((prev) => [result.food!, ...prev]);
    toggleFood(result.food);
    setShowCreateFood(false);
    setSearchQ("");
  }

  // ── Totals for summary ───────────────────────────────────────────────────────
  const totals = useMemo(() => {
    let cal = 0, prot = 0, carbs = 0, fat = 0;
    for (const [, foods] of Object.entries(mealFoods)) {
      for (const sf of foods) {
        const m = calcMacros(sf.food, sf.qty);
        cal += m.calories; prot += m.proteins; carbs += m.carbs; fat += m.fats;
      }
    }
    return { cal, prot, carbs, fat };
  }, [mealFoods]);

  // ── Helpers ──────────────────────────────────────────────────────────────────
  function toggleSlot(key: string) {
    setSelectedSlots((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function toggleFood(food: Food) {
    const key = currentSlotKey ?? "";
    setMealFoods((prev) => {
      const list = prev[key] ?? [];
      const exists = list.find((sf) => sf.food.id === food.id);
      if (exists) return { ...prev, [key]: list.filter((sf) => sf.food.id !== food.id) };
      return { ...prev, [key]: [...list, { food, qty: "moyen" }] };
    });
  }

  function setQty(foodId: string, qty: SelectedFood["qty"]) {
    const key = currentSlotKey ?? "";
    setMealFoods((prev) => ({
      ...prev,
      [key]: (prev[key] ?? []).map((sf) =>
        sf.food.id === foodId ? { ...sf, qty } : sf
      ),
    }));
  }

  function goNextMeal() {
    setSearchQ("");
    setShowSearch(false);
    setShowCreateFood(false);
    if (currentSlotIdx < activeMealKeys.length - 1) {
      setCurrentSlotIdx((i) => i + 1);
    } else {
      setPhase("summary");
    }
  }

  function goPrevMeal() {
    setSearchQ("");
    setShowSearch(false);
    setShowCreateFood(false);
    if (currentSlotIdx > 0) {
      setCurrentSlotIdx((i) => i - 1);
    } else {
      setPhase("slots");
    }
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);

    // slotKey + food.id gardés à côté de chaque entrée : toggleFood empêche
    // deux fois le même aliment dans un même créneau, donc cette paire
    // identifie chaque entrée sans ambiguïté.
    const entries: Array<{ params: Parameters<typeof addFoodLog>[0]; slotKey: string; foodId: string }> = [];
    for (const [slotKey, foods] of Object.entries(mealFoods)) {
      for (const sf of foods) {
        const g = QTY_G[sf.qty] ?? 120;
        const m = calcMacros(sf.food, sf.qty);
        entries.push({
          params: {
            foodId: sf.food.id,
            mealSlot: slotKey,
            quantityG: g,
            calories: m.calories,
            proteins: m.proteins,
            carbs: m.carbs,
            fats: m.fats,
            loggedAt: today,
          },
          slotKey,
          foodId: sf.food.id,
        });
      }
    }

    // Promise.all envoie tout en parallèle : un échec sur une entrée ne
    // bloque jamais les autres, qui peuvent très bien avoir déjà été
    // logguées avec succès pendant qu'une seule échouait.
    const results = await Promise.all(entries.map((e) => addFoodLog(e.params)));
    const failedIdx = results.findIndex((r) => r.error);

    setSubmitting(false);

    if (failedIdx !== -1) {
      // Retire du formulaire tout ce qui a réussi, pour qu'un nouvel essai
      // ne relogue jamais en double ce qui est déjà en base — sans ça, un
      // retry après une seule entrée en échec doublait tout le reste.
      const succeeded = new Set(
        entries.filter((_, i) => !results[i].error).map((e) => `${e.slotKey}:${e.foodId}`)
      );
      if (succeeded.size > 0) {
        setMealFoods((prev) => {
          const next: Record<string, SelectedFood[]> = {};
          for (const [slotKey, foods] of Object.entries(prev)) {
            next[slotKey] = foods.filter((sf) => !succeeded.has(`${slotKey}:${sf.food.id}`));
          }
          return next;
        });
      }
      setError(results[failedIdx].error ?? "Erreur lors du log.");
      return;
    }

    setSummary({ cal: totals.cal, prot: totals.prot, carbs: totals.carbs, fat: totals.fat });
    clearMealPhotos(today);
    setPhase("done");
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  // DONE
  if (phase === "done" && summary) {
    return (
      <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-2xl p-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-(--ep-accent)/15 border border-(--ep-accent)/30 flex items-center justify-center mx-auto mb-4">
          <Sparkles size={24} className="text-(--ep-accent)" strokeWidth={1.8} />
        </div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">{t("Journée loggée")}</p>
        <p className="text-3xl font-semibold text-(--ep-strong) mb-1">{summary.cal}{" "}{t("kcal")}</p>
        <p className="text-xs text-(--ep-muted) mb-5">
          {t("estimé sur")}{" "}{activeMealKeys.length}{" "}{t("repas ·")}{" "}{entries(mealFoods)}{" "}{t("aliment")}{entries(mealFoods) !== 1 ? "s" : ""}
        </p>
        <div className="grid grid-cols-3 gap-2 mb-5">
          {[
            { label: t("Protéines"), val: summary.prot, color: "text-blue-300" },
            { label: t("Glucides"),  val: summary.carbs, color: "text-amber-300" },
            { label: t("Lipides"),   val: summary.fat,   color: "text-rose-300" },
          ].map(({ label, val, color }) => (
            <div key={label} className="bg-(--ep-s2) border border-(--ep-line)/20 rounded-xl p-3">
              <p className="text-[11px] text-(--ep-muted) mb-0.5">{label}</p>
              <p className={`text-lg font-semibold ${color}`}>{val}g</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-(--ep-muted)">
          {t("Tu peux affiner dans l'onglet \"Aujourd'hui\" si besoin.")}
        </p>
      </div>
    );
  }

  // SUMMARY
  if (phase === "summary") {
    return (
      <div className="space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">{t("Récap")}</p>
          <h3 className="text-xl font-semibold text-(--ep-strong)">{t("Vérifie avant de logger")}</h3>
        </div>

        {activeMealKeys.map((key) => {
          const slot = ALL_SLOTS.find((s) => s.key === key)!;
          const foods = mealFoods[key] ?? [];
          if (foods.length === 0) return null;
          const slotCal = foods.reduce((s, sf) => s + calcMacros(sf.food, sf.qty).calories, 0);
          return (
            <div key={key} className="bg-(--ep-s1) border border-(--ep-line)/30 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-(--ep-strong) flex items-center gap-1.5">
                  <Glyph value={slot.emoji} /> {slot.label}
                </p>
                <p className="text-[11px] text-(--ep-muted)">{slotCal}{" "}{t("kcal")}</p>
              </div>
              <div className="space-y-1">
                {foods.map((sf) => {
                  const m = calcMacros(sf.food, sf.qty);
                  return (
                    <div key={sf.food.id} className="flex items-center justify-between">
                      <p className="text-xs text-(--ep-ink)/70 truncate flex-1">{sf.food.name}</p>
                      <p className="text-[11px] text-(--ep-muted) flex-shrink-0 ml-2">
                        {QTY_G[sf.qty]}g · {m.calories}{" "}{t("kcal")}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div className="bg-(--ep-accent)/10 border border-(--ep-accent)/25 rounded-xl p-4">
          <div className="flex gap-4">
            <div><p className="text-2xl font-semibold text-(--ep-accent)">{totals.cal}</p><p className="text-[11px] text-(--ep-muted)">{t("kcal")}</p></div>
            <div><p className="text-lg font-semibold text-blue-300">{totals.prot}g</p><p className="text-[11px] text-(--ep-muted)">{t("Prot")}</p></div>
            <div><p className="text-lg font-semibold text-amber-300">{totals.carbs}g</p><p className="text-[11px] text-(--ep-muted)">{t("Gluc")}</p></div>
            <div><p className="text-lg font-semibold text-rose-300">{totals.fat}g</p><p className="text-[11px] text-(--ep-muted)">{t("Lip")}</p></div>
          </div>
        </div>

        {error && <p className="text-xs text-red-400">{t(error)}</p>}

        <div className="flex gap-2">
          <button
            onClick={() => { setCurrentSlotIdx(activeMealKeys.length - 1); setPhase("meal"); }}
            className="flex items-center gap-1 px-4 py-2.5 border border-(--ep-line)/40 rounded-xl text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/80"
          >
            <ChevronLeft size={13} />{" "}{t("Modifier")}
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex-1 flex items-center justify-center gap-2 bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-4 py-3.5 rounded-xl disabled:opacity-40 transition-colors"
          >
            {submitting ? (
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <><Sparkles size={13} />{" "}{t("Logger ma journée")}</>
            )}
          </button>
        </div>
      </div>
    );
  }

  // SLOT SELECTION
  if (phase === "slots") {
    return (
      <div className="space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">{t("Étape 1")}</p>
          <h3 className="text-xl font-semibold text-(--ep-strong) mb-1">{t("Quels repas as-tu fait aujourd'hui ?")}</h3>
          <p className="text-xs text-(--ep-muted)">{t("Sélectionne tout ce qui s'applique.")}</p>
        </div>

        <div className="space-y-2">
          {ALL_SLOTS.map((slot) => {
            const hasPhoto = !!photos[slot.key];
            const selected = selectedSlots.includes(slot.key);
            return (
              <button
                key={slot.key}
                onClick={() => toggleSlot(slot.key)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all ${
                  selected
                    ? "bg-(--ep-accent)/12 border-(--ep-accent)/40"
                    : "bg-(--ep-s1) border-(--ep-line)/25 hover:border-(--ep-line)/50"
                }`}
              >
                <span className="text-xl flex-shrink-0"><Glyph value={slot.emoji} /></span>
                <span className="flex-1">
                  <span className={`text-sm font-semibold ${selected ? "text-(--ep-strong)" : "text-(--ep-ink)/65"}`}>
                    {slot.label}
                  </span>
                  {hasPhoto && (
                    <span className="ml-2 text-[11px] text-purple-400 font-semibold"><Glyph value="📸" /> {t("photo")}</span>
                  )}
                </span>
                {selected && <Check size={15} className="text-(--ep-accent) flex-shrink-0" strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => { setCurrentSlotIdx(0); setPhase("meal"); }}
          disabled={selectedSlots.length === 0}
          className="w-full flex items-center justify-center gap-2 bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-4 py-3.5 rounded-xl disabled:opacity-40 transition-colors"
        >
          {t("Commencer le détail")}{" "}<ChevronRight size={15} />
        </button>
      </div>
    );
  }

  // MEAL DETAIL
  if (phase === "meal" && currentSlot) {
    const photo = photos[currentSlotKey!];
    const mealProgress = `${currentSlotIdx + 1}/${activeMealKeys.length}`;

    return (
      <div className="space-y-4">
        {/* Header */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
              {t("Repas")}{" "}{mealProgress}
            </p>
            <p className="text-[11px] text-(--ep-muted)">
              {currentSelections.length > 0 ? `${currentSelections.length} aliment(s)` : ""}
            </p>
          </div>
          <h3 className="text-xl font-semibold text-(--ep-strong) flex items-center gap-2">
            <Glyph value={currentSlot.emoji} />
            {currentSlot.label}
          </h3>
        </div>

        {/* Photo reminder */}
        {photo && (
          <div className="relative rounded-xl overflow-hidden">
            <img src={photo} alt={currentSlot.label} className="w-full max-h-36 object-cover" />
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-(--ep-shade)/70 to-transparent px-3 py-2">
              <p className="text-[11px] text-(--ep-strong) font-semibold">{t("Ta photo de ce repas")}</p>
            </div>
          </div>
        )}

        {/* Selected foods */}
        {currentSelections.length > 0 && (
          <div className="bg-(--ep-s2) border border-(--ep-line)/20 rounded-xl p-3 space-y-2">
            {currentSelections.map((sf) => (
              <div key={sf.food.id} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-(--ep-strong) truncate flex-1">{sf.food.name}</p>
                  <button
                    onClick={() => toggleFood(sf.food)}
                    aria-label={`Retirer ${sf.food.name}`}
                    className="text-(--ep-muted) hover:text-red-400 ml-2 flex-shrink-0"
                  >
                    <X size={12} />
                  </button>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {(["petit", "moyen", "grand", "double"] as const).map((q) => (
                    <button
                      key={q}
                      onClick={() => setQty(sf.food.id, q)}
                      className={`text-[11px] font-semibold uppercase tracking-widest px-2 py-1 rounded-lg border transition-colors ${
                        sf.qty === q
                          ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
                          : "border-(--ep-line)/25 text-(--ep-muted) hover:border-(--ep-line)/50"
                      }`}
                    >
                      {q === "petit" ? t("Petite") : q === "moyen" ? t("Normale") : q === "grand" ? t("Grande") : t("Double")}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-(--ep-muted)">
                  ≈ {QTY_G[sf.qty]}g · {calcMacros(sf.food, sf.qty).calories}{" "}{t("kcal")}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* History suggestions */}
        {historySuggestions.length > 0 && !showSearch && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-2 flex items-center gap-1.5">
              <span>⏱</span>{" "}{t("Tes habitudes pour ce créneau")}
            </p>
            <div className="space-y-1.5">
              {historySuggestions.map((food) => {
                const selected = currentSelections.find((sf) => sf.food.id === food.id);
                return (
                  <button
                    key={food.id}
                    onClick={() => toggleFood(food)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition-all ${
                      selected
                        ? "bg-(--ep-accent)/12 border-(--ep-accent)/35"
                        : "bg-(--ep-s1) border-(--ep-line)/20 hover:border-(--ep-line)/45"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-semibold truncate ${selected ? "text-(--ep-strong)" : "text-(--ep-ink)/70"}`}>
                        {food.name}
                      </p>
                      <p className="text-[11px] text-(--ep-muted) mt-0.5">
                        {food.calories_per_100}{" "}{t("kcal/100g · P")}{" "}{food.proteins_per_100}g
                      </p>
                    </div>
                    {selected
                      ? <Check size={14} className="text-(--ep-accent) flex-shrink-0" strokeWidth={2.5} />
                      : <Plus size={13} className="text-(--ep-muted) flex-shrink-0" />
                    }
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Search */}
        {showSearch ? (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) flex-1">
                {t("Rechercher un aliment")}
              </p>
              <button onClick={() => { setShowSearch(false); setSearchQ(""); setShowCreateFood(false); }} aria-label={t("Fermer la recherche")} className="text-(--ep-muted) hover:text-(--ep-ink)/60">
                <X size={13} />
              </button>
            </div>
            <input
              ref={searchRef}
              autoFocus
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={t("Ex. riz complet, poulet…")} aria-label={t("Rechercher un aliment")}
              className="w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/50 mb-2"
            />
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {searchResults.length === 0 && searchQ.trim() && !showCreateFood && (
                <div className="py-4 text-center">
                  <p className="text-xs text-(--ep-muted) mb-2">{t("Aucun résultat pour \"")}{searchQ.trim()}{t("\"")}</p>
                  <button
                    onClick={openCreateFood}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) transition-colors"
                  >
                    <Plus size={12} />
                    {t("Créer \"")}{searchQ.trim()}{t("\" comme nouvel aliment")}
                  </button>
                </div>
              )}
              {searchResults.map((food) => {
                const selected = currentSelections.find((sf) => sf.food.id === food.id);
                return (
                  <button
                    key={food.id}
                    onClick={() => toggleFood(food)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition-all ${
                      selected ? "bg-(--ep-accent)/12 border-(--ep-accent)/35" : "bg-(--ep-s1) border-(--ep-line)/20"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-(--ep-ink)/80 truncate">{food.name}</p>
                      <p className="text-[11px] text-(--ep-muted)">{food.calories_per_100}{" "}{t("kcal/100g")}</p>
                    </div>
                    {selected
                      ? <Check size={14} className="text-(--ep-accent) flex-shrink-0" strokeWidth={2.5} />
                      : <Plus size={13} className="text-(--ep-muted) flex-shrink-0" />
                    }
                  </button>
                );
              })}
            </div>

            {showCreateFood && (
              <div className="mt-3 bg-(--ep-s2) border border-(--ep-line)/30 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
                    {t("Nouvel aliment")}
                  </p>
                  <button onClick={() => setShowCreateFood(false)} aria-label={t("Fermer")} className="text-(--ep-muted) hover:text-(--ep-ink)/60">
                    <X size={13} />
                  </button>
                </div>
                <input
                  value={createForm.name}
                  onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder={t("Nom de l'aliment")} aria-label={t("Nom de l'aliment")}
                  className="w-full bg-(--ep-s1) border border-(--ep-line)/25 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/50"
                />
                <p className="text-[11px] text-(--ep-muted)">{t("Valeurs pour 100g")}</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {([
                    { key: "calories", label: t("Kcal") },
                    { key: "proteins", label: t("Prot.") },
                    { key: "carbs", label: t("Gluc.") },
                    { key: "fats", label: t("Lip.") },
                  ] as const).map(({ key, label }) => (
                    <div key={key}>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={createForm[key]}
                        onChange={(e) => setCreateForm((f) => ({ ...f, [key]: e.target.value }))}
                        placeholder="0" aria-label="0"
                        className="w-full bg-(--ep-s1) border border-(--ep-line)/25 rounded-lg px-2 py-1.5 text-xs text-(--ep-strong) text-center placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/50"
                      />
                      <p className="text-[11px] text-(--ep-muted) text-center mt-0.5">{label}</p>
                    </div>
                  ))}
                </div>
                {createFoodError && <p className="text-[11px] text-red-400">{createFoodError}</p>}
                <button
                  onClick={handleCreateFood}
                  disabled={creatingFood}
                  className="w-full flex items-center justify-center gap-1.5 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) text-[11px] font-semibold uppercase tracking-widest py-2.5 rounded-lg transition-colors"
                >
                  {creatingFood ? t("Création…") : t("Créer et ajouter au repas")}
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={() => setShowSearch(true)}
            className="w-full flex items-center justify-center gap-2 border border-dashed border-(--ep-line)/30 hover:border-(--ep-line)/55 rounded-xl px-4 py-2.5 text-xs text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors"
          >
            <Search size={13} />
            {t("Ajouter un autre aliment")}
          </button>
        )}

        {/* Nav */}
        <div className="flex gap-2 pt-1">
          <button
            onClick={goPrevMeal}
            className="flex items-center gap-1 px-4 py-2.5 border border-(--ep-line)/30 rounded-xl text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70"
          >
            <ChevronLeft size={13} />{" "}{t("Retour")}
          </button>
          <button
            onClick={goNextMeal}
            className="flex-1 flex items-center justify-center gap-2 bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-4 py-3 rounded-xl transition-colors"
          >
            {currentSlotIdx < activeMealKeys.length - 1 ? (
              <><span>{t("Repas suivant")}</span> <ChevronRight size={15} /></>
            ) : (
              <><span>{t("Voir le récap")}</span> <ChevronRight size={15} /></>
            )}
          </button>
        </div>
      </div>
    );
  }

  return null;
}

// Helper: count total food entries
function entries(mealFoods: Record<string, SelectedFood[]>) {
  return Object.values(mealFoods).reduce((s, foods) => s + foods.length, 0);
}
