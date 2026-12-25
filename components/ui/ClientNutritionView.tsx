"use client";

// La diète : la journée (NutritionTracker), l'historique du mois, les courses.
// Tout ajout, sur n'importe quel jour, passe par la même fiche.

import { useEffect, useMemo, useState } from "react";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CalendarDays, Plus, ShoppingCart, SlidersHorizontal } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import FoodFlame from "@/components/nutrition/FoodFlame";
import FoodMonth from "@/components/nutrition/FoodMonth";
import NewFoodSheet, { type NewFood } from "@/components/diet-builder/NewFoodSheet";
import NutritionTracker from "@/components/nutrition/NutritionTracker";
import SeasonModeBadge from "@/components/ui/SeasonModeBadge";
import { useAllFoods } from "@/lib/use-all-foods";
import ShoppingList from "@/components/nutrition/ShoppingList";
import type { TrackerRecipe } from "@/components/nutrition/AddFoodSheet";
import type { Recipe } from "@/lib/recipe-labels";
import type { MealChecks } from "@/app/dashboard/client/nutrition/meal-check-actions";
import type { FoodFlame as Flame } from "@/lib/food-streak";
import type { TrainingDay } from "@/lib/diet-day";
import type { ClientIntake } from "@/utils/client-intake";
import type { CommunityRecipe } from "@/utils/community-recipes";
import type { DietMode, DietPlanWithMeals, Food, FoodLogWithFood, NutritionProfile } from "@/utils/nutrition";
import type { SavedMeal } from "@/utils/saved-meals";

type View = "today" | "history" | "courses";

export default function ClientNutritionView({ today, nutritionProfile, initialTodayLogs, historyLogs, recipes = [], dietMode, activePlan, seasonMode, isOwnPlan = false, readOnly, intake = null, savedMeals = [], createCustomFood, updatePlanMode, agendaMealTimes, usualTimes, trainingDays, planHref, lowAdherence = null, flame = null, maternity = false }: {
  today: string;
  nutritionProfile: NutritionProfile | null;
  initialTodayLogs: FoodLogWithFood[];
  historyLogs: FoodLogWithFood[];
  recipes?: CommunityRecipe[];
  dietMode: DietMode;
  activePlan: DietPlanWithMeals | null;
  seasonMode?: "off_season" | "prep" | null;
  /** Elle gère son plan elle-même (pas de coach). */
  isOwnPlan?: boolean;
  /** Aperçu « Voir comme mon client » (voir NutritionTracker.readOnly). */
  readOnly?: { checks: MealChecks };
  /** Ses allergies, son régime et ce qu'elle n'aime pas : signalés dans la recherche. */
  intake?: ClientIntake | null;
  savedMeals?: SavedMeal[];
  createCustomFood: (food: NewFood) => Promise<{ food?: Food; error?: string }>;
  /** Absent quand un coach suit le plan : lui seul en change le mode. */
  updatePlanMode?: (planId: string, mode: DietMode) => Promise<{ error?: string }>;
  /** Heures des blocs repas de l'agenda aujourd'hui (rendu serveur). */
  agendaMealTimes?: Record<string, string>;
  usualTimes?: Record<string, string>;
  /** Séances du programme par jour de semaine, pour « jour entraînement / repos ». */
  trainingDays?: TrainingDay[];
  /** Page de réglage de la diète. */
  planHref?: string;
  maternity?: boolean;
  /** Repas peu notés sur 14 jours (TrackingProfile.nutrition.lowAdherence). */
  lowAdherence?: { foodDays14: number } | null;
  flame?: Flame | null;
}) {
  const tr = useT();
  const toast = useToast();
  // ?vue=courses ou ?vue=history : lien direct depuis « Je veux... ».
  const vue = useSearchParams().get("vue");
  const [view, setView] = useState<View>(vue === "courses" || vue === "history" ? vue : "today");
  // Jour ouvert depuis l'historique.
  const [day, setDay] = useState<string | null>(null);
  const [mine, setMine] = useState<Food[]>([]);
  const [creating, setCreating] = useState<{ busy: boolean; error: string | null } | null>(null);
  const base = useAllFoods();
  const foods = useMemo(() => {
    const known = new Set(base.map((f) => f.id));
    return [...mine.filter((f) => !known.has(f.id)), ...base];
  }, [mine, base]);
  // Le livre de recettes (67 Ko) arrive après la page : il ne sert qu'à l'ajout.
  const [book, setBook] = useState<Recipe[]>([]);
  useEffect(() => { const id = setTimeout(() => { import("@/lib/recipes-data").then((m) => setBook(m.RECIPES)).catch(() => {}); }, 1500); return () => clearTimeout(id); }, []);
  // La base de l'appli d'abord, les recettes partagées ensuite.
  const trackerRecipes = useMemo<TrackerRecipe[]>(() => {
    const keep = (r: Omit<TrackerRecipe, "source">, source: TrackerRecipe["source"]): TrackerRecipe => ({ id: r.id, name: r.name, meal: r.meal, kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat, source });
    return [...book.map((r) => keep(r, "appli")), ...recipes.map((r) => keep(r, "communaute"))];
  }, [book, recipes]);
  // Enceinte, jeune maman ou relation à la nourriture signalée : on ne pousse pas vers un chiffre.
  const quiet = useQuietFood();
  const noTargets = !nutritionProfile && !quiet && !maternity;

  async function create(food: NewFood) {
    setCreating({ busy: true, error: null });
    const res = await createCustomFood(food).catch(() => ({ error: "Connexion perdue, réessaie." as string, food: undefined }));
    if (!res.food) return setCreating({ busy: false, error: res.error ?? "Erreur." });
    setMine((l) => [res.food!, ...l]);
    setCreating(null);
    toast(tr("Aliment créé"));
  }

  return (
    <div className="ep-nutri px-4 pt-5 pb-8 ep-page-medium" data-tab={view}>
      <h1 className="sr-only">{tr("Nutrition")}</h1>
      <div className="flex items-center gap-2 mb-4">
        {flame && <FoodFlame flame={flame} owner={!readOnly} />}
        <span className="flex-1" />
        {([["history", CalendarDays, "Historique"], ["courses", ShoppingCart, "Courses"]] as const).map(([id, Icon, label]) => (
          <button key={id} type="button" aria-pressed={view === id} aria-label={tr(label)} title={tr(label)} onClick={() => { setDay(null); setView(view === id ? "today" : id); }} className="ep-round-btn" data-on={view === id || undefined}><Icon size={21} aria-hidden /></button>
        ))}
        {!readOnly && <button type="button" onClick={() => setCreating({ busy: false, error: null })} aria-label={tr("Créer un aliment")} title={tr("Créer un aliment")} className="ep-round-btn"><Plus size={22} aria-hidden /></button>}
        {planHref && <Link href={planHref} aria-label={tr("Régler ma diète")} title={tr("Régler ma diète")} className="ep-round-btn"><SlidersHorizontal size={20} aria-hidden /></Link>}
      </div>
      {planHref && noTargets && view === "today" && <Link href={planHref} className="ep-btn-primary w-full mb-4">{tr("Calculer mes calories")}</Link>}
      {seasonMode && <div className="mb-3"><SeasonModeBadge mode={seasonMode} /></div>}

      {view === "today" && (
        <NutritionTracker
          key={day ?? "today"}
          startDay={day}
          today={today}
          initialLogs={initialTodayLogs}
          historyLogs={historyLogs}
          foods={foods}
          plan={activePlan}
          mode={activePlan?.mode ?? dietMode}
          profile={nutritionProfile}
          recipes={trackerRecipes}
          savedMeals={savedMeals}
          intake={intake}
          isOwnPlan={isOwnPlan}
          onChangeMode={activePlan && updatePlanMode ? (m) => updatePlanMode(activePlan.id, m) : undefined}
          createCustomFood={createCustomFood}
          readOnly={readOnly}
          agendaMealTimes={agendaMealTimes}
          usualTimes={usualTimes}
          trainingDays={trainingDays}
          lowAdherence={lowAdherence}
        />
      )}
      {view === "history" && <FoodMonth today={today} logs={historyLogs} checks={readOnly?.checks} onDay={(d) => { setDay(d); setView("today"); }} />}
      {view === "courses" && <ShoppingList plan={activePlan} today={today} logs={historyLogs} />}
      {creating && <NewFoodSheet busy={creating.busy} error={creating.error} onCreate={create} onClose={() => setCreating(null)} />}
    </div>
  );
}
