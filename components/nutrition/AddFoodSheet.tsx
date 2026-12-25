"use client";

import Pic from "@/components/ui/Pic";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import { foodPic } from "@/lib/pics";
import { useT, useLocale } from "@/components/i18n/I18nProvider";
import { intlLocale } from "@/lib/i18n";
import { useMemo, useState } from "react";
import { Mic, Plus, Search, ScanBarcode, Trash2, X } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import QuantityField from "@/components/nutrition/QuantityField";
import Sheet from "@/components/nutrition/Sheet";
import BarcodeScannerModal from "@/components/ui/BarcodeScannerModal";
import { macrosFor, normalize, planTotals, searchFoods, similarFoods, slotLabel, type PlanItem, type SearchContext } from "@/lib/nutrition-engine";
import type { Food } from "@/utils/nutrition";
import type { SavedMeal } from "@/utils/saved-meals";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { isMealSentence, parseMeal, type ParsedItem } from "@/lib/meal-text";
import { countUnit, sayQuantity } from "@/lib/diet-day";
import { brandFood, type BrandFood } from "@/lib/open-food-facts";
import { useDictation } from "@/components/nutrition/useDictation";
import { frNumber } from "@/lib/fr-number";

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

/** Un repas déjà noté un autre jour, à remettre en un tap. */
export interface PastMeal {
  key: string;
  label: string;
  items: { food: Food; grams: number }[];
}

export interface PlanMealOption {
  key: string;
  label: string;
  items: PlanItem[];
}

type Tab = "aliments" | "plan" | "recettes" | "repas" | "rapide";

const FREE_SLOTS = [
  { key: "breakfast", label: "Matin" },
  { key: "lunch", label: "Midi" },
  { key: "afternoon", label: "Goûter" },
  { key: "dinner", label: "Soir" },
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

const input = "w-full min-h-[52px] rounded-2xl border-0 bg-(--ep-field) px-4 text-[16px] text-(--ep-strong) placeholder:text-(--ep-muted) outline-none focus-visible:ring-2 focus-visible:ring-(--ep-accent)/60";

type Fix = { food?: Food; grams?: string; off?: boolean };

export default function AddFoodSheet({
  slot,
  date,
  foods,
  ctx,
  defaultGrams,
  usualGrams,
  planMealsToday,
  planMealsOther,
  recipes,
  savedMeals,
  pastMeals = [],
  onSlot,
  busy,
  error,
  onAddFoods,
  onAddPortion,
  onCreateFood,
  onForgetMeal,
  warn,
  fits,
  onClose,
}: {
  /** Retirer un de « mes repas » (appui long). */
  onForgetMeal?: (meal: SavedMeal) => void;
  /** Allergie, régime ou aliment pas aimé : la raison, sinon rien. */
  warn?: (food: Food) => string[];
  /** Dans son régime : un plat écrit d'un mot s'ouvre sans ce qu'elle ne mange pas. */
  fits?: (food: Food) => boolean;
  slot: string;
  date: string;
  foods: Food[];
  ctx: SearchContext;
  defaultGrams: (food: Food) => number;
  /** Ses quantités déjà notées pour cet aliment (puces en premier). */
  usualGrams?: (food: Food) => number[];
  planMealsToday: PlanMealOption[];
  planMealsOther: PlanMealOption[];
  recipes: TrackerRecipe[];
  savedMeals: SavedMeal[];
  /** Ses derniers repas notés à ce moment de la journée, du plus récent au plus ancien. */
  pastMeals?: PastMeal[];
  /** Ajout libre : permet de changer de repas dans le panneau. */
  onSlot?: (slot: string) => void;
  busy: boolean;
  error: string | null;
  onAddFoods: (items: { food: Food; grams: number; planMealId?: string | null }[], opts?: { keepOpen?: boolean }) => Promise<boolean> | void;
  onAddPortion: (input: { name: string; kind: "recette" | "rapide"; kcal: number; protein: number; carbs: number; fat: number; servings: number }) => void;
  onCreateFood: (food: Omit<Food, "id">) => Promise<Food | null>;
  onClose: () => void;
}) {
  const tr = useT();
  const quiet = useQuietFood();
  const locale = useLocale();
  const hasPlan = planMealsToday.length + planMealsOther.length > 0;
  const [tab, setTab] = useState<Tab>("aliments");
  const [query, setQuery] = useState("");
  // Corrections de la liste comprise, par morceau de phrase.
  const [fixes, setFixes] = useState<Record<string, Fix>>({});
  const [choosing, setChoosing] = useState<string | null>(null);
  const [brands, setBrands] = useState<{ q: string; foods: BrandFood[]; state: "loading" | "ok" | "error" } | null>(null);
  const mic = useDictation((text) => setQuery((q) => (q.trim() ? `${q.trim().replace(/,$/, "")}, ${text}` : text)));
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

  // Ajout instantané (2026-12-15) : la ligne apparaît tout de suite, on
  // enchaîne sans attendre la base ; un échec la retire et affiche l'erreur.
  function addOne(food: Food, grams: number) {
    const label = `${food.name} ${grams} g`;
    setAdded((a) => [...a, label]);
    setPicked(null);
    setQuery("");
    void Promise.resolve(onAddFoods([{ food, grams }], { keepOpen: true })).then((ok) => {
      if (ok === false) setAdded((a) => { const i = a.lastIndexOf(label); return i < 0 ? a : [...a.slice(0, i), ...a.slice(i + 1)]; });
    });
  }

  const [hold, holdMenu] = useHoldMenu<SavedMeal>((meal) => ({ title: meal.name, actions: [{ label: "Supprimer", icon: Trash2, danger: true, run: () => onForgetMeal?.(meal) }] }));
  /** Sous un aliment : la raison d'y faire attention, sinon ses calories. */
  const under = (f: Food) => {
    const why = warn?.(f) ?? [];
    return why.length > 0 ? <small data-warn>{why.join(", ")}</small> : quiet ? null : <small>{Math.round(f.calories_per_100)} {tr("kcal/100 g")}</small>;
  };

  // Sans recherche, on ne propose pas ce qu'elle ne mange pas (régime, allergie, pas aimé).
  const known = (f: Food) => ctx.recentIds.includes(f.id) || ctx.planIds.has(f.id);
  const found = useMemo(() => searchFoods(foods, query, ctx, "tout", query.trim() ? 30 : 45), [foods, query, ctx]);
  const results = query.trim() ? found : found.filter((f) => known(f) || !warn?.(f).length).slice(0, 15);

  const sentence = isMealSentence(query);
  const parsed: (ParsedItem & { qty: string; off: boolean })[] = useMemo(
    () =>
      sentence
        ? parseMeal(query, foods, ctx, defaultGrams, fits).map((i) => {
            const fix = fixes[i.text] ?? {};
            return { ...i, food: fix.food ?? i.food, qty: fix.grams ?? String(fix.food && !i.sure ? defaultGrams(fix.food) : i.grams || ""), off: !!fix.off };
          })
        : [],
    // defaultGrams change d'identité à chaque rendu du parent, pas de contenu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sentence, query, foods, ctx, fixes]
  );
  const toNum = (v: string) => Math.max(0, Number(v.replace(",", ".")) || 0);
  const ready = parsed.filter((i) => !i.off && i.food && toNum(i.qty) > 0).map((i) => ({ food: i.food!, grams: toNum(i.qty) }));
  const readyKcal = Math.round(ready.reduce((t, i) => t + macrosFor(i.food, i.grams).calories, 0));
  const fix = (text: string, patch: Fix) => setFixes((f) => ({ ...f, [text]: { ...f[text], ...patch } }));

  async function searchBrands() {
    const q = query.trim();
    setBrands({ q, foods: [], state: "loading" });
    try {
      const res = await fetch(`/api/food-search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setBrands({ q, foods: data.foods ?? [], state: !res.ok || data.error ? "error" : "ok" });
    } catch {
      setBrands({ q, foods: [], state: "error" });
    }
  }
  async function pickBrand(f: BrandFood) {
    // Déjà enregistré par quelqu'un : on ne crée pas de doublon.
    const known = foods.find((x) => normalize(x.name) === normalize(f.name) && x.calories_per_100 === f.calories_per_100);
    const created = known ?? (await onCreateFood(f));
    if (created) pick(created);
    else setScanMsg("Impossible d'enregistrer ce produit.");
  }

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
      const found = data?.status === 1 ? brandFood(data.product) : null;
      if (!found) {
        setScanMsg(quiet ? "Produit introuvable." : "Produit introuvable. Note juste ses calories.");
        if (!quiet) setTab("rapide");
        return;
      }
      const created = await onCreateFood(found);
      setScanMsg(null);
      if (created) pick(created);
      else setScanMsg("Impossible d'enregistrer ce produit.");
    } catch {
      setScanMsg("Pas de connexion pour vérifier ce produit.");
    }
  }

  const g = toNum(qty);
  const tabs: { key: Tab; label: string }[] = [
    { key: "aliments", label: tr("Aliments") },
    ...(hasPlan ? [{ key: "plan" as Tab, label: tr("Mon plan") }] : []),
    ...(savedMeals.length ? [{ key: "repas" as Tab, label: tr("Mes repas") }] : []),
    { key: "recettes", label: tr("Recettes") },
    ...(quiet ? [] : [{ key: "rapide" as Tab, label: tr("Juste les calories") }]),
  ];

  const dayLabel = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${date}T12:00:00`));

  // Étape 2 d'un aliment : la quantité.
  if (picked) {
    return (
      <Sheet
        title={picked.name}
        subtitle={tr(slotLabel(slot))}
        onClose={onClose}
        footer={
          <div className="flex gap-2">
            <button type="button" onClick={() => setPicked(null)} className="ep-btn-secondary">{tr("Retour")}</button>
            <button type="button" disabled={busy || g <= 0} onClick={() => addOne(picked, g)} className="ep-btn-primary flex-1">{tr("Ajouter")}</button>
          </div>
        }
      >
        <QuantityField
          key={picked.id}
          food={picked}
          grams={defaultGrams(picked)}
          suggestions={[defaultGrams(picked), ...(usualGrams?.(picked) ?? []), 50, 100, 150, 200]}
          autoFocus
          onGrams={(v) => setQty(String(v))}
          onEnter={() => addOne(picked, g)}
        />
        {error && <p role="alert" className="text-[15px] text-(--ep-bad) mt-3">{tr(error)}</p>}
      </Sheet>
    );
  }

  const choice = parsed.find((i) => i.text === choosing);
  if (choosing && choice) {
    return (
      <Sheet title={choice.dish && choice.food ? choice.food.name : `« ${choice.text} »`} subtitle={tr("C'est lequel ?")} onClose={() => setChoosing(null)}>
        <ul className="ep-group">
          {(choice.dish && choice.food ? [choice.food, ...similarFoods(choice.food, toNum(choice.qty), foods, 7).map((x) => x.food).filter((f) => !fits || fits(f))] : choice.options).map((f) => (
            <li key={f.id}>
              <button type="button" className="ep-food-pick" onClick={() => { fix(choice.text, { food: f }); setChoosing(null); }}>
                <Pic name={foodPic(f.name, f.category)} size={48} />
                <span className="ep-group-text"><strong>{f.name}</strong>{under(f)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    );
  }

  const shown = parsed.filter((i) => !i.off);
  // Les aliments d'un même plat restent ensemble, sous son nom.
  const groups = shown.reduce<(typeof shown)[]>((all, i) => {
    const last = all.at(-1);
    if (last && last[0].dish === i.dish) last.push(i);
    else all.push([i]);
    return all;
  }, []);
  const sentenceRow = (i: (typeof parsed)[number]) => (
    <li key={i.text} className="ep-food-line">
      {i.food ? (
        <>
          <Pic name={foodPic(i.food.name, i.food.category)} size={48} />
          <button type="button" onClick={() => setChoosing(i.text)} className="ep-group-text text-left">
            <strong>{i.food.name}</strong>
            <small>{[countUnit(i.food) && sayQuantity(i.food, toNum(i.qty)), !quiet && `${Math.round(macrosFor(i.food, toNum(i.qty)).calories)} ${tr("kcal")}`].filter(Boolean).join(", ")}</small>
            {(warn?.(i.food) ?? []).length > 0 && <small data-warn>{warn!(i.food).join(", ")}</small>}
          </button>
          <label className="ep-food-qty">
            <input inputMode="decimal" value={i.qty} onFocus={(e) => e.currentTarget.select()} onChange={(e) => fix(i.text, { grams: e.target.value })} aria-label={`${tr("Grammes de")} ${i.food.name}`} />
            <span>g</span>
          </label>
        </>
      ) : (
        <span className="ep-group-text"><strong>{i.text}</strong><small>{tr("Pas trouvé. Écris-le autrement, ou cherche-le seul.")}</small></span>
      )}
      <button type="button" aria-label={`${tr("Retirer")} ${i.text}`} onClick={() => fix(i.text, { off: true })} className="ep-food-x"><X size={18} /></button>
    </li>
  );
  const showSentence = tab === "aliments" && sentence && parsed.length > 0;
  return (
    <Sheet
      title={tr(slotLabel(slot))}
      subtitle={dayLabel}
      onClose={onClose}
      footer={
        showSentence ? (
          <button type="button" disabled={busy || ready.length === 0} onClick={() => onAddFoods(ready)} className="ep-btn-primary w-full">
            {ready.length && !quiet ? `${tr("Ajouter")}, ${frNumber(readyKcal)} ${tr("kcal")}` : tr("Ajouter")}
          </button>
        ) : added.length > 0 ? (
          <button type="button" onClick={onClose} className="ep-btn-primary w-full">{tr("Terminé")}</button>
        ) : undefined
      }
    >
      {scanning && <BarcodeScannerModal onScan={handleScan} onClose={() => setScanning(false)} />}
      <div className="flex gap-2 mb-4">
        <label className="ep-food-field">
          <Search size={20} aria-hidden />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setTab("aliments");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && showSentence && ready.length) onAddFoods(ready);
            }}
            placeholder={mic.listening ? tr("Je t'écoute…") : tr("2 œufs, 100 g de riz…")}
            aria-label={tr("Dis ce que tu as mangé, ou cherche un aliment")}
            autoComplete="off"
          />
          {query ? (
            <button type="button" aria-label={tr("Effacer")} onClick={() => { setQuery(""); setFixes({}); }}><X size={18} /></button>
          ) : mic.supported ? (
            <button type="button" aria-label={tr("Dicter mon repas")} aria-pressed={mic.listening} onClick={mic.toggle}><Mic size={20} /></button>
          ) : null}
        </label>
        <button type="button" onClick={() => setScanning(true)} aria-label={tr("Scanner un code-barres")} className="ep-round-btn" style={{ width: 52, height: 52 }}><ScanBarcode size={22} /></button>
      </div>
      {onSlot && (
        <div className="ep-seg mb-4" role="group" aria-label={tr("Repas")}>
          {FREE_SLOTS.map((x) => <button key={x.key} type="button" aria-pressed={slot === x.key} onClick={() => onSlot(x.key)}>{tr(x.label)}</button>)}
        </div>
      )}
      {error && <p role="alert" className="text-[15px] text-(--ep-bad) mb-3">{tr(error)}</p>}
      {scanMsg && <p role="status" className="text-[15px] text-(--ep-muted) mb-3">{tr(scanMsg)}</p>}
      {added.length > 0 && <p role="status" className="text-[15px] text-(--ep-ok) mb-3">{tr("Ajouté")} : {added.join(", ")}</p>}

      {!query && (
        <div className="ep-chips mb-4">
          {tabs.map(({ key, label }) => (
            <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className="ep-chip">{label}</button>
          ))}
        </div>
      )}

      {showSentence && (
        <>
          {shown.some((i) => i.food && !i.sure && fixes[i.text]?.grams == null) && <p className="text-[15px] text-(--ep-muted) mb-3">{tr("Vérifie les quantités, elles sont estimées.")}</p>}
          {groups.map((g) => (
            <section key={g[0].text} className="mb-5">
              {g[0].dish && <h3 className="ep-food-h first-letter:uppercase">{g[0].dish}</h3>}
              <ul className="ep-group">{g.map(sentenceRow)}</ul>
            </section>
          ))}
        </>
      )}

      {tab === "aliments" && !sentence && (
        <>
          {!query && added.length === 0 && pastMeals.length > 0 && (
            <section className="mb-6">
              <h3 className="ep-food-h">{tr("Comme la dernière fois")}</h3>
              <ul className="ep-group">
                {pastMeals.map((m) => (
                  <li key={m.key}>
                    <button type="button" disabled={busy} onClick={() => onAddFoods(m.items)} className="ep-food-pick">
                      <Pic name={foodPic(m.items[0]?.food.name, m.items[0]?.food.category)} size={48} />
                      <span className="ep-group-text">
                        <strong>{m.items.map((i) => i.food.name).join(", ")}</strong>
                        <small className="first-letter:uppercase">{m.label}{!quiet && `, ${Math.round(m.items.reduce((t, i) => t + macrosFor(i.food, i.grams).calories, 0))} ${tr("kcal")}`}</small>
                      </span>
                      <Plus size={20} aria-hidden className="text-(--ep-accent) flex-shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!query && <h3 className="ep-food-h">{tr(results.some(known) ? "Tes aliments" : "Aliments courants")}</h3>}
          {foods.length === 0 && <div className="ep-skeleton" style={{ height: 240, borderRadius: 24 }} />}
          {results.length > 0 && (
            <ul className="ep-group">
              {results.map((f) => (
                <li key={f.id} className="ep-food-line">
                  <Pic name={foodPic(f.name, f.category)} size={48} />
                  <button type="button" onClick={() => pick(f)} className="ep-group-text text-left">
                    <strong>{f.name}</strong>
                    {under(f)}
                  </button>
                  {/* Ajout en un tap avec la quantité habituelle (plan, sinon dernière fois). */}
                  <button type="button" disabled={busy} onClick={() => addOne(f, defaultGrams(f))} aria-label={`${tr("Ajouter")} ${f.name} ${defaultGrams(f)} g`} className="ep-pill-btn">
                    + {defaultGrams(f)} g
                  </button>
                </li>
              ))}
            </ul>
          )}
          {query.trim().length >= 3 && (
            <section className={results.length ? "mt-5" : ""}>
              {results.length === 0 && foods.length > 0 && <p className="text-[15px] text-(--ep-muted) mb-3">{tr("Rien de ce nom chez toi.")}</p>}
              {brands?.q !== query.trim() ? (
                <button type="button" onClick={searchBrands} className="ep-btn-secondary w-full">{tr("Chercher dans les marques")}</button>
              ) : brands.state === "loading" ? (
                <p role="status" className="text-[15px] text-(--ep-muted)">{tr("Recherche…")}</p>
              ) : brands.foods.length > 0 ? (
                <>
                  <h3 className="ep-food-h">{tr("Dans les marques")}</h3>
                  <ul className="ep-group">
                    {brands.foods.map((f) => (
                      <li key={f.name}>
                        <button type="button" onClick={() => pickBrand(f)} className="ep-food-pick">
                          <Pic name={foodPic(f.name, f.category)} size={48} />
                          <span className="ep-group-text"><strong>{f.name}</strong>{!quiet && <small>{f.calories_per_100} {tr("kcal/100 g")}, {f.proteins_per_100} g {tr("de protéines")}</small>}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <div>
                  <p className="text-[15px] text-(--ep-muted) mb-3">{brands.state === "error" ? tr("La recherche n'a pas répondu.") : tr("Rien trouvé dans les marques.")}</p>
                  {!quiet && <button type="button" onClick={() => { setQuick((q) => ({ ...q, name: query })); setQuery(""); setTab("rapide"); }} className="ep-btn-secondary w-full">{tr("Noter juste les calories")}</button>}
                </div>
              )}
            </section>
          )}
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
                <h3 className="ep-food-h">{s.title}</h3>
                {s.list.map((meal) => {
                  const t = planTotals(meal.items);
                  return (
                    <button
                      key={meal.key}
                      type="button"
                      disabled={busy}
                      onClick={() => onAddFoods(meal.items.map((i) => ({ food: i.food, grams: i.grams, planMealId: i.planMealId })))}
                      className="ep-tile mb-2 disabled:opacity-50"
                    >
                      <p className="text-[17px] font-semibold tracking-tight text-(--ep-strong)">{meal.label}</p>
                      <p className="text-[14px] leading-snug text-(--ep-muted) mt-0.5 line-clamp-2">{meal.items.map((i) => `${i.food.name} ${i.grams} g`).join(", ")}</p>
                      {!quiet && <p className="text-[14px] text-(--ep-ink) mt-1">
                        {Math.round(t.calories)}{" "}{tr("kcal · P")}{" "}{Math.round(t.proteins)} · G {Math.round(t.carbs)} · L {Math.round(t.fats)}
                      </p>}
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
            <p className="text-[20px] font-semibold tracking-tight text-(--ep-strong)">{recipe.name}</p>
            {!quiet && <p className="text-[15px] text-(--ep-muted) mt-1">
              {tr("Par portion :")}{" "}{recipe.kcal}{" "}{tr("kcal · P")}{" "}{recipe.protein} · G {recipe.carbs} · L {recipe.fat}
            </p>}
            <p className="ep-food-h mt-5">{tr("Portions")}</p>
            <div className="flex gap-1.5">
              {[0.5, 1, 1.5, 2].map((v) => (
                <button key={v} type="button" onClick={() => setServings(v)} aria-pressed={servings === v} className="ep-chip">
                  {String(v).replace(".", ",")}
                </button>
              ))}
            </div>
            <div className="flex gap-2 mt-5">
              <button type="button" onClick={() => setRecipe(null)} className="ep-btn-secondary">
                {tr("Retour")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onAddPortion({ name: recipe.name, kind: "recette", kcal: recipe.kcal, protein: recipe.protein, carbs: recipe.carbs, fat: recipe.fat, servings })}
                className="ep-btn-primary flex-1"
              >
                {tr("Ajouter")}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative mb-2.5">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-(--ep-muted)" />
              <input value={recipeQuery} onChange={(e) => setRecipeQuery(e.target.value)} placeholder={tr("Chercher une recette")} aria-label={tr("Chercher une recette")} className={`${input} pl-11`} />
            </div>
            <div className="ep-chips mb-3">
              {RECIPE_MEALS.map((m) => (
                <button key={m.key} type="button" onClick={() => setRecipeMeal(m.key)} aria-pressed={recipeMeal === m.key} className="ep-chip">
                  {m.label}
                </button>
              ))}
            </div>
            <div className="space-y-0.5">
              {recipeResults.map((r) => (
                <button key={`${r.source}-${r.id}`} type="button" onClick={() => { setRecipe(r); setServings(1); }} className="w-full text-left px-1 py-3">
                  <p className="text-[16px] text-(--ep-strong) font-medium leading-tight">
                    {r.name}
                    {r.source === "communaute" && <span className="ml-2 text-[13px] text-(--ep-muted)">{tr("Communauté")}</span>}
                  </p>
                  {!quiet && <p className="text-[14px] leading-snug text-(--ep-muted) mt-0.5">
                    {r.kcal}{" "}{tr("kcal · P")}{" "}{r.protein} · G {r.carbs} · L {r.fat}
                  </p>}
                </button>
              ))}
              {recipeResults.length === 0 && <p className="text-sm text-(--ep-muted) py-4 text-center">{tr("Aucune recette.")}</p>}
            </div>
          </>
        ))}

      {tab === "repas" && (
        <ul className="ep-group">
          {savedMeals.map((meal) => {
            const items = meal.saved_meal_items.filter((i) => i.foods);
            const kcal = items.reduce((s, i) => s + macrosFor(i.foods!, i.quantity_g).calories, 0);
            return (
              <li key={meal.id} {...(onForgetMeal ? hold(meal) : {})}>
                <button type="button" disabled={busy || items.length === 0} onClick={() => onAddFoods(items.map((i) => ({ food: i.foods!, grams: i.quantity_g })))} className="ep-food-pick">
                  <Pic name={foodPic(items[0]?.foods?.name ?? meal.name, items[0]?.foods?.category)} size={48} />
                  <span className="ep-group-text"><strong>{meal.name}</strong><small>{items.length}{" "}{tr(items.length > 1 ? "aliments" : "aliment")}{!quiet && `, ${Math.round(kcal)} ${tr("kcal")}`}</small></span>
                  <Plus size={20} aria-hidden className="text-(--ep-accent) flex-shrink-0" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {holdMenu}

      {tab === "rapide" && (
        <div className="space-y-2.5">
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
              <input key={k} value={quick[k]} onChange={(e) => setQuick({ ...quick, [k]: e.target.value })} inputMode="decimal" placeholder={tr(label)} aria-label={tr(label)} className={input} />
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
            className="ep-btn-primary w-full"
          >
            {tr("Ajouter")}
          </button>
        </div>
      )}
    </Sheet>
  );
}
