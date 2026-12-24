"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Copy, Heart, Lock, Minus, Pencil, Plus, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { useConfirm } from "@/components/ui/ConfirmDialogProvider";
import { foodPic, type PicName } from "@/lib/pics";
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

const MEAL_PIC: Record<MealType, PicName> = {
  "petit-dej": "petitdej", dejeuner: "dejeuner", diner: "diner", collation: "collation", "pre-training": "haltere", "post-training": "gourde", dessert: "chocolat",
};
/** L'aliment qu'on lit dans le nom, sinon l'image du moment de la journée. */
function recipePic(name: string, meal: MealType): PicName {
  const food = foodPic(name);
  return food === "bol" ? MEAL_PIC[meal] : food;
}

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

// ── Filtres ───────────────────────────────────────────────────────────────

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
  const tr = useT();
  return (
    <fieldset className="ep-field">
      <legend>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button key={opt} type="button" className="ep-chip ep-chip-field" aria-pressed={selected.has(opt)} onClick={() => toggle(opt)}>
            {tr(labels[opt])}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

// ── Une recette dans la liste ─────────────────────────────────────────────

function RecipeRow({ recipe, locked, recommended, onOpen, hold }: { hold: object; recipe: DisplayRecipe; locked: boolean; recommended: boolean; onOpen: () => void }) {
  const tr = useT();
  const sub = locked
    ? `${tr("Débloquée à")} ${FEATURE_UNLOCK_POINTS.exclusive_recipes} ${tr("points")}`
    : `${recipe.prepMinutes} min, ${recipe.kcal} kcal, ${recipe.protein} g ${tr("de protéines")}`;
  return (
    <li>
      <button type="button" {...hold} onClick={onOpen} disabled={locked} className="ep-group-row" style={{ width: "100%", textAlign: "left" }}>
        <Pic name={recipePic(recipe.name, recipe.meal)} size={64} />
        <span className="ep-group-text">
          {recommended && <em>{tr("Pour toi")}</em>}
          <strong>{recipe.name}</strong>
          <small>{sub}</small>
        </span>
        {locked ? <Lock size={17} className="ep-tile-chev" aria-hidden /> : <ChevronRight size={18} className="ep-tile-chev" aria-hidden />}
      </button>
    </li>
  );
}

// ── La fiche d'une recette ────────────────────────────────────────────────

function RecipeSheet({
  recipe,
  onClose,
  basePath,
  canDelete,
  onDelete,
  onEdit,
  onCopy,
  onLogToday,
  foods = [],
  inCollections,
  allCollections,
  onToggleCollection,
}: {
  recipe: DisplayRecipe;
  onClose: () => void;
  basePath: string;
  canDelete: boolean;
  onDelete: () => void;
  /** Fourni seulement à l'auteur de la recette. */
  onEdit?: () => void;
  /** Crée sa propre version à partir de cette recette (formulaire pré-rempli, nouvelle recette). */
  onCopy?: () => void;
  /** Fourni + recipe.foodsUsed non vide = bouton « Noter ce repas » affiché. */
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
  const canLog = !!onLogToday && baseUses.length > 0;
  const favorite = !!inCollections?.includes(FAVORITES);
  const total = swappedTotals ?? recipe;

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

  return (
    <Sheet
      label={recipe.name}
      onClose={onClose}
      footer={(canLog || onToggleCollection) && (
        <>
          {logError && <p role="alert" className="text-[14px] text-(--ep-bad) mb-2">{logError}</p>}
          <div className="flex gap-2">
            {canLog && (
              <button type="button" onClick={handleLogToday} disabled={logging || logged} className="ep-btn-primary flex-1">
                {logged ? tr("Ajouté à ta journée") : logging ? tr("Ajout…") : tr("Noter ce repas")}
              </button>
            )}
            {onToggleCollection && (
              <button type="button" onClick={() => onToggleCollection(FAVORITES)} aria-pressed={favorite} className={canLog ? "ep-round-btn" : "ep-btn-secondary flex-1 inline-flex items-center justify-center gap-2"} style={canLog ? { width: 52, height: 52, background: "var(--ep-field)" } : undefined} aria-label={favorite ? tr("Retirer des favoris") : tr("Ajouter aux favoris")}>
                <Heart size={20} fill={favorite ? "var(--ep-accent)" : "none"} style={{ color: favorite ? "var(--ep-accent)" : undefined }} aria-hidden />
                {!canLog && (favorite ? tr("Dans tes favoris") : tr("Ajouter aux favoris"))}
              </button>
            )}
          </div>
        </>
      )}
    >
      <div className="ep-sheet-cover"><Pic name={recipePic(recipe.name, recipe.meal)} size={190} bare /></div>

      <h2 className="ep-sheet-title">{recipe.name}</h2>
      <p className="ep-sheet-sub">
        {[tr(MEAL_LABELS[recipe.meal]), `${recipe.prepMinutes} min`, recipe.region !== "France entière" ? recipe.region : null, PRICE_LABELS[recipe.price]].filter(Boolean).join(", ")}
      </p>
      {recipe.isCommunity && recipe.authorName && (
        <Link href={`${basePath}/profile/${recipe.authorId}`} className="inline-flex items-center gap-2 mt-2 min-h-[36px] text-[15px] text-(--ep-ink)">
          <span className="ep-avatar" style={{ width: 26, height: 26, fontSize: 11, overflow: "hidden" }}>
            {recipe.authorAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={recipe.authorAvatarUrl} alt="" className="w-full h-full object-cover" />
            ) : recipe.authorName.charAt(0).toUpperCase()}
          </span>
          {tr("par")} {recipe.authorName}
        </Link>
      )}

      <dl className="ep-facts">
        <div><dd>{total.kcal * portions}</dd><dt>kcal</dt></div>
        <div><dd>{total.protein * portions} g</dd><dt>{tr("Protéines")}</dt></div>
        <div><dd>{total.carbs * portions} g</dd><dt>{tr("Glucides")}</dt></div>
        <div><dd>{total.fat * portions} g</dd><dt>{tr("Lipides")}</dt></div>
      </dl>
      {recipe.isCommunity && nutritionSource(recipe) === "auteur" && (
        <p className="text-[14px] text-(--ep-muted) mt-2">{tr(NUTRITION_SOURCE_LABEL[nutritionSource(recipe)])}, {tr("à vérifier")}.</p>
      )}

      <section className="ep-sec">
        <div className="ep-sec-head">
          <h2>{tr("Ingrédients")}</h2>
          <div className="flex items-center gap-1" role="group" aria-label={tr("Portions")}>
            <button type="button" className="ep-round-btn" style={{ width: 40, height: 40 }} onClick={() => setPortions((n) => clampPortions(n - 1))} disabled={portions <= 1} aria-label={tr("Une portion de moins")}><Minus size={17} aria-hidden /></button>
            <span className="min-w-[76px] text-center text-[15px]" aria-live="polite">{portions} {portions > 1 ? tr("portions") : tr("portion")}</span>
            <button type="button" className="ep-round-btn" style={{ width: 40, height: 40 }} onClick={() => setPortions((n) => clampPortions(n + 1))} disabled={portions >= PORTIONS_MAX} aria-label={tr("Une portion de plus")}><Plus size={17} aria-hidden /></button>
          </div>
        </div>
        <ul className="ep-group" data-pics>
          {recipe.ingredients.map((ing, i) => (
            <li key={i} className="ep-group-row" style={{ minHeight: 60 }}>
              <Pic name={foodPic(ing)} size={42} />
              <span className="text-[16px] text-(--ep-ink)">{scaleIngredient(ing, portions)}</span>
            </li>
          ))}
        </ul>
        {recipe.allergens.length > 0 && (
          <p className="text-[14px] text-(--ep-muted) mt-3 px-1">{tr("Allergènes :")} {recipe.allergens.map((a) => tr(ALLERGEN_LABELS[a])).join(", ")}</p>
        )}
      </section>

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{tr("Préparation")}</h2></div>
        <ol className="ep-steps">
          {recipe.steps.map((step, i) => <li key={i}><b>{i + 1}</b><span>{step}</span></li>)}
        </ol>
        {recipe.tip && <p className="mt-4 rounded-[20px] bg-(--ep-s1) p-4 text-[15px] leading-relaxed text-(--ep-ink)">{recipe.tip}</p>}
      </section>

      {baseUses.length > 0 && foods.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{tr("Remplacer un aliment")}</h2></div>
          <ul className="ep-group">
            {uses.map((u, i) => {
              const f = foodById(u.food_id);
              if (!f) return null;
              const options = swapOpen === i ? similarFoods(foodById(baseUses[i].food_id) ?? f, baseUses[i].grams, foods, 5) : [];
              return (
                <li key={i}>
                  <div className="ep-group-row">
                    <button type="button" aria-expanded={swapOpen === i} onClick={() => setSwapOpen(swapOpen === i ? null : i)} className="flex-1 min-w-0 min-h-[44px] text-left text-[16px]" style={{ color: swaps[i] ? "var(--ep-accent)" : "var(--ep-strong)" }}>
                      {f.name}
                    </button>
                    <span className="ep-group-side">{Math.round(u.grams * portions)} g</span>
                    {swaps[i] && (
                      <button type="button" onClick={() => setSwaps((prev) => { const n = { ...prev }; delete n[i]; return n; })} className="ep-pill-btn">{tr("Annuler")}</button>
                    )}
                  </div>
                  {options.length > 0 && (
                    <div className="flex flex-wrap gap-2 px-4 pb-4">
                      {options.map((o) => (
                        <button key={o.food.id} type="button" className="ep-chip ep-chip-field" onClick={() => { setSwaps((prev) => ({ ...prev, [i]: { food_id: o.food.id, grams: o.grams } })); setSwapOpen(null); }}>
                          {o.food.name}, {o.grams} g
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {onToggleCollection && inCollections && allCollections && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{tr("Ranger dans")}</h2></div>
          <div className="flex flex-wrap gap-2">
            {allCollections.filter((n) => n !== FAVORITES).map((n) => (
              <button key={n} type="button" className="ep-chip" onClick={() => onToggleCollection(n)} aria-pressed={inCollections.includes(n)}>{n}</button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = newCollection.trim();
              if (!n) return;
              if (!inCollections.includes(n)) onToggleCollection(n);
              setNewCollection("");
            }}
            className="flex gap-2 mt-3"
          >
            <input value={newCollection} onChange={(e) => setNewCollection(e.target.value.slice(0, 40))} placeholder={tr("Nouvelle collection")} aria-label={tr("Nouvelle collection")} enterKeyHint="done" className="ep-input flex-1 min-w-0" />
            {newCollection.trim() && <button type="submit" className="ep-btn-secondary">{tr("Créer")}</button>}
          </form>
        </section>
      )}

      {(onEdit || onCopy || canDelete) && (
        <div className="ep-group mt-8">
          {onEdit && <button type="button" onClick={onEdit} className="ep-group-row w-full text-left"><Pencil size={20} className="ep-group-icon" aria-hidden /><span className="ep-group-text"><strong>{tr("Modifier")}</strong></span></button>}
          {onCopy && <button type="button" onClick={onCopy} className="ep-group-row w-full text-left"><Copy size={20} className="ep-group-icon" aria-hidden /><span className="ep-group-text"><strong>{tr("Faire ma version")}</strong></span></button>}
          {canDelete && <button type="button" onClick={onDelete} className="ep-group-row w-full text-left"><Trash2 size={20} className="ep-group-icon" aria-hidden /><span className="ep-group-text"><strong>{tr("Supprimer")}</strong></span></button>}
        </div>
      )}
    </Sheet>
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
  const [shown, setShown] = useState(40);
  const confirm = useConfirm();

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

  const openRecipe = expandedId ? recipes.find((r) => r.id === expandedId && (!r.exclusive || recipesUnlocked)) ?? null : null;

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
  const [hold, holdMenu] = useHoldMenu<DisplayRecipe>((r) => {
    const fav = !!collections?.[FAVORITES]?.includes(r.id);
    return {
      title: r.name,
      actions: [
        { label: fav ? "Retirer des favoris" : "Ajouter aux favoris", icon: Heart, run: () => toggleCollection(FAVORITES, r.id) },
        !!r.isCommunity && r.authorId === currentUserId && !!updateRecipe && { label: "Modifier", icon: Pencil, run: () => { setShowAddForm(false); setEditingId(r.id); window.scrollTo({ top: 0, behavior: "smooth" }); } },
        !!r.isCommunity && (r.authorId === currentUserId || !!isCoach) && { label: "Supprimer", icon: Trash2, danger: true, run: async () => { if (await confirm(tr("Supprimer cette recette ?"))) void handleDelete(r.id); } },
      ],
    };
  });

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
      <header className="ep-page-head">
        <h1 className="ep-title-xl">{tr("Recettes")}</h1>
        {tab === "bibliotheque" && !showAddForm && (
          <button type="button" className="ep-round-btn" aria-label={tr("Ajouter ma recette")} onClick={() => { setAddSeed(null); setEditingId(null); setShowAddForm(true); }}>
            <Plus size={21} aria-hidden />
          </button>
        )}
      </header>
      <div className="ep-seg" role="tablist" style={{ marginBottom: 14 }}>
        <button type="button" role="tab" aria-selected={tab === "bibliotheque"} onClick={() => setTab("bibliotheque")}>{tr("Toutes")}</button>
        <button type="button" role="tab" aria-selected={tab === "creer"} onClick={() => setTab("creer")}>{tr("Composer un repas")}</button>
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

          <div className="ep-search-line">
            <label className="ep-searchbar">
              <Search size={20} aria-hidden />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr("Une recette, un ingrédient")} aria-label={tr("Une recette, un ingrédient")} enterKeyHint="search" />
            </label>
            <button type="button" onClick={() => setShowFilters(true)} aria-label={activeFilterCount > 0 ? `${tr("Filtres")} (${activeFilterCount})` : tr("Filtres")} className="ep-round-btn" data-on={activeFilterCount > 0 || undefined}>
              <SlidersHorizontal size={20} aria-hidden />
            </button>
          </div>

          <div className="ep-rounds" role="group" aria-label={tr("Type de repas")} data-no-swipe style={{ marginTop: 18 }}>
            {(Object.keys(MEAL_LABELS) as MealType[]).map((m) => (
              <button key={m} type="button" aria-pressed={meals.has(m)} onClick={() => toggleSet(setMeals, m)}>
                <Pic name={MEAL_PIC[m]} size={72} round />
                <span>{tr(MEAL_LABELS[m])}</span>
              </button>
            ))}
          </div>

          {showFilters && (
            <Sheet label={tr("Filtres")} onClose={() => setShowFilters(false)} footer={
              <div className="flex gap-2">
                {activeFilterCount > 0 && <button type="button" onClick={resetFilters} className="ep-btn-secondary flex-1">{tr("Tout effacer")}</button>}
                <button type="button" onClick={() => setShowFilters(false)} className="ep-btn-primary flex-1">{tr("Voir")} {filtered.length} {filtered.length > 1 ? tr("recettes") : tr("recette")}</button>
              </div>
            }>
              <h2 className="ep-sheet-title" style={{ marginTop: 8, marginBottom: 22 }}>{tr("Filtres")}</h2>
              <div className="ep-form">
                <FilterGroup label={tr("Temps de préparation")} options={["rapide", "moyen", "long"] as PrepBucket[]} labels={PREP_BUCKET_LABELS} selected={prepBuckets} toggle={(v) => toggleSet(setPrepBuckets, v)} />
                <FilterGroup label={tr("Dans l'assiette")} options={(Object.keys(MACRO_PROFILE_LABELS) as MacroProfile[])} labels={MACRO_PROFILE_LABELS} selected={macroProfiles} toggle={(v) => toggleSet(setMacroProfiles, v)} />
                <FilterGroup label={tr("Régime alimentaire")} options={Object.keys(DIET_LABELS) as Diet[]} labels={DIET_LABELS} selected={diets} toggle={(v) => toggleSet(setDiets, v)} />
                <FilterGroup label={tr("Ton objectif")} options={Object.keys(PHASE_LABELS) as Phase[]} labels={PHASE_LABELS} selected={phases} toggle={(v) => toggleSet(setPhases, v)} />
                <FilterGroup label={tr("Sans")} options={Object.keys(ALLERGEN_LABELS) as Allergen[]} labels={ALLERGEN_LABELS} selected={excludedAllergens} toggle={(v) => toggleSet(setExcludedAllergens, v)} />
                <FilterGroup label={tr("Budget")} options={["1", "2", "3"] as ("1" | "2" | "3")[]} labels={BUDGET_LABELS} selected={budgets} toggle={(v) => toggleSet(setBudgets, v)} />
                <FilterGroup label={tr("Température")} options={Object.keys(TEMP_LABELS) as Temp[]} labels={TEMP_LABELS} selected={temps} toggle={(v) => toggleSet(setTemps, v)} />
                <FilterGroup label={tr("Saison")} options={Object.keys(SEASON_LABELS).filter((s) => s !== "toute-saison") as Season[]} labels={SEASON_LABELS} selected={seasons} toggle={(v) => toggleSet(setSeasons, v)} />
              </div>
            </Sheet>
          )}

          {canCollect && collections && Object.values(collections).some((ids) => ids.length > 0) && (
            <div className="ep-chips" style={{ marginTop: 18 }}>
              {[null, ...collectionNames(collections)].map((n) => {
                const count = n ? (collections[n]?.length ?? 0) : null;
                if (n && count === 0) return null;
                const active = n === null ? !(activeCollection && (collections[activeCollection]?.length ?? 0) > 0) : activeCollection === n;
                return (
                  <button key={n ?? "tout"} type="button" onClick={() => setActiveCollection(n)} aria-pressed={active} className="ep-chip">
                    {n === null ? tr("Toutes") : n === FAVORITES ? <><Heart size={16} aria-hidden /> {tr(FAVORITES)}</> : n}
                  </button>
                );
              })}
            </div>
          )}
          {collectionError && <p role="alert" className="text-[14px] text-(--ep-bad) mt-2">{collectionError}</p>}

          <section className="ep-sec">
            <div className="ep-sec-head"><h2>{recommendedCount > 0 && !search ? tr("Pour toi d'abord") : tr("Les recettes")}</h2><span>{filtered.length}</span></div>
            {filtered.length === 0 ? (
              <div className="ep-empty">
                <Pic name="bol" size={104} />
                <strong>{tr("Rien avec ces filtres")}</strong>
                <button type="button" className="ep-btn-secondary" onClick={() => { resetFilters(); setSearch(""); }}>{tr("Tout effacer")}</button>
              </div>
            ) : (
              <>
                <ul className="ep-group ep-recipes" data-pics>
                  {filtered.slice(0, shown).map((r) => (
                    <RecipeRow key={r.id} recipe={r} locked={!!r.exclusive && !recipesUnlocked} recommended={isRecommended(r)} hold={hold(r)} onOpen={() => setExpandedId(r.id)} />
                  ))}
                </ul>
                {filtered.length > shown && (
                  <button type="button" className="ep-btn-secondary w-full" style={{ marginTop: 14 }} onClick={() => setShown((n) => n + 40)}>{tr("Voir la suite")}</button>
                )}
              </>
            )}
          </section>

          {holdMenu}
          {openRecipe && (
            <RecipeSheet
              key={openRecipe.id}
              recipe={openRecipe}
              onClose={() => setExpandedId(null)}
              basePath={basePath}
              canDelete={openRecipe.isCommunity && (openRecipe.authorId === currentUserId || isCoach)}
              onDelete={async () => {
                if (!(await confirm(tr("Supprimer cette recette ?")))) return;
                setExpandedId(null);
                handleDelete(openRecipe.id);
              }}
              onEdit={
                updateRecipe && openRecipe.isCommunity && openRecipe.authorId === currentUserId
                  ? () => {
                      setExpandedId(null);
                      setShowAddForm(false);
                      setEditingId(openRecipe.id);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                  : undefined
              }
              onCopy={
                !(openRecipe.isCommunity && openRecipe.authorId === currentUserId)
                  ? () => {
                      setExpandedId(null);
                      setEditingId(null);
                      setAddSeed({ ...recipeToInput(openRecipe), name: `${openRecipe.name} (ma version)`.slice(0, 120) });
                      setShowAddForm(true);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                  : undefined
              }
              onLogToday={!isCoach && addFoodLog ? (uses) => handleLogRecipeToday(openRecipe, uses) : undefined}
              foods={foods}
              inCollections={canCollect && collections ? collectionsOf(collections, openRecipe.id) : undefined}
              allCollections={canCollect && collections ? collectionNames(collections) : undefined}
              onToggleCollection={canCollect ? (name) => toggleCollection(name, openRecipe.id) : undefined}
            />
          )}
        </>
      )}
    </div>
  );
}
