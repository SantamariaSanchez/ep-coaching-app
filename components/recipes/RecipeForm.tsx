"use client";

// Ajouter ou modifier une recette : son nom, ses ingrédients, sa préparation.
// Les calories, le régime et les allergènes se lisent sur les ingrédients ;
// tout reste modifiable dans « Plus de détails ».

import { useMemo, useState } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import { computeRecipeNutrition } from "@/lib/recipe-nutrition";
import { recipeTags } from "@/lib/meal-recipe";
import { ALLERGEN_LABELS, DIET_LABELS, MEAL_LABELS, type Allergen, type Diet, type MealType } from "@/lib/recipe-labels";
import type { CommunityRecipeInput } from "@/app/dashboard/client/recettes/actions";
import type { Food } from "@/utils/nutrition";

const linesOf = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const VALUES = [["kcal", "kcal"], ["protein", "Protéines"], ["carbs", "Glucides"], ["fat", "Lipides"]] as const;

export default function RecipeForm({ foods, initial, edit = false, onSave, onClose }: {
  foods: Food[];
  /** Recette de départ : à modifier, ou à refaire à sa façon. */
  initial?: CommunityRecipeInput;
  edit?: boolean;
  onSave: (input: CommunityRecipeInput) => Promise<{ error?: string }>;
  onClose: () => void;
}) {
  const t = useT();
  const [name, setName] = useState(initial?.name ?? "");
  const [meal, setMeal] = useState<MealType>(initial?.meal ?? "dejeuner");
  const [ingredients, setIngredients] = useState(initial?.ingredients.join("\n") ?? "");
  const [steps, setSteps] = useState(initial?.steps.join("\n") ?? "");
  const [portions, setPortions] = useState(1);
  const [minutes, setMinutes] = useState(String(initial?.prep_minutes ?? 20));
  const [tip, setTip] = useState(initial?.tip ?? "");
  // Vide : lu sur les ingrédients. Rempli : ce que la personne a choisi.
  const [own, setOwn] = useState<Record<(typeof VALUES)[number][0], string> | null>(
    initial ? { kcal: String(initial.kcal || ""), protein: String(initial.protein || ""), carbs: String(initial.carbs || ""), fat: String(initial.fat || "") } : null
  );
  const [diet, setDiet] = useState<Diet[] | null>(initial?.diet ?? null);
  const [allergens, setAllergens] = useState<Allergen[] | null>(initial?.allergens ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calc = useMemo(() => computeRecipeNutrition(linesOf(ingredients), foods, portions), [ingredients, foods, portions]);
  const read = useMemo(() => recipeTags(calc.lines.flatMap((l) => { const food = foods.find((f) => f.id === l.food?.id); return food && l.grams ? [{ food, grams: l.grams }] : []; })), [calc, foods]);
  const missing = calc.lines.filter((l) => l.status !== "ok");
  const counted = calc.lines.length > missing.length;
  const auto = { kcal: String(calc.perPortion.kcal || ""), protein: String(calc.perPortion.protein || ""), carbs: String(calc.perPortion.carbs || ""), fat: String(calc.perPortion.fat || "") };
  const values = own ?? auto;
  const diets = diet ?? (calc.complete ? read.diet : ["omnivore" as Diet]);
  const contains = allergens ?? read.allergens;
  const flip = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
  const changed = (run: (v: string) => void) => (v: string) => { run(v); setOwn(null); setDiet(null); setAllergens(null); };

  async function save() {
    setSaving(true);
    setError(null);
    const n = (v: string) => parseInt(v, 10) || 0;
    const res = await onSave({
      name: name.trim(), meal, diet: diets, phases: initial?.phases ?? ["maintenance"], season: initial?.season ?? ["toute-saison"], temp: initial?.temp ?? "chaud", texture: initial?.texture ?? [],
      price: initial?.price ?? 1, region: initial?.region ?? "France entière", prep_minutes: n(minutes) || 20,
      kcal: n(values.kcal), protein: n(values.protein), carbs: n(values.carbs), fat: n(values.fat),
      allergens: contains, ingredients: linesOf(ingredients), steps: linesOf(steps), tip,
      ...(!own && calc.foodsUsed ? { foods_used: calc.foodsUsed } : {}),
    });
    setSaving(false);
    if (res.error) setError(res.error);
    else onClose();
  }

  const title = t(edit ? "Modifier ma recette" : "Ajouter ma recette");
  return (
    <Sheet label={title} onClose={onClose} footer={
      <>
        {error && <p role="alert" className="text-[14px] text-(--ep-bad) mb-2">{t(error)}</p>}
        <button type="button" className="ep-btn-primary w-full" disabled={saving || !name.trim() || calc.lines.length === 0} onClick={save}>{t(saving ? "Un instant…" : edit ? "Enregistrer" : "Publier")}</button>
      </>
    }>
      <h2 className="ep-sheet-title">{title}</h2>
      <div className="ep-form" style={{ marginTop: 18 }}>
        <input className="ep-build-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder={t("Nom de la recette")} aria-label={t("Nom de la recette")} />
        <Select value={meal} onChange={(e) => setMeal(e.target.value as MealType)} aria-label={t("Type de repas")} className="ep-build-input">
          {Object.entries(MEAL_LABELS).map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}
        </Select>

        <label className="ep-field">
          <span>{t("Ingrédients, un par ligne")}</span>
          <textarea className="ep-build-input ep-autogrow" rows={4} value={ingredients} onChange={(e) => changed(setIngredients)(e.target.value)} placeholder={t("120 g de poulet\n150 g de riz cuit\n1 filet d'huile d'olive")} />
        </label>
        {counted && (
          <div className="ep-recipe-sum">
            <p><strong>{values.kcal || 0} kcal</strong> {values.protein || 0} g {t("de protéines")}</p>
            <div className="flex items-center gap-1" role="group" aria-label={t("Portions")}>
              <button type="button" className="ep-round-btn" onClick={() => { setPortions(Math.max(1, portions - 1)); setOwn(null); }} disabled={portions <= 1} aria-label={t("Une portion de moins")}><Minus size={17} aria-hidden /></button>
              <span aria-live="polite">{portions} {t(portions > 1 ? "portions" : "portion")}</span>
              <button type="button" className="ep-round-btn" onClick={() => { setPortions(Math.min(8, portions + 1)); setOwn(null); }} disabled={portions >= 8} aria-label={t("Une portion de plus")}><Plus size={17} aria-hidden /></button>
            </div>
            {!own && missing.length > 0 && <small>{t("Pas compté :")} {missing.map((l) => l.text).join(", ")}</small>}
          </div>
        )}

        <label className="ep-field">
          <span>{t("Préparation, une étape par ligne")}</span>
          <textarea className="ep-build-input ep-autogrow" rows={3} value={steps} onChange={(e) => setSteps(e.target.value)} />
        </label>

        <details className="ep-disclosure ep-more">
          <summary>{t("Plus de détails")}<ChevronDown size={18} aria-hidden /></summary>
          <div className="ep-form" style={{ paddingTop: 14 }}>
            <div className="ep-field-pair">
              {VALUES.map(([k, label]) => (
                <label key={k} className="ep-field"><span>{t(label)}{k === "kcal" ? "" : " (g)"}</span><input className="ep-build-input" inputMode="numeric" value={values[k]} onChange={(e) => setOwn({ ...values, [k]: e.target.value })} /></label>
              ))}
            </div>
            <label className="ep-field"><span>{t("Minutes de préparation")}</span><input className="ep-build-input" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
            <fieldset className="ep-field"><legend>{t("Régime alimentaire")}</legend><div className="flex flex-wrap gap-2">
              {(Object.keys(DIET_LABELS) as Diet[]).map((d) => <button key={d} type="button" className="ep-chip ep-chip-field" aria-pressed={diets.includes(d)} onClick={() => setDiet(flip(diets, d))}>{t(DIET_LABELS[d])}</button>)}
            </div></fieldset>
            <fieldset className="ep-field"><legend>{t("Contient")}</legend><div className="flex flex-wrap gap-2">
              {(Object.keys(ALLERGEN_LABELS) as Allergen[]).map((a) => <button key={a} type="button" className="ep-chip ep-chip-field" aria-pressed={contains.includes(a)} onClick={() => setAllergens(flip(contains, a))}>{t(ALLERGEN_LABELS[a])}</button>)}
            </div></fieldset>
            <textarea className="ep-build-input ep-autogrow" rows={2} value={tip} onChange={(e) => setTip(e.target.value)} placeholder={t("Une astuce")} aria-label={t("Une astuce")} />
          </div>
        </details>
      </div>
    </Sheet>
  );
}
