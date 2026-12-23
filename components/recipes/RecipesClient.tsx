"use client";

import Glyph from "@/components/ui/Glyph";
import { useT } from "@/components/i18n/I18nProvider";
import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search, Clock, MapPin, Flame, ChevronDown, X, UtensilsCrossed,
  Plus, Heart, Trash2, Wand2, BookOpen, Lock, Sparkles, CalendarPlus, Check, Pencil, Copy,
} from "lucide-react";
import { hasUnlocked, FEATURE_UNLOCK_POINTS } from "@/lib/gamification-types";
import {
  RECIPES,
  MEAL_LABELS,
  DIET_LABELS,
  PHASE_LABELS,
  SEASON_LABELS,
  TEMP_LABELS,
  ALLERGEN_LABELS,
  PRICE_LABELS,
  type Recipe,
  type MealType,
  type Diet,
  type Phase,
  type Season,
  type Temp,
  type Allergen,
} from "@/lib/recipes-data";
import type { CommunityRecipe } from "@/utils/community-recipes";
import { scaleIngredient, clampPortions, PORTIONS_MAX } from "@/lib/recipe-portions";
import type { CommunityRecipeInput } from "@/app/dashboard/client/recettes/actions";
import type { Food } from "@/utils/nutrition";
import { calculateNutrients } from "@/utils/nutrition-utils";
import AddRecipeForm from "@/components/recipes/AddRecipeForm";
import MealCreatorWizard from "@/components/recipes/MealCreatorWizard";
import { MACRO_PROFILE_LABELS, type MacroProfile } from "@/lib/meal-creator";
import { todayInParis } from "@/lib/dates";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { nutritionSource, NUTRITION_SOURCE_LABEL, applySwaps, totalsOf, type FoodUse } from "@/lib/recipe-nutrition";
import { FAVORITES, collectionNames, collectionsOf, toggleInCollection, type RecipeCollections } from "@/lib/recipe-collections";
import { similarFoods } from "@/lib/nutrition-engine";

// Le créateur de repas connaît le créneau food_logs (breakfast/lunch/...)
// alors que les recettes utilisent leur propre typage MealType
// (petit-dej/dejeuner/...) — correspondance directe où elle existe,
// approximation raisonnable sinon (collation → après-midi, dessert → dîner,
// le moment le plus courant pour un dessert).
const MEAL_TO_SLOT: Record<MealType, string> = {
  "petit-dej": "breakfast",
  dejeuner: "lunch",
  diner: "dinner",
  collation: "afternoon",
  "pre-training": "preworkout",
  "post-training": "postworkout",
  dessert: "dinner",
};

// Retour direct 2026-09-10 ("ameliore encore plus l'onglet [recettes]") :
// prepMinutes/price étaient déjà affichés sur chaque carte mais jamais
// filtrables, alors que "j'ai 10 minutes" ou "petit budget" sont des
// contraintes réelles aussi fréquentes que le régime ou la saison. Même
// principe de bucket que PrepTime dans le générateur (lib/meal-creator.ts),
// pour rester cohérent entre les deux écrans.
type PrepBucket = "rapide" | "moyen" | "long";
const PREP_BUCKET_LABELS: Record<PrepBucket, string> = {
  rapide: "Rapide (≤ 15 min)",
  moyen: "Moyen (≤ 30 min)",
  long: "Long (> 30 min)",
};
function prepBucketOf(minutes: number): PrepBucket {
  if (minutes <= 15) return "rapide";
  if (minutes <= 30) return "moyen";
  return "long";
}
// FilterGroup n'accepte que des options string ; le budget de la recette
// (Recipe.price: 1|2|3) est donc converti en clé "1"|"2"|"3" pour l'UI.
const BUDGET_LABELS: Record<string, string> = {
  "1": PRICE_LABELS[1],
  "2": PRICE_LABELS[2],
  "3": PRICE_LABELS[3],
};

// Classe une recette par profil macro à partir de ses totaux kcal/P/G/L —
// calculé à la volée plutôt que d'exiger un tag manuel supplémentaire à la
// création, donc toujours cohérent avec les vrais chiffres de la recette.
// Une recette peut cocher plusieurs profils (ex. riche en protéines ET
// faible en glucides à la fois).
function classifyMacroProfiles(r: { kcal: number; protein: number; carbs: number; fat: number }): MacroProfile[] {
  if (!r.kcal) return ["equilibre"];
  const proteinPct = (r.protein * 4) / r.kcal;
  const carbPct = (r.carbs * 4) / r.kcal;
  const fatPct = (r.fat * 9) / r.kcal;
  const tags: MacroProfile[] = [];
  if (proteinPct >= 0.35) tags.push("riche_proteine");
  if (carbPct >= 0.5) tags.push("riche_glucide");
  if (carbPct < 0.2) tags.push("faible_glucide");
  if (fatPct >= 0.4) tags.push("riche_lipide");
  if (tags.length === 0) tags.push("equilibre");
  return tags;
}

interface DisplayRecipe extends Recipe {
  isCommunity: boolean;
  authorId: string | null;
  authorName: string | null;
  authorAvatarUrl: string | null;
  foodsUsed: { food_id: string; grams: number }[] | null;
}

function toDisplay(r: Recipe): DisplayRecipe {
  return { ...r, isCommunity: false, authorId: null, authorName: null, authorAvatarUrl: null, foodsUsed: null };
}

function communityToDisplay(r: CommunityRecipe): DisplayRecipe {
  return {
    id: r.id,
    name: r.name,
    meal: r.meal,
    diet: r.diet,
    phases: r.phases,
    season: r.season,
    temp: r.temp,
    texture: r.texture,
    price: r.price,
    region: r.region ?? "France entière",
    prepMinutes: r.prep_minutes,
    kcal: r.kcal,
    protein: r.protein,
    carbs: r.carbs,
    fat: r.fat,
    allergens: r.allergens,
    ingredients: r.ingredients,
    steps: r.steps,
    tip: r.tip ?? "",
    isCommunity: true,
    authorId: r.author_id,
    authorName: r.author_name,
    authorAvatarUrl: r.author_avatar_url,
    foodsUsed: r.foods_used ?? null,
  };
}

// ── Filter chip ─────────────────────────────────────────────────────────────

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap border transition-colors ${
        active
          ? "bg-(--ep-accent) border-(--ep-accent) text-(--ep-on-accent)"
          : "bg-(--ep-s1) border-(--ep-line)/25 text-(--ep-muted) hover:border-(--ep-line)/50 hover:text-(--ep-ink)/75"
      }`}
    >
      {children}
    </button>
  );
}

function FilterGroup<T extends string>({
  label,
  options,
  labels,
  selected,
  toggle,
}: {
  label: string;
  options: T[];
  labels: Record<string, string>;
  selected: Set<T>;
  toggle: (v: T) => void;
}) {
  return (
    <div className="mb-3">
      <p className="text-[11px] font-bold uppercase tracking-widest text-(--ep-muted) mb-1.5">
        {label}
      </p>
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {options.map((opt) => (
          <Chip key={opt} active={selected.has(opt)} onClick={() => toggle(opt)}>
            {labels[opt]}
          </Chip>
        ))}
      </div>
    </div>
  );
}

// ── Recipe card ───────────────────────────────────────────────────────────

function RecipeCard({
  recipe,
  expanded,
  onToggle,
  basePath,
  canDelete,
  onDelete,
  onEdit,
  onCopy,
  locked,
  recommended,
  onLogToday,
  foods = [],
  inCollections,
  allCollections,
  onToggleCollection,
}: {
  recipe: DisplayRecipe;
  expanded: boolean;
  onToggle: () => void;
  basePath: string;
  canDelete: boolean;
  onDelete: () => void;
  /** Fourni seulement à l'auteur de la recette. */
  onEdit?: () => void;
  /** Crée sa propre version à partir de cette recette (formulaire pré-rempli, nouvelle recette). */
  onCopy?: () => void;
  locked: boolean;
  recommended: boolean;
  /** Fourni + recipe.foodsUsed non vide = bouton "Loguer aujourd'hui" affiché. */
  onLogToday?: (uses?: FoodUse[]) => Promise<{ error?: string }>;
  /** Base d'aliments : active les remplacements sur les recettes aux aliments réels. */
  foods?: Food[];
  /** Collections où la recette est rangée ; absent = fonction indisponible (migration pas lancée). */
  inCollections?: string[];
  allCollections?: string[];
  onToggleCollection?: (name: string) => void;
}) {
  const tr = useT();
  const [newCollection, setNewCollection] = useState("");
  const [swaps, setSwaps] = useState<Record<number, FoodUse>>({});
  const [swapOpen, setSwapOpen] = useState<number | null>(null);
  const baseUses = recipe.foodsUsed ?? [];
  const uses = applySwaps(baseUses, swaps);
  const swapped = Object.keys(swaps).length > 0;
  const swappedTotals = swapped ? totalsOf(uses, foods) : null;
  const foodById = (id: string) => foods.find((f) => f.id === id);
  const [logging, setLogging] = useState(false);
  const [portions, setPortions] = useState(1);
  const [logged, setLogged] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);

  async function handleLogToday() {
    if (!onLogToday || logging) return;
    setLogging(true);
    setLogError(null);
    const result = await onLogToday(swapped ? uses : undefined);
    setLogging(false);
    if (result.error) {
      setLogError(result.error);
      return;
    }
    setLogged(true);
    setTimeout(() => setLogged(false), 3000);
  }
  if (locked) {
    return (
      <div className="bg-(--ep-s1) border border-amber-500/20 rounded-xl p-4 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center flex-shrink-0">
          <Lock size={15} className="text-amber-400" strokeWidth={1.8} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-(--ep-strong)/80 truncate">{recipe.name}</p>
          <p className="text-[11px] text-amber-300">
            {tr("Recette exclusive, débloquée à")}{" "}{FEATURE_UNLOCK_POINTS.exclusive_recipes}{" "}{tr("pts ou avec l'abonnement")}
          </p>
        </div>
        <Sparkles size={14} className="text-amber-500/40 flex-shrink-0" />
      </div>
    );
  }

  const tempAccent =
    recipe.temp === "chaud" ? "#f97316" : recipe.temp === "froid" ? "#38bdf8" : "var(--ep-violet)";

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl overflow-hidden flex flex-col h-full">
      <div style={{ height: 3, background: tempAccent, opacity: 0.6 }} />
      <button onClick={onToggle} className="w-full text-left p-4 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-bold text-(--ep-strong)">{recipe.name}</p>
              {recipe.isCommunity && (
                <span className="text-[11px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-(--ep-accent)/15 text-(--ep-accent) border border-(--ep-accent)/25 flex-shrink-0">
                  {tr("Communauté")}
                </span>
              )}
              {recipe.exclusive && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25 flex-shrink-0">
                  <Sparkles size={9} />{" "}{tr("Exclusive")}
                </span>
              )}
              {recommended && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-green-500/15 text-green-300 border border-green-500/25 flex-shrink-0">
                  <Sparkles size={9} />{" "}{tr("Recommandé pour toi")}
                </span>
              )}
            </div>
            {recipe.isCommunity && recipe.authorName && (
              <Link
                href={`${basePath}/profile/${recipe.authorId}`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1.5 text-[11px] text-(--ep-muted) hover:text-(--ep-ink)/60 transition-colors"
              >
                {recipe.authorAvatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={recipe.authorAvatarUrl}
                    alt=""
                    className="w-3.5 h-3.5 rounded-full object-cover flex-shrink-0"
                  />
                ) : (
                  <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-(--ep-accent) to-(--ep-line) flex-shrink-0" />
                )}
                {tr("par")}{" "}{recipe.authorName}
              </Link>
            )}
            <div className="flex items-center gap-3 mt-1.5 flex-wrap">
              <span className="text-[11px] text-(--ep-muted) flex items-center gap-1">
                <Clock size={11} strokeWidth={1.8} /> {recipe.prepMinutes}{" "}{tr("min")}
              </span>
              <span className="text-[11px] text-(--ep-muted) flex items-center gap-1">
                <MapPin size={11} strokeWidth={1.8} /> {recipe.region}
              </span>
              <span className="text-[11px] text-(--ep-muted)">{PRICE_LABELS[recipe.price]}</span>
              <span className="text-[11px] text-(--ep-muted) capitalize">{TEMP_LABELS[recipe.temp]}</span>
            </div>
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              <span className="text-[11px] font-bold text-(--ep-accent) flex items-center gap-1">
                <Flame size={11} strokeWidth={2} /> {recipe.kcal}{" "}{tr("kcal")}
              </span>
              <span className="text-[11px] text-(--ep-muted)">P {recipe.protein}g</span>
              <span className="text-[11px] text-(--ep-muted)">G {recipe.carbs}g</span>
              <span className="text-[11px] text-(--ep-muted)">L {recipe.fat}g</span>
              {classifyMacroProfiles(recipe)
                .filter((p) => p !== "equilibre")
                .map((p) => (
                  <span key={p} className="text-[11px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-(--ep-line)/20 text-(--ep-muted) border border-(--ep-line)/20">
                    {MACRO_PROFILE_LABELS[p]}
                  </span>
                ))}
            </div>
          </div>
          <ChevronDown
            size={16}
            className={`text-(--ep-muted) flex-shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-(--ep-line)/15 pt-3">
          <div className="flex items-center gap-1.5 flex-wrap mb-3">
            {recipe.diet.map((d) => (
              <span key={d} className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-(--ep-line)/15 text-(--ep-muted)">
                {DIET_LABELS[d]}
              </span>
            ))}
            {recipe.phases.map((p) => (
              <span key={p} className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 border border-green-500/20">
                {PHASE_LABELS[p]}
              </span>
            ))}
            {recipe.season.map((s) => (
              <span key={s} className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                {SEASON_LABELS[s]}
              </span>
            ))}
            {recipe.texture.map((t) => (
              <span key={t} className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-(--ep-ink)/5 text-(--ep-muted)">
                {t}
              </span>
            ))}
          </div>

          {recipe.allergens.length > 0 && (
            <p className="text-[11px] text-(--ep-muted) mb-3">
              <span className="font-bold text-(--ep-muted)">{tr("Allergènes :")}{" "}</span>
              {recipe.allergens.map((a) => ALLERGEN_LABELS[a]).join(", ")}
            </p>
          )}

          {recipe.isCommunity && (
            <p className="text-[11px] text-(--ep-muted) mb-3">
              {tr(NUTRITION_SOURCE_LABEL[nutritionSource(recipe)])}
              {nutritionSource(recipe) === "auteur" ? ` · ${tr("à vérifier")}` : ""}
            </p>
          )}

          <div className="flex items-center gap-2 flex-wrap mb-3">
            <span className="text-[11px] font-bold uppercase tracking-widest text-(--ep-muted)">{tr("Portions")}</span>
            <div className="flex items-center rounded-lg border border-(--ep-line)/25">
              <button
                onClick={(e) => { e.stopPropagation(); setPortions((n) => clampPortions(n - 1)); }}
                disabled={portions <= 1}
                aria-label={tr("Une portion de moins")}
                className="min-w-[36px] min-h-[36px] text-sm font-bold text-(--ep-ink)/60 disabled:opacity-30"
              >−</button>
              <span className="min-w-[24px] text-center text-xs font-bold text-(--ep-strong)" aria-live="polite">{portions}</span>
              <button
                onClick={(e) => { e.stopPropagation(); setPortions((n) => clampPortions(n + 1)); }}
                disabled={portions >= PORTIONS_MAX}
                aria-label={tr("Une portion de plus")}
                className="min-w-[36px] min-h-[36px] text-sm font-bold text-(--ep-ink)/60 disabled:opacity-30"
              >+</button>
            </div>
            {portions > 1 && (
              <span className="text-[11px] text-(--ep-muted)">
                {tr("Total :")}{" "}{recipe.kcal * portions}{" "}{tr("kcal")} · P {recipe.protein * portions}g · G {recipe.carbs * portions}g · L {recipe.fat * portions}g
              </span>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-(--ep-muted) mb-1.5">{tr("Ingrédients")}</p>
              <ul className="space-y-1">
                {recipe.ingredients.map((ing, i) => (
                  <li key={i} className="text-xs text-(--ep-ink)/65 flex gap-2">
                    <span className="text-(--ep-accent)">•</span> {scaleIngredient(ing, portions)}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-(--ep-muted) mb-1.5">{tr("Préparation")}</p>
              <ol className="space-y-1">
                {recipe.steps.map((step, i) => (
                  <li key={i} className="text-xs text-(--ep-ink)/65 flex gap-2">
                    <span className="text-(--ep-accent) font-bold">{i + 1}.</span> {step}
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {onToggleCollection && inCollections && allCollections && (
            <div className="mt-3 pt-3 border-t border-(--ep-line)/10" onClick={(e) => e.stopPropagation()}>
              <p className="text-[11px] font-bold uppercase tracking-widest text-(--ep-muted) mb-1.5">{tr("Ranger dans")}</p>
              <div className="flex flex-wrap gap-1.5 items-center">
                {allCollections.filter((n) => n !== FAVORITES).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onToggleCollection(n)}
                    aria-pressed={inCollections.includes(n)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                      inCollections.includes(n)
                        ? "bg-(--ep-accent) border-(--ep-accent) text-(--ep-on-accent)"
                        : "bg-(--ep-s2) border-(--ep-line)/25 text-(--ep-muted)"
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const n = newCollection.trim();
                    if (!n) return;
                    if (!inCollections.includes(n)) onToggleCollection(n);
                    setNewCollection("");
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    value={newCollection}
                    onChange={(e) => setNewCollection(e.target.value.slice(0, 40))}
                    placeholder={tr("Nouvelle collection")}
                    aria-label={tr("Nouvelle collection")}
                    enterKeyHint="done"
                    className="w-36 bg-(--ep-s2) border border-(--ep-line)/25 rounded-full px-2.5 py-1 text-[11px] text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/60"
                  />
                  {newCollection.trim() && (
                    <button type="submit" aria-label={tr("Créer")} className="text-(--ep-accent)"><Plus size={14} /></button>
                  )}
                </form>
              </div>
            </div>
          )}

          {baseUses.length > 0 && foods.length > 0 && (
            <div className="mt-3 pt-3 border-t border-(--ep-line)/10" onClick={(e) => e.stopPropagation()}>
              <p className="text-[11px] font-bold uppercase tracking-widest text-(--ep-muted) mb-1.5">{tr("Remplacer un aliment")}</p>
              <ul className="space-y-1">
                {uses.map((u, i) => {
                  const f = foodById(u.food_id);
                  if (!f) return null;
                  const options = swapOpen === i ? similarFoods(foodById(baseUses[i].food_id) ?? f, baseUses[i].grams, foods, 5) : [];
                  return (
                    <li key={i} className="text-xs text-(--ep-ink)/65">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSwapOpen(swapOpen === i ? null : i)}
                          className={`text-left flex-1 min-h-[32px] ${swaps[i] ? "text-(--ep-accent)" : ""}`}
                        >
                          {Math.round(u.grams * portions)} g · {f.name}
                        </button>
                        {swaps[i] && (
                          <button
                            type="button"
                            onClick={() => setSwaps((prev) => { const n = { ...prev }; delete n[i]; return n; })}
                            className="text-[11px] text-(--ep-muted) hover:text-(--ep-accent)"
                          >
                            {tr("Annuler")}
                          </button>
                        )}
                      </div>
                      {options.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-1 mb-1">
                          {options.map((o) => (
                            <button
                              key={o.food.id}
                              type="button"
                              onClick={() => {
                                setSwaps((prev) => ({ ...prev, [i]: { food_id: o.food.id, grams: o.grams } }));
                                setSwapOpen(null);
                              }}
                              className="px-2.5 py-1 rounded-full text-[11px] border border-(--ep-line)/25 bg-(--ep-s2) hover:border-(--ep-accent)/60"
                            >
                              {o.grams} g {o.food.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {swappedTotals && (
                <p className="text-[11px] font-bold text-(--ep-strong) mt-1.5">
                  {tr("Avec tes remplacements :")}{" "}{swappedTotals.kcal * portions}{" "}{tr("kcal")} · P {swappedTotals.protein * portions}g · G {swappedTotals.carbs * portions}g · L {swappedTotals.fat * portions}g
                </p>
              )}
            </div>
          )}

          {recipe.tip && (
            <p className="text-xs text-(--ep-muted) italic mt-3 pt-3 border-t border-(--ep-line)/10">
              <Glyph value="💡" /> {recipe.tip}
            </p>
          )}

          <div className="flex items-center gap-4 mt-3 flex-wrap">
            {onLogToday && recipe.foodsUsed && recipe.foodsUsed.length > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleLogToday();
                }}
                disabled={logging}
                title={tr("Ajoute chaque ingrédient de cette recette à ton journal alimentaire d'aujourd'hui")} aria-label={tr("Ajoute chaque ingrédient de cette recette à ton journal alimentaire d'aujourd'hui")}
                className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest transition-colors ${
                  logged ? "text-green-400" : "text-(--ep-accent) hover:text-(--ep-accent-hi)"
                } disabled:opacity-50`}
              >
                {logged ? <Check size={11} /> : <CalendarPlus size={11} />}
                {logged ? tr("Ajouté au journal") : logging ? tr("Ajout…") : tr("Loguer aujourd'hui")}
              </button>
            )}
            {onToggleCollection && inCollections && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCollection(FAVORITES);
                }}
                aria-pressed={inCollections.includes(FAVORITES)}
                className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest transition-colors ${
                  inCollections.includes(FAVORITES) ? "text-(--ep-accent)" : "text-(--ep-muted) hover:text-(--ep-accent)"
                }`}
              >
                <Heart size={11} fill={inCollections.includes(FAVORITES) ? "currentColor" : "none"} />{" "}
                {inCollections.includes(FAVORITES) ? tr("Dans mes favoris") : tr("Favori")}
              </button>
            )}
            {logError && <p className="text-[11px] text-red-400">{logError}</p>}
            {onEdit && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit();
                }}
                className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-accent) transition-colors"
              >
                <Pencil size={11} />{" "}{tr("Modifier")}
              </button>
            )}
            {onCopy && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onCopy();
                }}
                title={tr("Copie cette recette dans un formulaire pour l'adapter et la publier à ton nom")}
                className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-accent) transition-colors"
              >
                <Copy size={11} />{" "}{tr("Faire ma version")}
              </button>
            )}
            {canDelete && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-(--ep-muted) hover:text-red-400 transition-colors"
              >
                <Trash2 size={11} />{" "}{tr("Supprimer ma recette")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main client component ──────────────────────────────────────────────────

/** Champs du formulaire à partir d'une recette affichée (modifier ou faire sa version). */
function recipeToInput(r: DisplayRecipe): CommunityRecipeInput {
  return {
    name: r.name,
    meal: r.meal,
    diet: r.diet,
    phases: r.phases,
    season: r.season,
    temp: r.temp,
    texture: r.texture,
    price: r.price,
    region: r.region,
    prep_minutes: r.prepMinutes,
    kcal: r.kcal,
    protein: r.protein,
    carbs: r.carbs,
    fat: r.fat,
    allergens: r.allergens,
    ingredients: r.ingredients,
    steps: r.steps,
    tip: r.tip,
  };
}

export default function RecipesClient({
  communityRecipes,
  foods: initialFoods,
  currentUserId,
  isCoach,
  points,
  isSubscribed,
  createRecipe,
  updateRecipe,
  deleteRecipe,
  createCustomFood,
  addFoodLog,
  presetDiet,
  presetAllergens,
  recommendedPhase,
  checkGenerationQuota,
  initialSearch,
  initialCollections = null,
  saveCollections,
}: {
  communityRecipes: CommunityRecipe[];
  foods: Food[];
  currentUserId: string;
  isCoach: boolean;
  points: number;
  isSubscribed: boolean;
  createRecipe: (input: CommunityRecipeInput) => Promise<{ error?: string; id?: string; kcal?: number }>;
  updateRecipe?: (id: string, input: CommunityRecipeInput) => Promise<{ error?: string; id?: string; kcal?: number; foodsKept?: boolean }>;
  deleteRecipe: (id: string) => Promise<{ error?: string }>;
  checkGenerationQuota?: () => Promise<{ allowed: boolean; message?: string }>;
  createCustomFood: (params: {
    name: string;
    category: string;
    calories_per_100: number;
    proteins_per_100: number;
    carbs_per_100: number;
    fats_per_100: number;
    fibers_per_100: number;
  }) => Promise<{ food?: Food; error?: string }>;
  // Fournie côté client uniquement (addFoodLog exige un compte client, voir
  // requireClient()) — active le bouton "Loguer aujourd'hui" sur les
  // recettes issues du créateur de repas (aliments réels connus).
  addFoodLog?: (params: {
    foodId: string | null;
    mealSlot: string;
    quantityG: number;
    calories: number;
    proteins: number;
    carbs: number;
    fats: number;
    loggedAt: string;
  }) => Promise<{ id?: string; error?: string }>;
  // Régime/allergies déjà connus via la fiche client — évite de reposer ces
  // questions dans le créateur de recette quand le coach les a déjà remplies.
  presetDiet?: Diet | null;
  presetAllergens?: Allergen[] | null;
  // Phase nutritionnelle déduite de profiles.goal (voir goalToPhase) — sert
  // à faire remonter les recettes pertinentes pour le client, jamais utilisé
  // côté coach qui parcourt le catalogue pour plusieurs clients différents.
  recommendedPhase?: Phase | null;
  // Arrivée depuis la palette de commande (?q=, voir CommandPalette.tsx
  // libraryHref) : pré-remplit la recherche interne pour sauter directement
  // à la recette visée plutôt que d'atterrir sur le catalogue complet non
  // filtré.
  initialSearch?: string;
  /** null = table pas encore créée (migration 20261216) : fonction cachée. */
  initialCollections?: RecipeCollections | null;
  saveCollections?: (c: RecipeCollections) => Promise<{ error?: string }>;
}) {
  const tr = useT();
  const [collections, setCollections] = useState<RecipeCollections | null>(initialCollections);
  const [activeCollection, setActiveCollection] = useState<string | null>(null);
  const [collectionError, setCollectionError] = useState<string | null>(null);
  const canCollect = !!collections && !!saveCollections;

  // Instantané : l'interface change tout de suite, retour arrière si l'enregistrement échoue.
  function toggleCollection(name: string, recipeId: string) {
    if (!collections || !saveCollections) return;
    const before = collections;
    const next = toggleInCollection(collections, name, recipeId);
    setCollections(next);
    setCollectionError(null);
    saveCollections(next).then((res) => {
      if (res.error) {
        setCollections(before);
        setCollectionError(res.error);
      }
    });
  }
  const basePath = isCoach ? "/dashboard/coach" : "/dashboard/client";
  const recipesUnlocked = isCoach || hasUnlocked("exclusive_recipes", points, isSubscribed);

  // Une recette "recommandée" correspond au régime ET à la phase déduits du
  // profil du client (jamais pour le coach, qui parcourt le catalogue pour
  // plusieurs clients). Sans donnée de profil, personne n'est mis en avant :
  // le catalogue reste identique à avant.
  // MASTERCLASS (react-hooks/exhaustive-deps, 2026-08-16) : useCallback
  // plutôt qu'une fonction simple, pour que le useMemo plus bas (filtered)
  // puisse la lister honnêtement dans ses dépendances sans recalculer à
  // chaque rendu (une fonction déclarée dans le corps du composant change
  // d'identité à chaque rendu, ce que le useMemo ignorait silencieusement).
  const isRecommended = useCallback(
    (r: DisplayRecipe): boolean => {
      if (isCoach) return false;
      if (r.exclusive && !recipesUnlocked) return false;
      if (!presetDiet && !recommendedPhase) return false;
      const dietMatch = !presetDiet || r.diet.includes(presetDiet);
      const phaseMatch = !recommendedPhase || r.phases.includes(recommendedPhase);
      return dietMatch && phaseMatch;
    },
    [isCoach, recipesUnlocked, presetDiet, recommendedPhase]
  );
  const [foods, setFoods] = useState<Food[]>(initialFoods);
  const [tab, setTab] = useState<"bibliotheque" | "creer">("bibliotheque");
  const [showAddForm, setShowAddForm] = useState(false);
  /** Recette de départ quand on fait sa version d'une recette existante. */
  const [addSeed, setAddSeed] = useState<CommunityRecipeInput | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const initialRecipes: DisplayRecipe[] = [
    ...communityRecipes.map(communityToDisplay),
    ...RECIPES.map(toDisplay),
  ];
  const [recipes, setRecipes] = useState<DisplayRecipe[]>(initialRecipes);

  const [search, setSearch] = useState(initialSearch ?? "");
  const [meals, setMeals] = useState<Set<MealType>>(new Set());
  const [diets, setDiets] = useState<Set<Diet>>(new Set());
  const [phases, setPhases] = useState<Set<Phase>>(new Set());
  const [seasons, setSeasons] = useState<Set<Season>>(new Set());
  const [temps, setTemps] = useState<Set<Temp>>(new Set());
  const [macroProfiles, setMacroProfiles] = useState<Set<MacroProfile>>(new Set());
  const [excludedAllergens, setExcludedAllergens] = useState<Set<Allergen>>(new Set());
  const [prepBuckets, setPrepBuckets] = useState<Set<PrepBucket>>(new Set());
  // FilterGroup est générique sur T extends string (les chips affichent
  // labels[opt]) — le budget de la recette est un nombre (1|2|3), donc
  // stocké ici comme string ("1"|"2"|"3") et reconverti au moment du
  // filtre plutôt que d'élargir la contrainte du composant partagé.
  const [budgets, setBudgets] = useState<Set<"1" | "2" | "3">>(new Set());
  // Arrivée depuis la palette de commande : ouvre directement la fiche visée
  // plutôt que de se contenter de filtrer la liste dessus.
  const [expandedId, setExpandedId] = useState<string | null>(() => {
    if (!initialSearch) return null;
    const q = initialSearch.trim().toLowerCase();
    return initialRecipes.find((r) => r.name.toLowerCase() === q)?.id ?? null;
  });
  const [showFilters, setShowFilters] = useState(false);

  function toggleSet<T>(setter: React.Dispatch<React.SetStateAction<Set<T>>>, value: T) {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    // Collection vidée entre-temps : on revient à toutes les recettes plutôt qu'à une liste vide.
    const inActive = activeCollection && collections?.[activeCollection]?.length ? new Set(collections[activeCollection]) : null;
    return recipes.filter((r) => {
      if (inActive && !inActive.has(r.id)) return false;
      if (q && !fuzzyMatchAny([r.name, ...r.ingredients], q)) return false;
      if (meals.size && !meals.has(r.meal)) return false;
      if (diets.size && !r.diet.some((d) => diets.has(d))) return false;
      if (phases.size && !r.phases.some((p) => phases.has(p))) return false;
      if (seasons.size && !r.season.some((s) => seasons.has(s) || s === "toute-saison")) return false;
      if (temps.size && !temps.has(r.temp)) return false;
      if (macroProfiles.size && !classifyMacroProfiles(r).some((p) => macroProfiles.has(p))) return false;
      if (excludedAllergens.size && r.allergens.some((a) => excludedAllergens.has(a))) return false;
      if (prepBuckets.size && !prepBuckets.has(prepBucketOf(r.prepMinutes))) return false;
      if (budgets.size && !budgets.has(String(r.price) as "1" | "2" | "3")) return false;
      return true;
    }).sort((a, b) => {
      const ra = isRecommended(a) ? 0 : 1;
      const rb = isRecommended(b) ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return a.name.localeCompare(b.name, "fr");
    });
  }, [recipes, search, meals, diets, phases, seasons, temps, macroProfiles, excludedAllergens, prepBuckets, budgets, isRecommended, activeCollection, collections]);

  const editingRecipe = editingId ? recipes.find((r) => r.id === editingId) ?? null : null;

  const recommendedCount = isCoach ? 0 : filtered.filter(isRecommended).length;

  const activeFilterCount =
    meals.size + diets.size + phases.size + seasons.size + temps.size + macroProfiles.size + excludedAllergens.size + prepBuckets.size + budgets.size;

  function resetFilters() {
    setMeals(new Set());
    setDiets(new Set());
    setPhases(new Set());
    setSeasons(new Set());
    setTemps(new Set());
    setMacroProfiles(new Set());
    setExcludedAllergens(new Set());
    setPrepBuckets(new Set());
    setBudgets(new Set());
  }

  async function handleDelete(id: string) {
    const res = await deleteRecipe(id);
    if (!res.error) {
      setRecipes((prev) => prev.filter((r) => r.id !== id));
    }
  }

  // Ajoute chaque aliment réel de la recette (foodsUsed, voir lib/meal-creator)
  // au journal alimentaire d'aujourd'hui — en parallèle, un seul log par
  // ingrédient plutôt qu'une entrée "recette" agrégée : cohérent avec le
  // reste du suivi, qui logue toujours au niveau aliment.
  async function handleLogRecipeToday(recipe: DisplayRecipe, override?: FoodUse[]): Promise<{ error?: string }> {
    const uses = override ?? recipe.foodsUsed;
    if (!addFoodLog || !uses || uses.length === 0) return {};
    // MASTERCLASS.md Axe L : UTC, pas Paris — entre minuit et 1h/2h du
    // matin, ça loguait la recette sous la date d'HIER (loggedAt), donc
    // invisible dans le suivi du jour (ClientNutritionView reçoit son
    // "today" correctement calculé côté serveur via todayInParis()) — même
    // classe de bug que les doublons déjà corrigés dans le tracker.
    const today = todayInParis();
    const slot = MEAL_TO_SLOT[recipe.meal];
    const results = await Promise.all(
      uses.map(({ food_id, grams }): Promise<{ id?: string; error?: string }> => {
        const food = foods.find((f) => f.id === food_id);
        if (!food) return Promise.resolve({});
        const n = calculateNutrients(food, grams);
        return addFoodLog({
          foodId: food.id,
          mealSlot: slot,
          quantityG: grams,
          calories: n.calories,
          proteins: n.proteins,
          carbs: n.carbs,
          fats: n.fats,
          loggedAt: today,
        });
      })
    );
    // MASTERCLASS.md Axe B : un repas loggue plusieurs aliments d'un coup —
    // si l'un d'eux échoue, ce n'était pas remonté et "Loggué ✓" s'affichait
    // quand même, alors que la journée était incomplète.
    const failed = results.find((r) => r.error);
    return failed ? { error: failed.error } : {};
  }

  return (
    <div>
      {/* Tabs */}
      <div className="flex gap-1 mb-5 border-b border-(--ep-line)/20 overflow-x-auto">
        {[
          { key: "bibliotheque" as const, label: tr("Bibliothèque"), icon: BookOpen },
          { key: "creer" as const, label: tr("Créateur de repas"), icon: Wand2 },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold uppercase tracking-widest transition-colors rounded-t-lg -mb-px whitespace-nowrap ${
              tab === key
                ? "text-(--ep-accent) border-b-2 border-(--ep-accent)"
                : "text-(--ep-muted) hover:text-(--ep-ink)/70"
            }`}
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      {tab === "creer" ? (
        <MealCreatorWizard
          foods={foods}
          createCustomFood={createCustomFood}
          onFoodCreated={(food) => setFoods((prev) => [food, ...prev])}
          presetDiet={presetDiet}
          presetAllergens={presetAllergens}
          checkGenerationQuota={checkGenerationQuota}
          onSaveRecipe={async (input) => {
            const res = await createRecipe(input);
            if (!res.error && res.id) {
              setRecipes((prev) => [
                communityToDisplay({
                  id: res.id!,
                  author_id: currentUserId,
                  author_name: "Toi",
                  author_avatar_url: null,
                  name: input.name,
                  meal: input.meal,
                  diet: input.diet,
                  phases: input.phases,
                  season: input.season,
                  temp: input.temp,
                  texture: input.texture,
                  price: input.price,
                  region: input.region,
                  prep_minutes: input.prep_minutes,
                  protein: input.protein,
                  carbs: input.carbs,
                  fat: input.fat,
                  allergens: input.allergens,
                  ingredients: input.ingredients,
                  steps: input.steps,
                  tip: input.tip,
                  kcal: res.kcal ?? input.kcal,
                  foods_used: input.foods_used ?? null,
                  created_at: new Date().toISOString(),
                }),
                ...prev,
              ]);
              // Switch to the library tab so the user sees their new recipe
              setTimeout(() => setTab("bibliotheque"), 1800);
            }
            return res;
          }}
        />
      ) : (
        <>
          {editingRecipe && updateRecipe && (
            <div className="mb-4">
              <AddRecipeForm
                foods={foods}
                key={editingRecipe.id}
                initial={recipeToInput(editingRecipe)}
                onCreate={async (input) => {
                  const res = await updateRecipe(editingRecipe.id, input);
                  if (!res.error) {
                    setRecipes((prev) =>
                      prev.map((r) =>
                        r.id === editingRecipe.id
                          ? {
                              ...r,
                              ...input,
                              prepMinutes: input.prep_minutes,
                              region: input.region || "France entière",
                              kcal: res.kcal ?? input.kcal,
                              foodsUsed: input.foods_used ?? (res.foodsKept ? r.foodsUsed : null),
                            }
                          : r
                      )
                    );
                  }
                  return res;
                }}
                onDone={() => setEditingId(null)}
              />
            </div>
          )}

          {showAddForm && (
            <div className="mb-4">
              <AddRecipeForm
                foods={foods}
                key={addSeed ? `copie-${addSeed.name}` : "nouvelle"}
                initial={addSeed ?? undefined}
                mode="create"
                onCreate={async (input) => {
                  const res = await createRecipe(input);
                  if (!res.error && res.id) {
                    setRecipes((prev) => [
                      communityToDisplay({
                        id: res.id!,
                        author_id: currentUserId,
                        author_name: "Toi",
                        author_avatar_url: null,
                        ...input,
                        kcal: res.kcal ?? input.kcal,
                        created_at: new Date().toISOString(),
                      }),
                      ...prev,
                    ]);
                  }
                  return res;
                }}
                onDone={() => {
                  setShowAddForm(false);
                  setAddSeed(null);
                }}
              />
            </div>
          )}

          {/* Recherche, filtres et ajout sur une seule ligne : la bibliothèque s'ouvre sur les recettes, créer est une action secondaire */}
          <div className="flex items-stretch gap-2 mb-3">
            <div className="relative flex-1 min-w-0">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-muted)" strokeWidth={1.8} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr("Rechercher une recette ou un ingrédient...")} aria-label={tr("Rechercher une recette ou un ingrédient...")}
                className="w-full h-full min-h-[44px] bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl pl-10 pr-4 py-2.5 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/40"
              />
            </div>
            <button
              onClick={() => setShowFilters((s) => !s)}
              aria-expanded={showFilters}
              className="flex items-center gap-1.5 min-h-[44px] bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl px-3.5 text-xs font-bold text-(--ep-ink)/70"
            >
              {tr("Filtres")}{activeFilterCount > 0 && ` (${activeFilterCount})`}
              <ChevronDown size={14} className={`text-(--ep-muted) transition-transform ${showFilters ? "rotate-180" : ""}`} />
            </button>
            {activeFilterCount > 0 && (
              <button onClick={resetFilters} aria-label={tr("Réinitialiser")} className="min-h-[44px] px-2.5 rounded-xl border border-(--ep-line)/20 text-(--ep-accent)">
                <X size={14} />
              </button>
            )}
            {!showAddForm && (
              <button
                onClick={() => {
                  setAddSeed(null);
                  setEditingId(null);
                  setShowAddForm(true);
                }}
                className="flex items-center gap-1.5 min-h-[44px] rounded-xl border border-(--ep-accent)/40 px-3.5 text-xs font-bold text-(--ep-accent) whitespace-nowrap"
              >
                <Plus size={14} />
                <span className="hidden sm:inline">{tr("Ajouter ma recette")}</span>
              </button>
            )}
          </div>

          {showFilters && (
            <div className="bg-(--ep-s2) border border-(--ep-line)/15 rounded-xl p-4 mb-4">
              <FilterGroup label={tr("Type de repas")} options={Object.keys(MEAL_LABELS) as MealType[]} labels={MEAL_LABELS} selected={meals} toggle={(v) => toggleSet(setMeals, v)} />
              <FilterGroup label={tr("Régime alimentaire")} options={Object.keys(DIET_LABELS) as Diet[]} labels={DIET_LABELS} selected={diets} toggle={(v) => toggleSet(setDiets, v)} />
              <FilterGroup label={tr("Phase nutritionnelle")} options={Object.keys(PHASE_LABELS) as Phase[]} labels={PHASE_LABELS} selected={phases} toggle={(v) => toggleSet(setPhases, v)} />
              <FilterGroup label={tr("Saison")} options={Object.keys(SEASON_LABELS).filter((s) => s !== "toute-saison") as Season[]} labels={SEASON_LABELS} selected={seasons} toggle={(v) => toggleSet(setSeasons, v)} />
              <FilterGroup label={tr("Température")} options={Object.keys(TEMP_LABELS) as Temp[]} labels={TEMP_LABELS} selected={temps} toggle={(v) => toggleSet(setTemps, v)} />
              <FilterGroup label={tr("Profil macro")} options={Object.keys(MACRO_PROFILE_LABELS) as MacroProfile[]} labels={MACRO_PROFILE_LABELS} selected={macroProfiles} toggle={(v) => toggleSet(setMacroProfiles, v)} />
              <FilterGroup label={tr("Exclure allergènes")} options={Object.keys(ALLERGEN_LABELS) as Allergen[]} labels={ALLERGEN_LABELS} selected={excludedAllergens} toggle={(v) => toggleSet(setExcludedAllergens, v)} />
              <FilterGroup label={tr("Temps de préparation")} options={["rapide", "moyen", "long"] as PrepBucket[]} labels={PREP_BUCKET_LABELS} selected={prepBuckets} toggle={(v) => toggleSet(setPrepBuckets, v)} />
              <FilterGroup label={tr("Budget")} options={["1", "2", "3"] as ("1" | "2" | "3")[]} labels={BUDGET_LABELS} selected={budgets} toggle={(v) => toggleSet(setBudgets, v)} />
            </div>
          )}

          <p className="text-[11px] font-bold uppercase tracking-widest text-(--ep-muted) mb-3 flex items-center gap-1.5 flex-wrap">
            {filtered.length}{" "}{tr("recette")}{filtered.length > 1 ? "s" : ""}
            {communityRecipes.length > 0 && (
              <span className="flex items-center gap-1 text-(--ep-accent)/70">
                <Heart size={10} />{" "}{tr("dont")}{" "}{communityRecipes.length}{" "}{tr("de la communauté")}
              </span>
            )}
            {recommendedCount > 0 && (
              <span className="flex items-center gap-1 text-green-400">
                <Sparkles size={10} />{" "}{tr("dont")}{" "}{recommendedCount}{" "}{tr("recommandées pour toi")}
              </span>
            )}
          </p>

          {canCollect && collections && Object.values(collections).some((ids) => ids.length > 0) && (
            <div className="flex gap-1.5 overflow-x-auto mb-3 -mx-1 px-1">
              {[null, ...collectionNames(collections)].map((n) => {
                const count = n ? (collections[n]?.length ?? 0) : null;
                if (n && count === 0) return null;
                const active = n === null ? !(activeCollection && (collections[activeCollection]?.length ?? 0) > 0) : activeCollection === n;
                return (
                  <button
                    key={n ?? "tout"}
                    type="button"
                    onClick={() => setActiveCollection(n)}
                    aria-pressed={active}
                    className={`whitespace-nowrap px-3 min-h-[32px] rounded-full text-[11px] font-bold border transition-colors ${
                      active ? "bg-(--ep-accent) border-(--ep-accent) text-(--ep-on-accent)" : "bg-(--ep-s1) border-(--ep-line)/25 text-(--ep-muted)"
                    }`}
                  >
                    {n === null ? tr("Toutes") : n === FAVORITES ? `♥ ${tr(FAVORITES)} · ${count}` : `${n} · ${count}`}
                  </button>
                );
              })}
            </div>
          )}
          {collectionError && <p className="text-[11px] text-red-400 mb-2">{collectionError}</p>}

          {filtered.length === 0 ? (
            <div className="bg-(--ep-s1) border border-dashed border-(--ep-line)/25 rounded-xl py-16 text-center">
              <UtensilsCrossed size={26} className="text-(--ep-ink)/15 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-sm text-(--ep-muted)">{tr("Aucune recette ne correspond à ces filtres.")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3" style={{ alignItems: "start" }}>
              {filtered.map((r) => (
                <RecipeCard
                  key={r.id}
                  recipe={r}
                  expanded={expandedId === r.id}
                  onToggle={() => setExpandedId((id) => (id === r.id ? null : r.id))}
                  basePath={basePath}
                  canDelete={r.isCommunity && (r.authorId === currentUserId || isCoach)}
                  onDelete={() => handleDelete(r.id)}
                  onEdit={
                    updateRecipe && r.isCommunity && r.authorId === currentUserId
                      ? () => {
                          setShowAddForm(false);
                          setEditingId(r.id);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }
                      : undefined
                  }
                  onCopy={
                    !(r.isCommunity && r.authorId === currentUserId) && !(r.exclusive && !recipesUnlocked)
                      ? () => {
                          setEditingId(null);
                          setAddSeed({ ...recipeToInput(r), name: `${r.name} (ma version)`.slice(0, 120) });
                          setShowAddForm(true);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }
                      : undefined
                  }
                  locked={!!r.exclusive && !recipesUnlocked}
                  recommended={isRecommended(r)}
                  onLogToday={!isCoach && addFoodLog ? (uses) => handleLogRecipeToday(r, uses) : undefined}
                  foods={foods}
                  inCollections={canCollect && collections ? collectionsOf(collections, r.id) : undefined}
                  allCollections={canCollect && collections ? collectionNames(collections) : undefined}
                  onToggleCollection={canCollect ? (name) => toggleCollection(name, r.id) : undefined}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
