"use client";

import { eatenRows, weekHolds } from "@/lib/food-adherence";
import { useT, useLocale } from "@/components/i18n/I18nProvider";
import { intlLocale, weekLetters } from "@/lib/i18n";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { X, Check } from "lucide-react";
import DietToday, { type DayMeal, type DayMealItem, type WeekDay } from "@/components/nutrition/DietToday";
import dynamic from "next/dynamic";
import type { CookItem } from "@/components/nutrition/CookMode";
import { readCookSession, type CookSession } from "@/lib/cook-session";
import { dayAdherence, dayKindOf, usualPortion, slotAt, slotEnd, slotTime, type MealStatus, type TrainingDay } from "@/lib/diet-day";
import { readData } from "@/lib/read-client";
import { setMealCheck, type MealChecks } from "@/app/dashboard/client/nutrition/meal-check-actions";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import type { PastMeal, PlanMealOption, TrackerRecipe } from "@/components/nutrition/AddFoodSheet";
import { addDaysToDateStr as shiftDate } from "@/lib/live-time";
import { leftoverLabel, pastMeals } from "@/lib/past-meals";
import ItemSheet from "@/components/nutrition/ItemSheet";
import { notifyGateRefresh } from "@/lib/gate-events";
import { draftLog, isTempLogId, swapDrafts, withQuantity } from "@/lib/optimistic-logs";
import { buildFoodHabits, habitualGrams, usualQuantities } from "@/lib/food-habits";
import { diffPlans, planSnapshot, type PlanChange, type PlanLine } from "@/lib/plan-changes";
import {
  MEAL_SLOTS,
  addMacros,
  macrosFor,
  planItemsFor,
  planTotals,
  adaptUpcoming,
  slotLabel,
  slotRank,
  sumMacros,
  variantsFor,
  type Macros,
  type PlanItem,
  type SearchContext,
  type VariantChoice,
} from "@/lib/nutrition-engine";
import {
  addTrackerItems,
  deleteTrackerLogs,
  fillDayFromPlanAction,
  logPortion,
  updateTrackerLogs,
} from "@/app/dashboard/client/nutrition/tracker-actions";
import type { DietMode, DietPlanWithMeals, Food, FoodLogWithFood, NutritionProfile } from "@/utils/nutrition";
import type { SavedMeal } from "@/utils/saved-meals";
import type { ClientIntake } from "@/utils/client-intake";
import { buildFoodWatchContext, checkFoodWatch } from "@/lib/food-watch-keywords";
import { createSavedMeal, deleteSavedMeal } from "@/app/dashboard/client/nutrition/actions";

// Tracker nutrition (refonte demandée le 2026-09-27). Une seule surface pour
// loguer, construite autour du plan alimentaire :
// - FIXE : la journée est déjà remplie avec le plan, rien à faire. Au bilan,
//   "diète suivie" suffit.
// - FLEXIBLE : le plan sert de guide. Chaque repas non logué propose ses
//   aliments, et leurs quantités se recalculent en direct selon ce qui a déjà
//   été mangé pour tomber pile sur les macros du jour.
// - FIXE-FLEXIBLE : déjà rempli comme le fixe, mais chaque aliment se
//   remplace par un équivalent, et changer une quantité ré-équilibre tout
//   seul les repas suivants.

type Override = { foodId: string; grams: number } | { removed: true };
type SheetState =
  | { kind: "add"; slot: string; free?: boolean }
  | { kind: "log"; logId: string }
  | { kind: "suggest"; planMealId: string }
  | null;

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeLS(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

const noopSubscribe = () => () => {};
const CHECKS_KEY = "ep-meal-checks";
const LIGHT_DISMISS_KEY = "ep-nutrition-light-dismissed";

function weekOf(today: string): string[] {
  const d = new Date(`${today}T12:00:00`);
  const dow = d.getDay() === 0 ? 7 : d.getDay();
  const out: string[] = [];
  for (let i = 1; i <= 7; i++) out.push(shiftDate(today, i - dow));
  return out;
}

const logMacros = (l: FoodLogWithFood): Macros => ({ calories: l.calories ?? 0, proteins: l.proteins ?? 0, carbs: l.carbs ?? 0, fats: l.fats ?? 0 });

// Heure actuelle (HH:MM), pour savoir quels repas sont encore à venir.
function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// Regroupe par repas, dans l'ordre de la journée.
function groupBySlot(items: { slot: string; key: string; food: Food; grams: number }[]): { slot: string; items: { key: string; food: Food; grams: number }[] }[] {
  const order = [...new Set(items.map((i) => i.slot))].sort((a, b) => slotRank(a) - slotRank(b));
  return order.map((slot) => ({ slot, items: items.filter((i) => i.slot === slot).map(({ key, food, grams }) => ({ key, food, grams })) }));
}

// Ces deux écrans s'ouvrent au doigt : chargés juste après la page, pas avant.
const loadAddFood = () => import("@/components/nutrition/AddFoodSheet");
const AddFoodSheet = dynamic(loadAddFood, { ssr: false });
const CookMode = dynamic(() => import("@/components/nutrition/CookMode"), { ssr: false });

export default function NutritionTracker({
  today,
  initialLogs,
  historyLogs,
  foods: initialFoods,
  plan,
  mode: initialMode,
  profile,
  recipes,
  savedMeals,
  isOwnPlan,
  onChangeMode,
  createCustomFood,
  readOnly,
  agendaMealTimes,
  usualTimes,
  trainingDays = [],
  lowAdherence = null,
  startDay = null,
  intake = null,
}: {
  /** Jour à ouvrir d'emblée (touché dans l'historique). */
  startDay?: string | null;
  /** Allergies, régime, aliments pas aimés : signalés dans la recherche. */
  intake?: ClientIntake | null;
  /**
   * Repas peu notés ces 14 derniers jours (voir TrackingProfile.nutrition) :
   * on propose une façon plus légère de suivre au lieu de laisser la
   * personne face au journal au gramme qu'elle ne tient plus.
   */
  lowAdherence?: { foodDays14: number } | null;
  /** Heures des blocs repas de l'agenda pour aujourd'hui, lues au rendu serveur. */
  agendaMealTimes?: Record<string, string>;
  /** Heures habituelles dans sa journée. */
  usualTimes?: Record<string, string>;
  /** Séances du programme par jour de semaine (jour entraînement ou repos). */
  trainingDays?: TrainingDay[];
  /**
   * Aperçu « Voir comme mon client » : cases « mangé » du client lues côté
   * serveur, et aucune lecture/écriture propre à la personne connectée
   * (pas de remplissage automatique de la journée, pas de cases relues pour
   * le compte connecté, rien gardé sur l'appareil du coach).
   */
  readOnly?: { checks: MealChecks };
  today: string;
  initialLogs: FoodLogWithFood[];
  historyLogs: FoodLogWithFood[];
  foods: Food[];
  plan: DietPlanWithMeals | null;
  mode: DietMode;
  profile: NutritionProfile | null;
  recipes: TrackerRecipe[];
  savedMeals: SavedMeal[];
  isOwnPlan: boolean;
  onChangeMode?: (mode: DietMode) => Promise<{ error?: string }>;
  createCustomFood: (params: {
    name: string;
    category: string;
    calories_per_100: number;
    proteins_per_100: number;
    carbs_per_100: number;
    fats_per_100: number;
    fibers_per_100: number;
  }) => Promise<{ food?: Food; error?: string }>;
}) {
  const tr = useT();
  const locale = useLocale();
  useEffect(() => { const id = setTimeout(loadAddFood, 1200); return () => clearTimeout(id); }, []);
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  // ?jour=AAAA-MM-JJ : ouvert depuis le bilan d'un jour passé.
  const searchParams = useSearchParams();
  const jour = startDay ?? searchParams.get("jour");
  // ?repas=lunch : ouvert depuis un bloc repas de l'agenda ; ?meal=lunch :
  // ouvert depuis un rappel de repas (cron meal-reminders).
  const repas = searchParams.get("repas") ?? searchParams.get("meal");
  const startDate = jour && /^\d{4}-\d{2}-\d{2}$/.test(jour) && jour <= today && jour >= shiftDate(today, -30) ? jour : today;
  const [date, setDate] = useState(startDate);
  const [mode, setMode] = useState<DietMode>(plan ? initialMode : "flexible");
  // Aliments ajoutés ici, puis la base : un aliment créé ailleurs dans la page arrive tout de suite.
  const [ownFoods, setFoods] = useState<Food[]>([]);
  const foods = useMemo(() => {
    const seen = new Set<string>();
    return [...ownFoods, ...initialFoods].filter((f) => !seen.has(f.id) && seen.add(f.id));
  }, [ownFoods, initialFoods]);
  const [logsByDate, setLogsByDate] = useState<Record<string, FoodLogWithFood[]>>(() => {
    const map: Record<string, FoodLogWithFood[]> = {};
    for (const l of historyLogs) (map[l.logged_at] ??= []).push(l);
    map[today] = initialLogs;
    return map;
  });
  const planKey = plan?.id ?? "none";
  // Préférences par jour gardées sur l'appareil : option choisie par repas,
  // remplacements prévus en flexible. Lues au premier rendu, le tracker ne
  // s'affiche qu'une fois monté (voir `mounted` plus bas), donc aucun écart
  // avec le rendu serveur.
  const [choices, setChoices] = useState<Record<string, VariantChoice>>(() => ({ [startDate]: readLS(`ep-variants:${planKey}:${startDate}`, {}) }));
  const [overrides, setOverrides] = useState<Record<string, Record<string, Override>>>(() => ({ [startDate]: readLS(`ep-flex:${planKey}:${startDate}`, {}) }));
  // ?noter=1 : « Qu'est-ce que t'as mangé ? » touché sur l'accueil.
  const [sheet, setSheet] = useState<SheetState>(() =>
    typeof window !== "undefined" && !readOnly && searchParams.get("noter") === "1" ? { kind: "add", slot: slotAt(nowHHMM(), { ...usualTimes, ...agendaMealTimes }), free: true } : null
  );
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("noter")) return;
    url.searchParams.delete("noter");
    window.history.replaceState(window.history.state, "", url);
  }, []);
  // Enregistrement optimiste : plus aucun bouton n'est bloqué pendant une sauvegarde.
  const busy = false;
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const [notice, setNotice] = useState<string | null>(null);
  const [loadingDay, setLoadingDay] = useState(false);

  // Cases « mangé » (2026-10-14) : gardées sur l'appareil pour un affichage
  // immédiat, puis relues en base (table meal_checks, voir
  // meal-check-actions.ts) qui fait foi dès qu'elle existe.
  const [checks, setChecks] = useState<MealChecks>(() => readOnly?.checks ?? readLS(CHECKS_KEY, {}));
  const [cook, setCook] = useState<{ slot: string; initial: CookSession | null } | null>(() => {
    const s = typeof window === "undefined" || readOnly ? null : readCookSession(today);
    return s ? { slot: s.slot, initial: s } : null;
  });
  const [replaceTarget, setReplaceTarget] = useState<{ slot: string; key: string } | null>(null);

  // « Ce qui change dans ton plan » : la cliente voit ce que son coach a
  // modifié depuis sa dernière visite (pas pour son propre plan).
  const snapKey = plan && !isOwnPlan && !readOnly ? `ep-plan-snap:${plan.id}` : null;
  const [planChanges, setPlanChanges] = useState<PlanChange[]>(() => {
    if (!snapKey || !plan) return [];
    const prev = readLS<PlanLine[] | null>(snapKey, null);
    return prev ? diffPlans(prev, planSnapshot(plan.diet_plan_meals)) : [];
  });
  useEffect(() => {
    if (!snapKey || !plan) return;
    if (readLS<PlanLine[] | null>(snapKey, null) === null) writeLS(snapKey, planSnapshot(plan.diet_plan_meals));
  }, [snapKey, plan]);
  function dismissPlanChanges() {
    if (snapKey && plan) writeLS(snapKey, planSnapshot(plan.diet_plan_meals));
    setPlanChanges([]);
  }

  const watch = useMemo(() => buildFoodWatchContext(intake), [intake]);
  // Mes repas : gardés d'un tap depuis un repas noté, relogués d'un tap.
  const [forgotten, setForgotten] = useState<string[]>([]);
  const saved = useMemo(() => savedMeals.filter((m) => !forgotten.includes(m.id)), [savedMeals, forgotten]);
  async function saveMeal(slot: string, items: DayMealItem[]) {
    const names = items.map((i) => i.food.name.replace(/\s*\(.*\)$/, ""));
    const res = await createSavedMeal(names.length > 2 ? `${names.slice(0, 2).join(", ")}…` : names.join(" et "), items.map((i) => ({ foodId: i.food.id, quantityG: i.grams }))).catch(() => ({ error: "Connexion perdue, réessaie." as string, id: undefined }));
    if (res.error) return toast(tr(res.error), { error: true });
    const made = res.id;
    toast(tr("Gardé dans tes repas"), made ? { actionLabel: tr("Annuler"), onAction: () => void deleteSavedMeal(made) } : undefined);
  }
  function forgetMeal(meal: SavedMeal) {
    setForgotten((l) => [...l, meal.id]);
    const gone = deleteSavedMeal(meal.id).catch(() => ({ error: "Connexion perdue, réessaie." }));
    void gone.then((res) => {
      if (!res.error) return;
      setForgotten((l) => l.filter((id) => id !== meal.id));
      toast(tr(res.error), { error: true });
    });
    toast(tr("Repas retiré"), { actionLabel: tr("Annuler"), onAction: () => void gone.then(() => createSavedMeal(meal.name, meal.saved_meal_items.map((i) => ({ foodId: i.food_id, quantityG: i.quantity_g })))) });
  }

  const choice = useMemo(() => choices[date] ?? {}, [choices, date]);
  const dayOverrides = useMemo(() => overrides[date] ?? {}, [overrides, date]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  const logs = useMemo(() => logsByDate[date] ?? [], [logsByDate, date]);
  const setDayLogs = useCallback((d: string, fn: (prev: FoodLogWithFood[]) => FoodLogWithFood[]) => {
    setLogsByDate((prev) => ({ ...prev, [d]: fn(prev[d] ?? []) }));
  }, []);

  // Changer de jour : préférences de ce jour, et son journal s'il n'est pas
  // déjà chargé (au-delà des 30 derniers jours, ou jour vide).
  function goTo(d: string) {
    const from = date;
    setDate(d);
    setError(null);
    setChoices((prev) => (prev[d] ? prev : { ...prev, [d]: readLS(`ep-variants:${planKey}:${d}`, {}) }));
    setOverrides((prev) => (prev[d] ? prev : { ...prev, [d]: readLS(`ep-flex:${planKey}:${d}`, {}) }));
    if (logsByDate[d]) return;
    // Aperçu coach : le journal du client est déjà chargé (30 jours), une
    // lecture ici serait celle du compte connecté, jamais celle du client.
    if (readOnly) {
      setLogsByDate((prev) => ({ ...prev, [d]: [] }));
      return;
    }
    setLoadingDay(true);
    // Jour en erreur jamais affiché ni mis en cache comme « vide » : sinon
    // la journée apparaissait sans ses repas, sans moyen de recharger, et
    // « Remplir avec mon plan » y ajoutait des doublons. On reste sur le jour
    // d'avant avec le message d'erreur ; retaper le jour relance le
    // chargement. Réseau coupé : le chargement ne reste plus bloqué.
    const fail = (message: string) => {
      setLoadingDay(false);
      setDate((cur) => (cur === d ? from : cur));
      setError(message);
    };
    readData<{ logs: FoodLogWithFood[]; error?: string }>("day", { date: d })
      .then((res) => {
        if (res.error) return fail(res.error);
        setLoadingDay(false);
        setLogsByDate((prev) => (prev[d] ? prev : { ...prev, [d]: res.logs }));
      })
      .catch(() => fail("Connexion perdue, réessaie."));
  }

  // ── Plan du jour ───────────────────────────────────────────────────────
  const mealClock = useMemo(() => ({ ...usualTimes, ...agendaMealTimes }), [usualTimes, agendaMealTimes]);
  const planItems = useMemo(() => planItemsFor(plan, date, choice), [plan, date, choice]);
  const planTarget = useMemo(() => planTotals(planItems), [planItems]);
  const hasPlanToday = planItems.length > 0;
  const born = plan ? new Date(plan.created_at) : null;
  const planSince = born && born.toDateString() === new Date().toDateString() ? `${String(born.getHours()).padStart(2, "0")}:${String(born.getMinutes()).padStart(2, "0")}` : null;
  const target: Macros = hasPlanToday
    ? planTarget
    : {
        calories: profile?.calories_target ?? 0,
        proteins: profile?.proteins_target ?? 0,
        carbs: profile?.carbs_target ?? 0,
        fats: profile?.fats_target ?? 0,
      };
  const consumed = useMemo(() => sumMacros(logs.map(logMacros)), [logs]);
  const slotsWithLogs = useMemo(() => new Set(logs.map((l) => l.meal_slot ?? "")), [logs]);
  const isFixedLike = mode === "fixed" || mode === "fixed_flexible";

  // Remplissage automatique du jour en fixe / fixe-flexible (une seule fois
  // par jour et par appareil, et seulement si la journée est vide : un repas
  // retiré exprès ne revient jamais tout seul).
  const prefillTried = useRef<Set<string>>(new Set());
  const [prefilledToday, setPrefilledToday] = useState(() => readLS(`ep-prefilled:${planKey}:${today}`, false));
  useEffect(() => {
    if (readOnly || !plan || !isFixedLike || date !== today || !logsByDate[date] || logs.length > 0) return;
    const flag = `ep-prefilled:${planKey}:${date}`;
    if (prefillTried.current.has(flag) || readLS(flag, false)) return;
    prefillTried.current.add(flag);
    writeLS(flag, true);
    fillDayFromPlanAction(date, { onlyIfEmpty: true, choice }).then((res) => {
      setPrefilledToday(true);
      if (res.inserted.length > 0) {
        setDayLogs(date, (prev) => [...prev, ...res.inserted]);
        setNotice("Ta journée est remplie avec ton plan.");
        notifyGateRefresh();
      }
    });
  }, [readOnly, plan, isFixedLike, date, today, logs.length, logsByDate, planKey, choice, setDayLogs]);

  // ── Flexible : suggestions du plan, ré-équilibrées en direct ──────────
  const foodById = useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods]);
  const suggestions = useMemo(() => {
    if (mode !== "flexible" || !hasPlanToday) return [] as (PlanItem & { planGrams: number; adjusted: boolean; overridden: boolean })[];
    const open = planItems.filter((i) => !slotsWithLogs.has(i.slot));
    const pinned: (PlanItem & { planGrams: number; overridden: boolean })[] = [];
    const free: PlanItem[] = [];
    for (const i of open) {
      const o = dayOverrides[i.planMealId];
      if (o && "removed" in o) continue;
      if (o && "foodId" in o) {
        const f = foodById.get(o.foodId);
        if (f) {
          pinned.push({ ...i, food: f, grams: o.grams, planGrams: i.grams, overridden: true });
          continue;
        }
      }
      free.push(i);
    }
    const locked = addMacros(consumed, sumMacros(pinned.map((p) => macrosFor(p.food, p.grams))));
    // Seuls les repas encore à venir s'adaptent, et seulement si l'écart du
    // jour est réel (pas pour une banane en plus), en commençant par le
    // prochain repas (voir adaptUpcoming).
    const hhmm = nowHHMM();
    const upcomingFree = date === today ? free.filter((i) => hhmm < slotEnd(i.slot, mealClock)) : free;
    const passedFree = free.filter((i) => !upcomingFree.includes(i));
    const lockedAll = addMacros(locked, sumMacros(passedFree.map((i) => macrosFor(i.food, i.grams))));
    const res = adaptUpcoming(groupBySlot(upcomingFree.map((i) => ({ slot: i.slot, key: i.planMealId, food: i.food, grams: i.grams }))), lockedAll, planTarget);
    const adjusted = free.map((i) => {
      const g = res.get(i.planMealId) ?? i.grams;
      return { ...i, grams: g, planGrams: i.grams, adjusted: g !== i.grams, overridden: false };
    });
    return [...pinned.map((p) => ({ ...p, adjusted: false })), ...adjusted].sort((a, b) => slotRank(a.slot) - slotRank(b.slot));
  }, [mode, hasPlanToday, planItems, slotsWithLogs, dayOverrides, foodById, consumed, planTarget, date, today]);

  // ── Contexte de recherche : plan, récents, habitudes ──────────────────
  const ctxBase = useMemo(() => {
    const all = Object.values(logsByDate)
      .flat()
      .sort((a, b) => (a.logged_at < b.logged_at ? 1 : -1));
    const recentIds: string[] = [];
    const counts = new Map<string, number>();
    const lastQty = new Map<string, number>();
    for (const l of all) {
      if (!l.food_id) continue;
      if (!recentIds.includes(l.food_id) && recentIds.length < 25) recentIds.push(l.food_id);
      counts.set(l.food_id, (counts.get(l.food_id) ?? 0) + 1);
      if (!lastQty.has(l.food_id)) lastQty.set(l.food_id, Number(l.quantity_g));
    }
    const planIds = new Set((plan?.diet_plan_meals ?? []).map((m) => m.food_id));
    // Quantités habituelles, repas par repas (s'affinent à chaque aliment noté).
    const habits = buildFoodHabits(all.filter((l) => !isTempLogId(l.id)));
    return { recentIds, counts, lastQty, planIds, habits };
  }, [logsByDate, plan]);

  const ctxFor = useCallback(
    (slot: string | null): SearchContext => ({
      planIds: ctxBase.planIds,
      slotPlanIds: slot ? new Set(planItems.filter((i) => i.slot === slot).map((i) => i.food.id)) : undefined,
      recentIds: ctxBase.recentIds,
      counts: ctxBase.counts,
      slotCounts: slot ? new Map([...ctxBase.habits.bySlot].map(([id, m]) => [id, m.get(slot)?.length ?? 0])) : undefined,
      slot: slot ?? undefined,
    }),
    [ctxBase, planItems]
  );

  // Food absent de la liste (aliment perso créé ailleurs) : on le garde.
  const rememberFoods = useCallback((list: FoodLogWithFood[]) => {
    const extra = list.map((l) => l.foods).filter((f): f is Food => !!f);
    if (extra.length === 0) return;
    setFoods((prev) => {
      const ids = new Set(prev.map((f) => f.id));
      const add = extra.filter((f) => !ids.has(f.id));
      return add.length ? [...add, ...prev] : prev;
    });
  }, []);

  // ── Ré-équilibrage fixe-flexible (aujourd'hui seulement) ──────────────
  async function rebalanceAfter(slot: string, dayLogs: FoodLogWithFood[]) {
    if (mode !== "fixed_flexible" || date !== today || !hasPlanToday) return;
    // Repas suivants ET pas encore passés à l'heure qu'il est : un repas du
    // matin n'est jamais retouché à 17 h, et le plan de base ne bouge jamais.
    const hhmm = nowHHMM();
    const later = dayLogs.filter((l) => slotRank(l.meal_slot ?? "") > slotRank(slot) && hhmm < slotEnd(l.meal_slot ?? "", mealClock) && l.diet_plan_meal_id && l.food_id && l.foods);
    if (later.length === 0) return;
    const laterIds = new Set(later.map((l) => l.id));
    const locked = sumMacros(dayLogs.filter((l) => !laterIds.has(l.id)).map(logMacros));
    const res = adaptUpcoming(groupBySlot(later.map((l) => ({ slot: l.meal_slot ?? "", key: l.id, food: l.foods!, grams: Number(l.quantity_g) }))), locked, planTarget);
    const changes = later.filter((l) => res.has(l.id) && res.get(l.id) !== Number(l.quantity_g) && (res.get(l.id) ?? 0) > 0).map((l) => ({ id: l.id, quantityG: res.get(l.id)! }));
    if (changes.length === 0) return;
    const out = await updateTrackerLogs(changes);
    if (out.error) return setError(out.error);
    const byId = new Map(out.logs.map((l) => [l.id, l]));
    setDayLogs(date, (prev) => prev.map((l) => byId.get(l.id) ?? l));
    setNotice(`Journée ré-équilibrée : ${changes.length} aliment${changes.length > 1 ? "s" : ""} ajusté${changes.length > 1 ? "s" : ""} dans les repas suivants.`);
  }

  // ── Actions ────────────────────────────────────────────────────────────
  // Enregistrement optimiste (2026-12-15) : l'écran change tout de suite,
  // la base suit en arrière-plan, et seule une erreur se voit (l'état
  // d'avant revient avec un message). Plus aucun bouton bloqué sur « ... ».
  // Une ligne encore en brouillon (id tmp-) qu'on modifie ou supprime
  // attend d'abord son vrai id.
  const pendingIds = useRef(new Map<string, Promise<string | null>>());

  async function realId(id: string): Promise<string | null> {
    if (!isTempLogId(id)) return id;
    return (await pendingIds.current.get(id)) ?? null;
  }

  // keepOpen (C82, 01/12) : l'ajout d'un aliment seul garde le panneau ouvert
  // pour enchaîner le suivant ; un repas entier (plan, repas type, hier) le ferme.
  async function addFoods(slot: string, items: { food: Food; grams: number; planMealId?: string | null }[], keepOpen = false): Promise<boolean> {
    if (items.length === 0) return true;
    const d = date;
    const drafts = items.map((i) => draftLog({ food: i.food, grams: i.grams, slot, date: d, planMealId: i.planMealId ?? null }));
    const draftIds = drafts.map((x) => x.id);
    setError(null);
    setDayLogs(d, (prev) => [...prev, ...drafts]);
    if (!keepOpen) setSheet(null);
    const job = addTrackerItems(items.map((i) => ({ foodId: i.food.id, quantityG: i.grams, planMealId: i.planMealId ?? null })), slot, d)
      .catch(() => ({ error: "Connexion perdue, réessaie.", logs: [] as FoodLogWithFood[] }));
    draftIds.forEach((id, k) => pendingIds.current.set(id, job.then((r) => (r.error ? null : r.logs[k]?.id ?? null))));
    const res = await job;
    draftIds.forEach((id) => pendingIds.current.delete(id));
    if (res.error) {
      setDayLogs(d, (prev) => prev.filter((l) => !draftIds.includes(l.id)));
      setError(res.error);
      return false;
    }
    rememberFoods(res.logs);
    setDayLogs(d, (prev) => swapDrafts(prev, draftIds, res.logs));
    notifyGateRefresh();
    await rebalanceAfter(slot, [...logs, ...res.logs]);
    return true;
  }

  async function addPortion(slot: string, input: Parameters<typeof logPortion>[0]) {
    // La portion crée son aliment côté serveur : le panneau se ferme tout de
    // suite et la ligne apparaît dès la réponse.
    const d = date;
    setSheet(null);
    setError(null);
    const res = await logPortion(input, slot, d).catch(() => ({ error: "Connexion perdue, réessaie.", logs: [] as FoodLogWithFood[] }));
    if (res.error) return setError(res.error);
    rememberFoods(res.logs);
    setDayLogs(d, (prev) => [...prev, ...res.logs]);
    notifyGateRefresh();
    await rebalanceAfter(slot, [...logs, ...res.logs]);
  }

  async function saveLog(log: FoodLogWithFood, next: { food: Food; grams: number }) {
    const d = date;
    const before = log;
    const optimistic = withQuantity(log, next.food, next.grams);
    const nextLogs = logs.map((l) => (l.id === log.id ? optimistic : l));
    setError(null);
    setDayLogs(d, (prev) => prev.map((l) => (l.id === log.id ? optimistic : l)));
    setSheet(null);
    const id = await realId(log.id);
    if (!id) return;
    const res = await updateTrackerLogs([{ id, foodId: next.food.id, quantityG: next.grams }]).catch(() => ({ error: "Connexion perdue, réessaie.", logs: [] as FoodLogWithFood[] }));
    if (res.error) {
      setDayLogs(d, (prev) => prev.map((l) => (l.id === log.id || l.id === id ? before : l)));
      return setError(res.error);
    }
    const updated = res.logs[0];
    if (updated) setDayLogs(d, (prev) => prev.map((l) => (l.id === log.id || l.id === id ? updated : l)));
    await rebalanceAfter(log.meal_slot ?? "", nextLogs);
  }

  async function removeLog(log: FoodLogWithFood) {
    const d = date;
    const index = logs.findIndex((l) => l.id === log.id);
    const nextLogs = logs.filter((l) => l.id !== log.id);
    setError(null);
    setDayLogs(d, (prev) => prev.filter((l) => l.id !== log.id));
    setSheet(null);
    const id = await realId(log.id);
    if (!id) return;
    const res = await deleteTrackerLogs([id]).catch(() => ({ error: "Connexion perdue, réessaie." }));
    if (res.error) {
      setDayLogs(d, (prev) => {
        const copy = prev.filter((l) => l.id !== id);
        copy.splice(Math.min(Math.max(index, 0), copy.length), 0, log);
        return copy;
      });
      return setError(res.error);
    }
    setDayLogs(d, (prev) => prev.filter((l) => l.id !== id));
    notifyGateRefresh();
    await rebalanceAfter(log.meal_slot ?? "", nextLogs);
  }

  async function fillSlots(slots?: string[], useChoice: VariantChoice = choice) {
    // Optimiste : les aliments du plan s'affichent tout de suite.
    const d = date;
    const items = planItemsFor(plan, d, useChoice).filter((i) => !slots || slots.includes(i.slot));
    const drafts = items.map((i) => draftLog({ food: i.food, grams: i.grams, slot: i.slot, date: d, planMealId: i.planMealId }));
    const draftIds = drafts.map((x) => x.id);
    setError(null);
    if (drafts.length) setDayLogs(d, (prev) => [...prev, ...drafts]);
    const res = await fillDayFromPlanAction(d, { onlyIfEmpty: false, choice: useChoice, slots }).catch(() => ({ error: "Connexion perdue, réessaie.", inserted: [] as FoodLogWithFood[] }));
    if (res.error) {
      setDayLogs(d, (prev) => prev.filter((l) => !draftIds.includes(l.id)));
      return setError(res.error);
    }
    setDayLogs(d, (prev) => swapDrafts(prev, draftIds, res.inserted));
    notifyGateRefresh();
    if (res.inserted.length > 0 && !slots) setNotice("Journée remplie avec ton plan.");
  }

  async function eatSuggestions(slot: string) {
    const items = suggestions.filter((s) => s.slot === slot && s.grams > 0);
    if (items.length === 0) return;
    await addFoods(slot, items.map((s) => ({ food: s.food, grams: s.grams, planMealId: s.planMealId })));
    // Les remplacements prévus de ce repas sont consommés.
    const o = { ...dayOverrides };
    for (const s of items) delete o[s.planMealId];
    setOverrides((prev) => ({ ...prev, [date]: o }));
    writeLS(`ep-flex:${planKey}:${date}`, o);
  }

  function setOverride(planMealId: string, value: Override | null) {
    const o = { ...dayOverrides };
    if (value) o[planMealId] = value;
    else delete o[planMealId];
    setOverrides((prev) => ({ ...prev, [date]: o }));
    writeLS(`ep-flex:${planKey}:${date}`, o);
    setSheet(null);
  }

  async function chooseVariant(slot: string, variant: number) {
    const nextChoice = { ...choice, [slot]: variant };
    setChoices((prev) => ({ ...prev, [date]: nextChoice }));
    writeLS(`ep-variants:${planKey}:${date}`, nextChoice);
    if (!isFixedLike) return;
    // Fixe : on remplace le repas logué par l'autre option du plan.
    // Optimiste : l'ancienne option disparaît et la nouvelle s'affiche ensemble.
    await Promise.all([clearSlotLogs(slot, false), fillSlots([slot], nextChoice)]);
  }

  async function changeMode(next: DietMode) {
    if (!onChangeMode || next === mode) return;
    const prev = mode;
    setMode(next);
    const res = await onChangeMode(next);
    if (res.error) {
      setMode(prev);
      setError(res.error);
      return;
    }
    // En passant au suivi libre, les repas pré-remplis et pas cochés
    // d'aujourd'hui s'en vont : seul ce qui est vraiment mangé doit compter.
    if (next === "flexible" && date === today) {
      await Promise.all(planSlots.filter((slot) => !checks[today]?.[slot]).map((slot) => clearSlotLogs(slot, true)));
    }
  }

  /** Change de façon de suivre, avec retour possible, et ne repropose rien pendant 14 jours. */
  async function simplify(next: DietMode) {
    const prev = mode;
    writeLS(LIGHT_DISMISS_KEY, today);
    setLightDismissedAt(today);
    await changeMode(next);
    const removed = next === "flexible" ? planSlots.filter((slot) => !checks[today]?.[slot]) : [];
    // Repris ici plutôt que par changeMode : celui de ce rendu croit encore être dans l'ancien mode.
    const undo = async () => {
      setMode(prev);
      writeLS(LIGHT_DISMISS_KEY, null);
      setLightDismissedAt(null);
      const res = await onChangeMode?.(prev);
      if (res?.error) return setError(res.error);
      if (removed.length) await fillSlots(removed);
    };
    toast(tr(next === "flexible" ? "C'est réglé. Note ce que tu manges, ton plan reste là en idée." : "C'est réglé. Coche juste tes repas."), { onAction: () => void undo() });
  }

  // ── Ma diète du jour : cases « mangé », écarts, semaine (2026-10-14) ───
  // La semaine affichée est celle du jour choisi (arrivée depuis le bilan
  // d'un jour passé, ou flèches de semaine), pas toujours la semaine en cours.
  const weekStart = weekOf(date)[0];
  const weekDates = useMemo(() => weekOf(weekStart), [weekStart]);

  useEffect(() => {
    if (readOnly) return;
    let alive = true;
    const from = [weekDates[0], shiftDate(today, -13)].sort()[0];
    readData<{ checks: MealChecks; local?: boolean }>("checks", { from, to: today })
      .then((res) => {
        if (!alive || res.local) return;
        setChecks((prev) => {
          const next: MealChecks = {};
          for (const [d, v] of Object.entries(prev)) if (d < from || d > today) next[d] = v;
          return { ...next, ...res.checks };
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [readOnly, today, weekDates]);

  // Heures des repas posées dans l'agenda (2026-10-20) : la diète affiche le
  // même « quand » que l'agenda, sinon ses heures habituelles. Aujourd'hui,
  // elles arrivent déjà avec la page (rendu serveur) ; les autres jours sont
  // lus à la demande. Aperçu coach : jamais de lecture, ce serait l'agenda du
  // coach connecté et pas celui du client.
  const [agendaTimes, setAgendaTimes] = useState<Record<string, Record<string, string>>>(() => (agendaMealTimes ? { [today]: agendaMealTimes } : {}));
  useEffect(() => {
    if (agendaTimes[date] || readOnly) return;
    let alive = true;
    readData<Record<string, string>>("mealTimes", { date })
      .then((times) => {
        if (alive) setAgendaTimes((prev) => ({ ...prev, [date]: times }));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [date, agendaTimes, readOnly]);

  useEffect(() => {
    if (readOnly) return;
    const min = shiftDate(today, -21);
    const pruned: MealChecks = {};
    for (const [d, v] of Object.entries(checks)) if (d >= min) pruned[d] = v;
    writeLS(CHECKS_KEY, pruned);
  }, [readOnly, checks, today]);

  /** Statut de chaque repas d'un jour : case cochée, sinon « mangé » si le repas est noté en flexible. */
  const statusFor = useCallback(
    (d: string, dayLogs: FoodLogWithFood[]): Record<string, MealStatus | undefined> => {
      const out: Record<string, MealStatus | undefined> = { ...(checks[d] ?? {}) };
      if (mode === "flexible") for (const l of dayLogs) out[l.meal_slot ?? "breakfast"] ??= "mange";
      return out;
    },
    [checks, mode]
  );

  const planSlots = useMemo(() => [...new Set(planItems.map((i) => i.slot))].sort((a, b) => slotRank(a) - slotRank(b)), [planItems]);
  const dayStatus = useMemo(() => statusFor(date, logs), [statusFor, date, logs]);

  const displayItems = useCallback(
    (slot: string): (CookItem & DayMealItem)[] => {
      const slotLogs = logs.filter((l) => (l.meal_slot ?? "breakfast") === slot && l.foods);
      const noteOf = (id: string | null | undefined) => (id ? plan?.diet_plan_meals.find((m) => m.id === id)?.notes ?? null : null);
      if (slotLogs.length) return slotLogs.map((l) => ({ key: `log:${l.id}`, food: l.foods!, grams: Number(l.quantity_g), logId: l.id, planMealId: l.diet_plan_meal_id ?? undefined, note: noteOf(l.diet_plan_meal_id) }));
      if (mode === "flexible") {
        const sug = suggestions.filter((x) => x.slot === slot && x.grams > 0);
        if (sug.length)
          return sug.map((x) => ({ key: `plan:${x.planMealId}`, food: x.food, grams: x.grams, planMealId: x.planMealId, note: noteOf(x.planMealId), planGrams: x.planGrams, adjusted: x.adjusted, overridden: x.overridden }));
      }
      return planItems.filter((i) => i.slot === slot).map((i) => ({ key: `plan:${i.planMealId}`, food: i.food, grams: i.grams, planMealId: i.planMealId, note: noteOf(i.planMealId) }));
    },
    [logs, mode, suggestions, planItems, plan]
  );

  // Repas affichés : ceux du plan, ceux notés hors plan, et ceux ajoutés à la
  // main ; sans plan ni rien de noté, les 4 repas classiques pour démarrer.
  const slotKeys = useMemo(() => {
    const keys = new Set<string>([...planItems.map((i) => i.slot), ...logs.map((l) => l.meal_slot ?? "breakfast")]);
    if (keys.size === 0) ["breakfast", "lunch", "afternoon", "dinner"].forEach((k) => keys.add(k));
    return [...keys].sort((a, b) => slotRank(a) - slotRank(b));
  }, [planItems, logs]);
  const [extraSlots, setExtraSlots] = useState<string[]>([]);
  const shownSlots = useMemo(() => [...new Set([...slotKeys, ...extraSlots])].sort((a, b) => slotRank(a) - slotRank(b)), [slotKeys, extraSlots]);
  const otherSlots = MEAL_SLOTS.filter((s) => !shownSlots.includes(s.key));

  const canRestoreBase = isFixedLike && !readOnly && (date !== today || prefilledToday);
  const dayMeals: DayMeal[] = useMemo(
    () =>
      shownSlots.map((slot) => {
        const planned = planSlots.includes(slot);
        const items = displayItems(slot);
        const hasLogs = logs.some((l) => (l.meal_slot ?? "breakfast") === slot);
        const agenda = agendaTimes[date]?.[slot];
        const variants = variantsFor(plan, date, slot);
        return {
          slot,
          label: tr(slotLabel(slot)),
          time: agenda ?? usualTimes?.[slot] ?? slotTime(slot),
          fromAgenda: !!agenda,
          items,
          macros: sumMacros(items.map((i) => macrosFor(i.food, i.grams))),
          planned,
          variants: variants.length > 1 && (mode === "flexible" ? !hasLogs : true) ? variants : undefined,
          variant: choice[slot] ?? 1,
          canRestore: canRestoreBase && planned && !hasLogs,
          editable: (i: DayMealItem) => !!i.logId || (mode === "flexible" && !!i.planMealId),
        };
      }),
    [shownSlots, planSlots, displayItems, logs, agendaTimes, date, plan, mode, choice, canRestoreBase]
  );

  // Statut affiché : un repas noté hors plan compte comme mangé.
  const viewStatus = useMemo(() => {
    const out = { ...dayStatus };
    for (const l of logs) {
      const slot = l.meal_slot ?? "breakfast";
      if (!planSlots.includes(slot)) out[slot] ??= "mange";
    }
    return out;
  }, [dayStatus, logs, planSlots]);

  // Mangé contre prévu : la journée fixe est pré-remplie dès le matin, seuls
  // les repas cochés (ou notés hors plan) comptent comme mangés aujourd'hui ;
  // le reste du plan pas encore coché s'affiche en « encore prévu ». Un jour
  // passé compte tout ce qui est noté.
  const { eaten, toCome } = useMemo(() => {
    if (date !== today || !hasPlanToday) return { eaten: consumed, toCome: sumMacros([]) };
    const eatenLogs = logs.filter((l) => {
      const slot = l.meal_slot ?? "breakfast";
      const st = dayStatus[slot];
      return !planSlots.includes(slot) || (!!st && st !== "saute");
    });
    const open = dayMeals.filter((m) => m.planned && !dayStatus[m.slot]);
    return { eaten: sumMacros(eatenLogs.map(logMacros)), toCome: sumMacros(open.map((m) => m.macros)) };
  }, [date, today, hasPlanToday, consumed, logs, dayStatus, planSlots, dayMeals]);

  // Jour entraînement / repos, seulement quand la diète change selon le jour.
  const dayKind = useMemo(() => dayKindOf(plan, date, trainingDays, choice), [plan, date, trainingDays, choice]);
  const nextKind = useMemo(() => (date === today ? dayKindOf(plan, shiftDate(today, 1), trainingDays) : null), [plan, date, today, trainingDays]);

  const minDate = shiftDate(today, -30);
  const week: WeekDay[] = useMemo(
    () =>
      weekDates.map((d, i) => {
        const future = d > today;
        const kind = dayKindOf(plan, d, trainingDays)?.kind ?? null;
        const base = { date: d, letter: weekLetters(locale)[i], isToday: d === today, isSelected: d === date, future, disabled: d < minDate, kind };
        if (future || !plan) return { ...base, pct: null, basis: null };
        const items = planItemsFor(plan, d, choices[d] ?? readLS(`ep-variants:${planKey}:${d}`, {}));
        const slots = [...new Set(items.map((x) => x.slot))];
        const dayLogs = logsByDate[d] ?? [];
        const a = dayAdherence({
          slots,
          status: statusFor(d, dayLogs),
          // Aujourd'hui, la journée pré-remplie ne prouve pas ce qui est mangé.
          consumedKcal: d === today ? 0 : sumMacros(dayLogs.map(logMacros)).calories,
          targetKcal: planTotals(items).calories,
        });
        return { ...base, pct: a.pct, basis: a.basis };
      }),
    [weekDates, today, plan, choices, planKey, logsByDate, statusFor, date, minDate, trainingDays, locale]
  );
  // Une journée au-dessus se regarde sur 7 jours, avec ce qui a vraiment été mangé.
  const weekHold = useMemo(() => {
    const from = shiftDate(date, -6);
    const rows = Object.entries(checks).flatMap(([log_date, slots]) => Object.entries(slots).map(([meal_slot, status]) => ({ log_date, meal_slot, status })));
    const kcal: Record<string, number> = {};
    for (const l of eatenRows(Object.values(logsByDate).flat(), rows)) if (l.logged_at >= from && l.logged_at <= date) kcal[l.logged_at] = (kcal[l.logged_at] ?? 0) + (l.calories ?? 0);
    return weekHolds({ ...kcal, [date]: eaten.calories }, date, planTarget.calories);
  }, [checks, logsByDate, date, eaten.calories, planTarget.calories]);
  const weekTitle = weekDates.includes(today)
    ? tr("Cette semaine")
    : `${tr("Semaine du")} ${new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" }).format(new Date(`${weekDates[0]}T12:00:00`))}`;

  function shiftWeek(delta: number) {
    let d = shiftDate(date, delta);
    if (d > today) d = today;
    if (d < minDate) d = minDate;
    if (d !== date) goTo(d);
  }

  async function saveCheck(d: string, slot: string, st: MealStatus | null) {
    const prev = checks[d]?.[slot];
    setChecks((c) => {
      const day = { ...(c[d] ?? {}) };
      if (st) day[slot] = st;
      else delete day[slot];
      return { ...c, [d]: day };
    });
    const res = await setMealCheck(d, slot, st).catch(() => ({ error: "Connexion perdue, réessaie." }) as { error?: string; local?: boolean });
    if (res.error) {
      setError(res.error);
      setChecks((c) => {
        const day = { ...(c[d] ?? {}) };
        if (prev) day[slot] = prev;
        else delete day[slot];
        return { ...c, [d]: day };
      });
      return;
    }
    notifyGateRefresh();
  }

  /** Coche un repas ; s'il n'est pas encore dans le journal, il y est ajouté tel que prévu. */
  async function markMeal(slot: string, st: MealStatus | null) {
    if (readOnly) return;
    // La case et le journal partent en même temps : rien n'attend l'autre.
    const jobs: Promise<unknown>[] = [saveCheck(date, slot, st)];
    if (st === "mange" && !logs.some((l) => (l.meal_slot ?? "breakfast") === slot)) {
      if (mode === "flexible" && suggestions.some((x) => x.slot === slot && x.grams > 0)) jobs.push(eatSuggestions(slot));
      else if (planItems.some((i) => i.slot === slot)) jobs.push(fillSlots([slot]));
    }
    await Promise.all(jobs);
  }

  async function toggleMeal(slot: string) {
    if (readOnly) return;
    if (!dayStatus[slot]) return markMeal(slot, "mange");
    // Décocher en flexible retire ce que la case avait ajouté (aliments du plan).
    const d = date;
    if (mode === "flexible") {
      const fromPlan = logs.filter((l) => (l.meal_slot ?? "breakfast") === slot && l.diet_plan_meal_id);
      if (fromPlan.length) {
        const ids = new Set(fromPlan.map((l) => l.id));
        setDayLogs(d, (prev) => prev.filter((l) => !ids.has(l.id)));
        void Promise.all(fromPlan.map((l) => realId(l.id))).then(async (list) => {
          const real = list.filter((x): x is string => !!x);
          const del = real.length ? await deleteTrackerLogs(real).catch(() => ({ error: "Connexion perdue, réessaie." })) : {};
          if (del.error) {
            setDayLogs(d, (prev) => [...prev, ...fromPlan.filter((l) => !isTempLogId(l.id))]);
            setError(del.error);
          }
        });
      }
    }
    await saveCheck(d, slot, null);
  }

  async function clearSlotLogs(slot: string, onlyPlan: boolean) {
    const d = date;
    const list = logs.filter((l) => (l.meal_slot ?? "breakfast") === slot && (!onlyPlan || l.diet_plan_meal_id));
    if (list.length === 0) return true;
    const ids = new Set(list.map((l) => l.id));
    setDayLogs(d, (prev) => prev.filter((l) => !ids.has(l.id)));
    const real = (await Promise.all(list.map((l) => realId(l.id)))).filter((x): x is string => !!x);
    const del = real.length ? await deleteTrackerLogs(real).catch(() => ({ error: "Connexion perdue, réessaie." })) : {};
    if (del.error) {
      setDayLogs(d, (prev) => [...prev, ...list.filter((l) => !isTempLogId(l.id))]);
      setError(del.error);
      return false;
    }
    notifyGateRefresh();
    return true;
  }

  async function skipMeal(slot: string) {
    await Promise.all([clearSlotLogs(slot, false), saveCheck(date, slot, "saute")]);
  }

  async function ateOther(slot: string) {
    setSheet({ kind: "add", slot });
    await Promise.all([clearSlotLogs(slot, true), saveCheck(date, slot, "ecart")]);
  }

  async function replaceItem(slot: string, key: string, next: { food: Food; grams: number }) {
    setReplaceTarget(null);
    const items = displayItems(slot);
    const target = items.find((i) => i.key === key);
    if (!target) return;
    if (target.logId) {
      const log = logs.find((l) => l.id === target.logId);
      if (log) await saveLog(log, next);
    } else {
      await addFoods(
        slot,
        items.map((i) => (i.key === key ? { food: next.food, grams: next.grams, planMealId: i.planMealId ?? null } : { food: i.food, grams: i.grams, planMealId: i.planMealId ?? null }))
      );
    }
    await saveCheck(date, slot, "remplace");
  }

  function editItem(_slot: string, item: DayMealItem) {
    if (item.logId) setSheet({ kind: "log", logId: item.logId });
    else if (mode === "flexible" && item.planMealId) setSheet({ kind: "suggest", planMealId: item.planMealId });
  }

  const replaceItemData = replaceTarget ? displayItems(replaceTarget.slot).find((i) => i.key === replaceTarget.key) : undefined;
  const cookMeal = cook ? dayMeals.find((m) => m.slot === cook.slot) ?? null : null;

  // ── Affichage ──────────────────────────────────────────────────────────
  const dayLabel = date === today ? "Aujourd'hui" : date === shiftDate(today, -1) ? "Hier" : new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "short" }).format(new Date(`${date}T12:00:00`));

  const planMealsToday: PlanMealOption[] = useMemo(() => {
    if (!plan) return [];
    const out: PlanMealOption[] = [];
    for (const s of MEAL_SLOTS) {
      for (const v of variantsFor(plan, date, s.key)) {
        const items = planItemsFor(plan, date, { [s.key]: v }).filter((i) => i.slot === s.key);
        if (items.length) out.push({ key: `${s.key}-${v}`, label: v > 1 ? `${s.label} · option ${v}` : s.label, items });
      }
    }
    return out;
  }, [plan, date]);

  const planMealsOther: PlanMealOption[] = useMemo(() => {
    if (!plan || plan.structure !== "weekly") return [];
    const seen = new Set(planMealsToday.map((m) => m.items.map((i) => `${i.food.id}:${i.grams}`).sort().join("|")));
    const out: PlanMealOption[] = [];
    for (let d = 1; d <= 6; d++) {
      const other = shiftDate(date, d);
      for (const s of MEAL_SLOTS) {
        for (const v of variantsFor(plan, other, s.key)) {
          const items = planItemsFor(plan, other, { [s.key]: v }).filter((i) => i.slot === s.key);
          const sig = items.map((i) => `${i.food.id}:${i.grams}`).sort().join("|");
          if (!items.length || seen.has(sig)) continue;
          seen.add(sig);
          const day = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long" }).format(new Date(`${other}T12:00:00`));
          out.push({ key: `${other}-${s.key}-${v}`, label: `${s.label} du ${day}`, items });
        }
      }
    }
    return out.slice(0, 30);
  }, [plan, date, planMealsToday, locale]);

  const defaultGrams = useCallback(
    (slot: string) => (food: Food) =>
      planItems.find((i) => i.slot === slot && i.food.id === food.id)?.grams ??
      habitualGrams(ctxBase.habits, food.id, slot) ??
      planItems.find((i) => i.food.id === food.id)?.grams ??
      usualPortion(food),
    [planItems, ctxBase]
  );

  /** Ses derniers repas à remettre en un tap (jamais la journée pré-remplie non cochée). */
  function pastMealsFor(slot: string): PastMeal[] {
    const eaten = (d: string, s: string) =>
      (logsByDate[d] ?? [])
        .filter((l) => (l.meal_slot ?? "breakfast") === s && l.food_id && foodById.has(l.food_id) && (!l.diet_plan_meal_id || checks[d]?.[s]))
        .map((l) => ({ foodId: l.food_id!, grams: Number(l.quantity_g), dish: foodById.get(l.food_id!)?.category === "Recette" }));
    return pastMeals(Object.keys(logsByDate), date, slot, eaten).map((m) => {
      const moment = leftoverLabel(m, slot);
      const day = m.daysBefore === 1 ? tr("Hier") : new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${m.date}T12:00:00`));
      return { key: `${m.date}-${m.slot}`, label: moment ? tr(moment) : day, items: m.items.map((i) => ({ food: foodById.get(i.foodId)!, grams: i.grams })) };
    });
  }

  const sheetLog = sheet?.kind === "log" ? logs.find((l) => l.id === sheet.logId) : undefined;
  const sheetSuggest = sheet?.kind === "suggest" ? suggestions.find((s) => s.planMealId === sheet.planMealId) : undefined;

  // Suivi allégé : date du dernier « Garder » (voir lightBanner plus bas).
  const [lightDismissedAt, setLightDismissedAt] = useState<string | null>(() => readLS<string | null>(LIGHT_DISMISS_KEY, null));

  if (!mounted) {
    // Aussi haut que l'écran : ce qui suit ne saute pas quand les repas arrivent.
    return (
      <div aria-busy="true" style={{ minHeight: "90dvh", display: "grid", alignContent: "start", gap: 14 }}>
        <div className="ep-skeleton" style={{ height: 74, borderRadius: 20 }} />
        <div className="ep-skeleton" style={{ height: 56, borderRadius: 28 }} />
        <div className="ep-skeleton" style={{ height: 340, borderRadius: 24 }} />
      </div>
    );
  }

  const showFollowedPlan = !readOnly && isFixedLike && hasPlanToday && logs.length === 0 && !loadingDay && (date !== today || prefilledToday);
  const intro = (
    <>
      {!plan && !isOwnPlan && <p className="ep-alert-line">{tr("Ta diète arrive. Note déjà tes repas.")}</p>}
      {showFollowedPlan && (
        <button type="button" disabled={busy} onClick={() => fillSlots()} className="w-full min-h-[48px] rounded-xl border border-(--ep-ok)/35 bg-(--ep-ok)/[0.08] px-4 text-sm font-semibold text-(--ep-ok) disabled:opacity-50">
          <Check size={14} className="inline -mt-0.5 mr-1.5" />
          {tr("J'ai suivi mon plan ce jour-là")}
        </button>
      )}
      {loadingDay && <p className="text-xs text-(--ep-muted) text-center">{tr("Chargement…")}</p>}
    </>
  );

  // L'appli s'adapte (08/12 puis 24/12, « je tiens pas ma diète ») : quand les
  // repas ne sont plus suivis, on propose l'autre façon de faire. Plan fixe
  // pas coché : noter librement, en une phrase. Suivi libre pas tenu : cocher
  // des repas déjà prêts. Masqué 14 jours après « Garder comme ça ».
  // Un plan d'aujourd'hui n'a pas « pas tenu » : 2 semaines d'abord.
  const settled = !!plan && plan.created_at.slice(0, 10) <= shiftDate(today, -13);
  const showLight = !readOnly && settled && !!lowAdherence && date === today && !(lightDismissedAt && lightDismissedAt > shiftDate(today, -14));
  const canSwitch = !!plan && !!onChangeMode;
  const toFree = canSwitch && isFixedLike;
  const lightBanner = showLight ? (
    <section role="note" className="ep-nudge-row">
      <strong>{tr(toFree ? "Noter en une phrase ?" : canSwitch ? "Cocher des repas prêts ?" : "Coche juste tes repas")}</strong>
      {canSwitch && <button type="button" disabled={busy} onClick={() => simplify(toFree ? "flexible" : "fixed")} className="ep-pill-btn">{tr("Essayer")}</button>}
      <button
        type="button"
        aria-label={tr("Garder comme ça")}
        onClick={() => {
          writeLS(LIGHT_DISMISS_KEY, today);
          setLightDismissedAt(today);
        }}
        className="ep-round-btn"
      >
        <X size={18} aria-hidden />
      </button>
    </section>
  ) : null;

  const footer = mode === "flexible" && plan && Object.keys(dayOverrides).length > 0 ? (
    <button type="button" className="ep-bl-link w-full" onClick={() => { setOverrides((p) => ({ ...p, [date]: {} })); writeLS(`ep-flex:${planKey}:${date}`, {}); }}>{tr("Revenir aux repas du plan")}</button>
  ) : null;

  return (
    <div className="space-y-3">
      {notice && <p role="status" className="text-xs text-(--ep-ok) text-center">{tr(notice)}</p>}
      {error && <p role="alert" className="text-xs text-(--ep-bad) text-center">{tr(error)}</p>}
      {planChanges.length > 0 && (
        <section role="note" className="ep-tile">
          <p style={{ margin: 0, fontSize: 17, fontWeight: 600, color: "var(--ep-strong)" }}>{tr("Ton coach a modifié ton plan")}</p>
          <ul className="mt-2 space-y-1 text-[15px] text-(--ep-ink)">
            {planChanges.slice(0, 6).map((c, i) => (
              <li key={i}>
                <span className="text-(--ep-muted)">{tr(slotLabel(c.slot))} : </span>
                {c.kind === "ajout" ? `${tr("ajout de")} ${c.name}, ${c.grams} g` : c.kind === "retrait" ? `${c.name} ${tr("retiré")}` : `${c.name}, ${c.from} g ${tr("devient")} ${c.to} g`}
              </li>
            ))}
            {planChanges.length > 6 && <li className="text-(--ep-muted)">{tr("et")} {planChanges.length - 6} {tr("de plus")}</li>}
          </ul>
          <button type="button" onClick={dismissPlanChanges} className="ep-btn-secondary mt-4 self-start">{tr("Compris")}</button>
        </section>
      )}

      <DietToday
        isToday={date === today}
        since={planSince}
        dayLabel={dayLabel}
        meals={dayMeals}
        status={viewStatus}
        eaten={eaten}
        toCome={toCome}
        target={target}
        dayKind={dayKind}
        nextKind={nextKind}
        week={week}
        weekHold={weekHold}
        weekTitle={weekTitle}
        canPrevWeek={weekDates[0] > minDate}
        canNextWeek={weekDates[6] < today}
        onShiftWeek={shiftWeek}
        onBackToday={() => goTo(today)}
        busy={busy}
        readOnly={!!readOnly}
        extraSlots={otherSlots}
        onAddSlot={(key) => setExtraSlots((p) => [...p, key])}
        onToggle={toggleMeal}
        onSetStatus={(slot, st) => (st ? markMeal(slot, st) : toggleMeal(slot))}
        onCook={(slot) => setCook({ slot, initial: null })}
        onReplace={(slot, key) => setReplaceTarget({ slot, key })}
        onAteOther={ateOther}
        onSkip={skipMeal}
        onSaveMeal={readOnly ? undefined : saveMeal}
        onSelectDay={goTo}
        onEditItem={editItem}
        onRemoveItem={(i) => { const log = logs.find((l) => l.id === i.logId); if (log) void removeLog(log); }}
        onAdd={(slot) => setSheet({ kind: "add", slot })}
        onQuickAdd={(slot) => setSheet({ kind: "add", slot, free: true })}
        onChooseVariant={chooseVariant}
        onRestore={(slot) => fillSlots([slot])}
        openSlot={repas}
        onMarkPast={async (slots) => {
          for (const slot of slots) await markMeal(slot, "mange");
        }}
        intro={<>{lightBanner}{intro}</>}
        footer={<div className="space-y-3">{footer}</div>}
      />

      {/* Panneaux */}
      {sheet?.kind === "add" && (
        <AddFoodSheet
          slot={sheet.slot}
          date={date}
          foods={foods}
          ctx={ctxFor(sheet.slot)}
          defaultGrams={defaultGrams(sheet.slot)}
          usualGrams={(f) => usualQuantities(ctxBase.habits, f.id)}
          planMealsToday={planMealsToday}
          planMealsOther={planMealsOther}
          recipes={recipes}
          savedMeals={saved}
          onForgetMeal={forgetMeal}
          warn={(f) => checkFoodWatch(f, watch)}
          fits={(f) => checkFoodWatch(f, { ...watch, allergens: [], dislikedKeywords: [] }).length === 0}
          busy={busy}
          error={error}
          pastMeals={pastMealsFor(sheet.slot)}
          onSlot={sheet.free ? (slot) => setSheet({ kind: "add", slot, free: true }) : undefined}
          onAddFoods={(items, opts) => addFoods(sheet.slot, items, opts?.keepOpen)}
          onAddPortion={(input) => addPortion(sheet.slot, input)}
          onCreateFood={async (f) => {
            const res = await createCustomFood({
              name: f.name,
              category: f.category ?? "Divers",
              calories_per_100: f.calories_per_100,
              proteins_per_100: f.proteins_per_100,
              carbs_per_100: f.carbs_per_100,
              fats_per_100: f.fats_per_100,
              fibers_per_100: f.fibers_per_100 ?? 0,
            });
            if (res.food) setFoods((prev) => [res.food!, ...prev]);
            return res.food ?? null;
          }}
          onClose={() => {
            setSheet(null);
            setError(null);
          }}
        />
      )}

      {sheetLog && sheetLog.foods && (
        <ItemSheet
          title={`${tr(slotLabel(sheetLog.meal_slot ?? ""))} · ${dayLabel}`}
          food={sheetLog.foods}
          grams={Number(sheetLog.quantity_g)}
          planGrams={planItems.find((i) => i.planMealId === sheetLog.diet_plan_meal_id)?.grams ?? null}
          foods={foods}
          ctx={ctxFor(sheetLog.meal_slot)}
          allowSwap={mode !== "fixed"}
          busy={busy}
          onSave={(next) => saveLog(sheetLog, next)}
          onRemove={() => removeLog(sheetLog)}
          onClose={() => setSheet(null)}
        />
      )}

      {sheetSuggest && (
        <ItemSheet
          title={`${slotLabel(sheetSuggest.slot)} · prévu`}
          food={sheetSuggest.food}
          grams={sheetSuggest.grams}
          planGrams={sheetSuggest.planGrams}
          foods={foods}
          ctx={ctxFor(sheetSuggest.slot)}
          allowSwap
          onSave={(next) => setOverride(sheetSuggest.planMealId, { foodId: next.food.id, grams: next.grams })}
          onRemove={() => setOverride(sheetSuggest.planMealId, { removed: true })}
          onClose={() => setSheet(null)}
        />
      )}

      {replaceTarget && replaceItemData && (
        <ItemSheet
          title={`${slotLabel(replaceTarget.slot)} · ${tr("remplacement")}`}
          food={replaceItemData.food}
          grams={replaceItemData.grams}
          planGrams={replaceItemData.grams}
          foods={foods}
          ctx={ctxFor(replaceTarget.slot)}
          allowSwap
          busy={busy}
          onSave={(next) => replaceItem(replaceTarget.slot, replaceTarget.key, next)}
          onRemove={() => {
            const target = replaceItemData;
            setReplaceTarget(null);
            if (target.logId) {
              const log = logs.find((l) => l.id === target.logId);
              if (log) removeLog(log);
            }
          }}
          onClose={() => setReplaceTarget(null)}
        />
      )}

      {cook && cookMeal && (
        <CookMode
          date={date}
          slot={cook.slot}
          title={cookMeal.label}
          time={cookMeal.time}
          items={displayItems(cook.slot)}
          initial={cook.initial}
          onClose={() => setCook(null)}
          onDone={() => {
            const slot = cook.slot;
            setCook(null);
            if (dayStatus[slot] !== "mange") markMeal(slot, "mange");
          }}
        />
      )}
    </div>
  );
}
