"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useMemo, useState } from "react";
import { BookOpen, ChefHat, ClipboardList, Search, ScanBarcode, Sparkles, Zap } from "lucide-react";
import Sheet from "@/components/nutrition/Sheet";
import BarcodeScannerModal from "@/components/ui/BarcodeScannerModal";
import { FAMILY_LABELS, macrosFor, normalize, planTotals, searchFoods, slotLabel, type Family, type PlanItem, type SearchContext, type SearchFilter } from "@/lib/nutrition-engine";
import type { Food } from "@/utils/nutrition";
import type { SavedMeal } from "@/utils/saved-meals";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";

export interface TrackerRecipe {
  id: string;
  name: string;
  meal: string | null;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  source: "appli" | "communaute";
}

export interface PlanMealOption {
  key: string;
  label: string;
  items: PlanItem[];
}

type Tab = "aliments" | "plan" | "recettes" | "repas" | "rapide";

const FILTERS: { key: SearchFilter; label: string }[] = [
  { key: "tout", label: "Tout" },
  { key: "plan", label: "Du plan" },
  { key: "recents", label: "Récents" },
  ...(["proteine", "laitier", "poudre", "feculent", "legume", "fruit", "gras", "legumineuse", "sucre"] as Family[]).map((f) => ({ key: f, label: FAMILY_LABELS[f] })),
];

const MEAL_FOR_SLOT: Record<string, string> = {
  breakfast: "petit-dej",
  morning: "collation",
  lunch: "dejeuner",
  afternoon: "collation",
  preworkout: "collation",
  intraworkout: "collation",
  postworkout: "dejeuner",
  dinner: "diner",
};

const RECIPE_MEALS = [
  { key: "", label: "Toutes" },
  { key: "petit-dej", label: "Petit-déj" },
  { key: "dejeuner", label: "Déjeuner" },
  { key: "diner", label: "Dîner" },
  { key: "collation", label: "Collation" },
];

const chip = (active: boolean) =>
  `shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-bold whitespace-nowrap transition-colors ${
    active ? "bg-(--ep-accent)/15 border-(--ep-accent)/50 text-(--ep-accent-hi2)" : "border-(--ep-line)/30 text-(--ep-ink)/55"
  }`;

const input =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2.5 text-sm text-(--ep-strong) placeholder:text-(--ep-ink)/25 focus:outline-none focus:border-(--ep-accent)/60";

export default function AddFoodSheet({
  slot,
  date,
  foods,
  ctx,
  defaultGrams,
  planMealsToday,
  planMealsOther,
  recipes,
  savedMeals,
  yesterdayItems = [],
  busy,
  error,
  onAddFoods,
  onAddPortion,
  onCreateFood,
  onClose,
}: {
  slot: string;
  date: string;
  foods: Food[];
  ctx: SearchContext;
  defaultGrams: (food: Food) => number;
  planMealsToday: PlanMealOption[];
  planMealsOther: PlanMealOption[];
  recipes: TrackerRecipe[];
  savedMeals: SavedMeal[];
  /** Ce qui a été noté hier sur ce même repas (C82 : « Comme hier » en un tap). */
  yesterdayItems?: { food: Food; grams: number }[];
  busy: boolean;
  error: string | null;
  onAddFoods: (items: { food: Food; grams: number; planMealId?: string | null }[], opts?: { keepOpen?: boolean }) => Promise<boolean> | void;
  onAddPortion: (input: { name: string; kind: "recette" | "rapide"; kcal: number; protein: number; carbs: number; fat: number; servings: number }) => void;
  onCreateFood: (food: Omit<Food, "id">) => Promise<Food | null>;
  onClose: () => void;
}) {
  const tr = useT();
  const hasPlan = planMealsToday.length + planMealsOther.length > 0;
  const [tab, setTab] = useState<Tab>("aliments");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SearchFilter>("tout");
  const [picked, setPicked] = useState<Food | null>(null);
  const [qty, setQty] = useState("");
  const [recipeQuery, setRecipeQuery] = useState("");
  const [recipeMeal, setRecipeMeal] = useState(MEAL_FOR_SLOT[slot] ?? "");
  const [recipe, setRecipe] = useState<TrackerRecipe | null>(null);
  const [servings, setServings] = useState(1);
  const [quick, setQuick] = useState({ name: "", kcal: "", p: "", c: "", f: "" });
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  // Ajouts en série (C82) : le panneau reste ouvert, la liste dit ce qui est déjà noté.
  const [added, setAdded] = useState<string[]>([]);

  async function addOne(food: Food, grams: number) {
    const ok = await onAddFoods([{ food, grams }], { keepOpen: true });
    if (ok === false) return;
    setAdded((a) => [...a, `${food.name} ${grams} g`]);
    setPicked(null);
    setQuery("");
  }

  const results = useMemo(() => searchFoods(foods, query, ctx, filter, 40), [foods, query, ctx, filter]);

  const recipeResults = useMemo(() => {
    const q = normalize(recipeQuery);
    return recipes
      .filter((r) => (!recipeMeal || r.meal === recipeMeal) && (!q || fuzzyMatchAny([r.name], q)))
      .sort((a, b) => b.protein / Math.max(1, b.kcal) - a.protein / Math.max(1, a.kcal))
      .slice(0, 60);
  }, [recipes, recipeQuery, recipeMeal]);

  function pick(f: Food) {
    setPicked(f);
    setQty(String(defaultGrams(f)));
  }

  async function handleScan(code: string) {
    setScanning(false);
    setScanMsg("Recherche du produit...");
    try {
      const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json`);
      const data = await res.json();
      const p = data?.product;
      const kcal = p?.nutriments?.["energy-kcal_100g"];
      if (!p || data.status !== 1 || kcal == null) {
        setScanMsg("Produit introuvable. Ajoute-le en ajout rapide.");
        setTab("rapide");
        return;
      }
      const created = await onCreateFood({
        name: String(p.product_name || p.generic_name || "Produit scanné").trim().slice(0, 200),
        category: "Divers",
        calories_per_100: Math.min(1000, Math.round(kcal)),
        proteins_per_100: Math.min(100, Math.round((p.nutriments.proteins_100g ?? 0) * 10) / 10),
        carbs_per_100: Math.min(100, Math.round((p.nutriments.carbohydrates_100g ?? 0) * 10) / 10),
        fats_per_100: Math.min(100, Math.round((p.nutriments.fat_100g ?? 0) * 10) / 10),
        fibers_per_100: Math.min(100, Math.round((p.nutriments.fiber_100g ?? 0) * 10) / 10),
      });
      setScanMsg(null);
      if (created) pick(created);
      else setScanMsg("Impossible d'enregistrer ce produit.");
    } catch {
      setScanMsg("Pas de connexion pour vérifier ce produit.");
    }
  }

  const g = Math.max(0, Number(qty.replace(",", ".")) || 0);
  const tabs: { key: Tab; label: string; icon: typeof Search }[] = [
    { key: "aliments", label: tr("Aliments"), icon: Search },
    ...(hasPlan ? [{ key: "plan" as Tab, label: tr("Plan"), icon: ClipboardList }] : []),
    { key: "recettes", label: tr("Recettes"), icon: ChefHat },
    ...(savedMeals.length ? [{ key: "repas" as Tab, label: tr("Mes repas"), icon: BookOpen }] : []),
    { key: "rapide", label: tr("Rapide"), icon: Zap },
  ];

  const dayLabel = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${date}T12:00:00`));

  // Étape 2 d'un aliment : la quantité.
  if (picked) {
    const m = macrosFor(picked, g);
    return (
      <Sheet
        title={picked.name}
        subtitle={`${slotLabel(slot)} · ${dayLabel}`}
        onClose={onClose}
        footer={
          <div className="flex gap-2">
            <button type="button" onClick={() => setPicked(null)} className="px-4 py-3 rounded-xl border border-(--ep-line)/40 text-(--ep-ink)/70 text-xs font-bold uppercase tracking-widest">
              {tr("Retour")}
            </button>
            <button
              type="button"
              disabled={busy || g <= 0}
              onClick={() => addOne(picked, g)}
              className="flex-1 px-4 py-3 rounded-xl bg-(--ep-accent) text-(--ep-on-accent) text-xs font-black uppercase tracking-widest disabled:opacity-40"
            >
              {busy ? "..." : `Ajouter ${g} g`}
            </button>
          </div>
        }
      >
        <input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" autoFocus aria-label={tr("Quantité en grammes")} className={`${input} text-center text-2xl font-black`} />
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {[...new Set([defaultGrams(picked), 30, 50, 100, 150, 200, 250])].map((v) => (
            <button key={v} type="button" onClick={() => setQty(String(v))} className={chip(g === v)}>
              {v} g
            </button>
          ))}
        </div>
        <p className="text-sm text-(--ep-ink)/70 mt-4">
          <b className="text-(--ep-strong)">{Math.round(m.calories)}{" "}{tr("kcal")}</b> · P {Math.round(m.proteins)} g · G {Math.round(m.carbs)} g · L {Math.round(m.fats)} g
        </p>
        {error && <p className="text-xs text-red-300 mt-2">{tr(error)}</p>}
      </Sheet>
    );
  }

  return (
    <Sheet
      title={`Ajouter au ${slotLabel(slot).toLowerCase()}`}
      subtitle={dayLabel}
      onClose={onClose}
      footer={
        added.length > 0 ? (
          <button type="button" onClick={onClose} className="w-full px-4 py-3 rounded-xl bg-(--ep-accent) text-(--ep-on-accent) text-xs font-black uppercase tracking-widest">
            {tr("Terminé")} ({added.length})
          </button>
        ) : undefined
      }
    >
      {scanning && <BarcodeScannerModal onScan={handleScan} onClose={() => setScanning(false)} />}
      <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-3 no-scrollbar">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" onClick={() => setTab(key)} className={`${chip(tab === key)} inline-flex items-center gap-1.5`}>
            <Icon size={12} /> {label}
          </button>
        ))}
      </div>
      {error && <p className="text-xs text-red-300 mb-2">{tr(error)}</p>}

      {added.length > 0 && (
        <p className="text-[11px] text-(--ep-ok) mb-2">
          ✓ {added.join(" · ")}
        </p>
      )}

      {tab === "aliments" && (
        <>
          {yesterdayItems.length > 0 && added.length === 0 && !query && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAddFoods(yesterdayItems)}
              className="w-full text-left mb-3 px-3 py-2.5 rounded-xl border border-(--ep-accent)/40 bg-(--ep-accent)/[0.08] disabled:opacity-50"
            >
              <span className="block text-[10px] font-black uppercase tracking-widest text-(--ep-accent-hi2)">
                {tr("Comme hier")} · {Math.round(yesterdayItems.reduce((t, i) => t + macrosFor(i.food, i.grams).calories, 0))} {tr("kcal")}
              </span>
              <span className="block text-sm text-(--ep-strong) mt-0.5 leading-snug">
                {yesterdayItems.map((i) => `${i.food.name} ${Math.round(i.grams)} g`).join(", ")}
              </span>
            </button>
          )}
          <div className="flex gap-2 mb-2.5">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-ink)/30" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("Riz, poulet, skyr...")} aria-label={tr("Chercher un aliment")} className={`${input} pl-9`} />
            </div>
            <button type="button" onClick={() => setScanning(true)} aria-label={tr("Scanner un code-barres")} className="px-3 rounded-lg border border-(--ep-line)/35 text-(--ep-ink)/70">
              <ScanBarcode size={18} />
            </button>
          </div>
          {scanMsg && <p className="text-xs text-(--ep-ink)/60 mb-2">{scanMsg}</p>}
          <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-2.5 no-scrollbar">
            {FILTERS.filter((f) => f.key !== "plan" || ctx.planIds.size > 0).map((f) => (
              <button key={f.key} type="button" onClick={() => setFilter(f.key)} className={chip(filter === f.key)}>
                {f.label}
              </button>
            ))}
          </div>
          {!query && filter === "tout" && (
            <p className="text-[10px] font-bold uppercase tracking-widest text-(--ep-ink)/35 mb-1.5 flex items-center gap-1.5">
              <Sparkles size={11} />{" "}{tr("Ton plan, tes récents et tes habitudes d'abord")}
            </p>
          )}
          <div className="space-y-0.5">
            {results.map((f) => {
              const tag = ctx.slotPlanIds?.has(f.id) ? "Plan de ce repas" : ctx.planIds.has(f.id) ? "Dans ton plan" : ctx.recentIds.includes(f.id) ? "Récent" : null;
              return (
                <div key={f.id} className="flex items-center gap-2 rounded-lg hover:bg-(--ep-s1) transition-colors">
                  <button type="button" onClick={() => pick(f)} className="flex-1 min-w-0 text-left px-3 py-2.5">
                    <p className="text-sm text-(--ep-strong) font-medium leading-tight">
                      {f.name}
                      {tag && <span className="ml-2 text-[9px] font-bold uppercase tracking-wider text-(--ep-accent-hi2)">{tag}</span>}
                    </p>
                    <p className="text-[10.5px] text-(--ep-ink)/40 mt-0.5">
                      {Math.round(f.calories_per_100)}{" "}{tr("kcal/100 g · P")}{" "}{f.proteins_per_100} · G {f.carbs_per_100} · L {f.fats_per_100}
                    </p>
                  </button>
                  {/* Ajout en un tap avec la quantité habituelle (plan, sinon dernière fois). */}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => addOne(f, defaultGrams(f))}
                    aria-label={`${tr("Ajouter")} ${f.name} ${defaultGrams(f)} g`}
                    className="shrink-0 mr-1.5 min-h-[36px] px-2.5 rounded-lg border border-(--ep-accent)/40 text-[11px] font-black text-(--ep-accent-hi2) disabled:opacity-40"
                  >
                    + {defaultGrams(f)} g
                  </button>
                </div>
              );
            })}
            {results.length === 0 && (
              <div className="py-4 text-center">
                <p className="text-sm text-(--ep-ink)/50">{tr("Aucun aliment trouvé.")}</p>
                <button
                  type="button"
                  onClick={() => {
                    setQuick((q) => ({ ...q, name: query }));
                    setTab("rapide");
                  }}
                  className="mt-2 text-xs font-bold text-(--ep-accent-hi2) underline"
                >
                  {tr("Ajouter «")}{" "}{query}{" "}{tr("» en ajout rapide")}
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {tab === "plan" && (
        <div className="space-y-2">
          {[
            { title: tr("Repas du plan aujourd'hui"), list: planMealsToday },
            { title: tr("Autres repas du plan"), list: planMealsOther },
          ]
            .filter((s) => s.list.length > 0)
            .map((s) => (
              <div key={s.title}>
                <p className="text-[10px] font-bold uppercase tracking-widest text-(--ep-ink)/35 mb-1.5 mt-1">{s.title}</p>
                {s.list.map((meal) => {
                  const t = planTotals(meal.items);
                  return (
                    <button
                      key={meal.key}
                      type="button"
                      disabled={busy}
                      onClick={() => onAddFoods(meal.items.map((i) => ({ food: i.food, grams: i.grams, planMealId: i.planMealId })))}
                      className="w-full text-left rounded-xl border border-(--ep-line)/25 bg-(--ep-shade)/25 px-3 py-2.5 mb-1.5 hover:border-(--ep-accent)/40 disabled:opacity-50"
                    >
                      <p className="text-sm font-bold text-(--ep-strong)">{meal.label}</p>
                      <p className="text-[11px] text-(--ep-ink)/45 mt-0.5 line-clamp-2">{meal.items.map((i) => `${i.food.name} ${i.grams} g`).join(", ")}</p>
                      <p className="text-[10.5px] text-(--ep-ink)/60 mt-1">
                        {Math.round(t.calories)}{" "}{tr("kcal · P")}{" "}{Math.round(t.proteins)} · G {Math.round(t.carbs)} · L {Math.round(t.fats)}
                      </p>
                    </button>
                  );
                })}
              </div>
            ))}
        </div>
      )}

      {tab === "recettes" &&
        (recipe ? (
          <div>
            <p className="text-base font-black text-(--ep-strong)">{recipe.name}</p>
            <p className="text-xs text-(--ep-ink)/50 mt-1">
              {tr("Par portion :")}{" "}{recipe.kcal}{" "}{tr("kcal · P")}{" "}{recipe.protein} · G {recipe.carbs} · L {recipe.fat}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-(--ep-ink)/35 mt-4 mb-1.5">{tr("Portions")}</p>
            <div className="flex gap-1.5">
              {[0.5, 1, 1.5, 2].map((v) => (
                <button key={v} type="button" onClick={() => setServings(v)} className={chip(servings === v)}>
                  {String(v).replace(".", ",")}
                </button>
              ))}
            </div>
            <div className="flex gap-2 mt-5">
              <button type="button" onClick={() => setRecipe(null)} className="px-4 py-3 rounded-xl border border-(--ep-line)/40 text-(--ep-ink)/70 text-xs font-bold uppercase tracking-widest">
                {tr("Retour")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onAddPortion({ name: recipe.name, kind: "recette", kcal: recipe.kcal, protein: recipe.protein, carbs: recipe.carbs, fat: recipe.fat, servings })}
                className="flex-1 px-4 py-3 rounded-xl bg-(--ep-accent) text-(--ep-on-accent) text-xs font-black uppercase tracking-widest disabled:opacity-40"
              >
                {busy ? "..." : `Ajouter · ${Math.round(recipe.kcal * servings)} kcal`}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative mb-2.5">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-ink)/30" />
              <input value={recipeQuery} onChange={(e) => setRecipeQuery(e.target.value)} placeholder={tr("Chercher une recette")} aria-label={tr("Chercher une recette")} className={`${input} pl-9`} />
            </div>
            <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-2.5 no-scrollbar">
              {RECIPE_MEALS.map((m) => (
                <button key={m.key} type="button" onClick={() => setRecipeMeal(m.key)} className={chip(recipeMeal === m.key)}>
                  {m.label}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-(--ep-ink)/35 mb-1.5">{tr("Les plus riches en protéines d'abord.")}</p>
            <div className="space-y-0.5">
              {recipeResults.map((r) => (
                <button key={`${r.source}-${r.id}`} type="button" onClick={() => { setRecipe(r); setServings(1); }} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-(--ep-s1)">
                  <p className="text-sm text-(--ep-strong) font-medium leading-tight">
                    {r.name}
                    {r.source === "communaute" && <span className="ml-2 text-[9px] font-bold uppercase tracking-wider text-(--ep-ink)/40">{tr("Communauté")}</span>}
                  </p>
                  <p className="text-[10.5px] text-(--ep-ink)/40 mt-0.5">
                    {r.kcal}{" "}{tr("kcal · P")}{" "}{r.protein} · G {r.carbs} · L {r.fat}
                  </p>
                </button>
              ))}
              {recipeResults.length === 0 && <p className="text-sm text-(--ep-ink)/50 py-4 text-center">{tr("Aucune recette.")}</p>}
            </div>
          </>
        ))}

      {tab === "repas" && (
        <div className="space-y-1.5">
          {savedMeals.map((meal) => {
            const items = meal.saved_meal_items.filter((i) => i.foods);
            const kcal = items.reduce((s, i) => s + macrosFor(i.foods!, i.quantity_g).calories, 0);
            return (
              <button
                key={meal.id}
                type="button"
                disabled={busy || items.length === 0}
                onClick={() => onAddFoods(items.map((i) => ({ food: i.foods!, grams: i.quantity_g })))}
                className="w-full text-left rounded-xl border border-(--ep-line)/25 bg-(--ep-shade)/25 px-3 py-2.5 hover:border-(--ep-accent)/40 disabled:opacity-50"
              >
                <p className="text-sm font-bold text-(--ep-strong)">{meal.name}</p>
                <p className="text-[11px] text-(--ep-ink)/45 mt-0.5 line-clamp-2">{items.map((i) => `${i.foods!.name} ${i.quantity_g} g`).join(", ")}</p>
                <p className="text-[10.5px] text-(--ep-ink)/60 mt-1">{Math.round(kcal)}{" "}{tr("kcal")}</p>
              </button>
            );
          })}
        </div>
      )}

      {tab === "rapide" && (
        <div className="space-y-2.5">
          <p className="text-xs text-(--ep-ink)/50">{tr("Restaurant, plat sans étiquette : entre le total du repas, il est gardé pour la prochaine fois.")}</p>
          <input value={quick.name} onChange={(e) => setQuick({ ...quick, name: e.target.value })} placeholder={tr("Nom (ex : burger resto)")} aria-label={tr("Nom")} className={input} />
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["kcal", "Calories (kcal)"],
                ["p", "Protéines (g)"],
                ["c", "Glucides (g)"],
                ["f", "Lipides (g)"],
              ] as const
            ).map(([k, label]) => (
              <input key={k} value={quick[k]} onChange={(e) => setQuick({ ...quick, [k]: e.target.value })} inputMode="decimal" placeholder={label} aria-label={label} className={input} />
            ))}
          </div>
          <button
            type="button"
            disabled={busy || !quick.name.trim() || !(Number(quick.kcal) > 0)}
            onClick={() =>
              onAddPortion({
                name: quick.name,
                kind: "rapide",
                kcal: Number(quick.kcal),
                protein: Number(quick.p) || 0,
                carbs: Number(quick.c) || 0,
                fat: Number(quick.f) || 0,
                servings: 1,
              })
            }
            className="w-full px-4 py-3 rounded-xl bg-(--ep-accent) text-(--ep-on-accent) text-xs font-black uppercase tracking-widest disabled:opacity-40"
          >
            {busy ? "..." : tr("Ajouter")}
          </button>
        </div>
      )}
    </Sheet>
  );
}
