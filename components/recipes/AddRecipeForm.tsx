"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useMemo, useState } from "react";
import { Plus, Trash2, Check, AlertCircle, Loader2 } from "lucide-react";
import {
  MEAL_LABELS, DIET_LABELS, PHASE_LABELS, SEASON_LABELS, TEMP_LABELS, ALLERGEN_LABELS,
  type MealType, type Diet, type Phase, type Season, type Temp, type Allergen,
} from "@/lib/recipes-data";
import type { CommunityRecipeInput } from "@/app/dashboard/client/recettes/actions";
import type { Food } from "@/utils/nutrition";
import { computeRecipeNutrition } from "@/lib/recipe-nutrition";

const inputCls =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/60 transition-colors";

function Chip<T extends string>({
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
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const active = selected.has(opt);
        return (
          <button
            key={opt}
            type="button"
            onClick={() => toggle(opt)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
              active
                ? "bg-(--ep-accent) border-(--ep-accent) text-(--ep-on-accent)"
                : "bg-(--ep-s2) border-(--ep-line)/25 text-(--ep-muted) hover:border-(--ep-line)/50"
            }`}
          >
            {labels[opt]}
          </button>
        );
      })}
    </div>
  );
}

export default function AddRecipeForm({
  onCreate,
  onDone,
  initial,
  mode,
  foods,
}: {
  onCreate: (input: CommunityRecipeInput) => Promise<{ error?: string; id?: string }>;
  onDone: () => void;
  /** Recette existante à modifier : pré-remplit le formulaire. */
  initial?: CommunityRecipeInput;
  /** « create » avec initial = faire sa version d'une recette existante. Par défaut : edit si initial est fourni. */
  mode?: "create" | "edit";
  /** Base d'aliments : active le calcul des valeurs depuis les ingrédients. */
  foods?: Food[];
}) {
  const t = useT();
  const editing = (mode ?? (initial ? "edit" : "create")) === "edit";
  const numStr = (n: number | undefined) => (n ? String(n) : "");
  const [name, setName] = useState(initial?.name ?? "");
  const [meal, setMeal] = useState<MealType>(initial?.meal ?? "dejeuner");
  const [diet, setDiet] = useState<Set<Diet>>(new Set(initial?.diet ?? ["omnivore"]));
  const [phases, setPhases] = useState<Set<Phase>>(new Set(initial?.phases ?? ["maintenance"]));
  const [season, setSeason] = useState<Set<Season>>(new Set(initial?.season ?? ["toute-saison"]));
  const [allergens, setAllergens] = useState<Set<Allergen>>(new Set(initial?.allergens ?? []));
  const [temp, setTemp] = useState<Temp>(initial?.temp ?? "chaud");
  const [price, setPrice] = useState<1 | 2 | 3>(initial?.price ?? 1);
  const [region, setRegion] = useState(initial?.region ?? "France entière");
  const [prepMinutes, setPrepMinutes] = useState(initial ? String(initial.prep_minutes) : "20");
  const [kcal, setKcal] = useState(numStr(initial?.kcal));
  const [protein, setProtein] = useState(numStr(initial?.protein));
  const [carbs, setCarbs] = useState(numStr(initial?.carbs));
  const [fat, setFat] = useState(numStr(initial?.fat));
  const [ingredients, setIngredients] = useState<string[]>(initial?.ingredients.length ? initial.ingredients : [""]);
  const [steps, setSteps] = useState<string[]>(initial?.steps.length ? initial.steps : [""]);
  const [tip, setTip] = useState(initial?.tip ?? "");
  const [portions, setPortions] = useState(1);
  const calc = useMemo(
    () => (foods && foods.length > 0 ? computeRecipeNutrition(ingredients, foods, portions) : null),
    [foods, ingredients, portions]
  );
  const counted = calc ? calc.lines.filter((l) => l.status === "ok").length : 0;
  const notCounted = calc ? calc.lines.filter((l) => l.status !== "ok") : [];
  // Les valeurs saisies sont exactement celles calculées : on peut joindre les
  // aliments réels (bouton « Loguer aujourd'hui » sur la fiche).
  const usesCalc =
    !!calc?.complete &&
    String(calc.perPortion.kcal) === kcal &&
    String(calc.perPortion.protein) === protein &&
    String(calc.perPortion.carbs) === carbs &&
    String(calc.perPortion.fat) === fat;

  function applyCalc() {
    if (!calc) return;
    setKcal(String(calc.perPortion.kcal));
    setProtein(String(calc.perPortion.protein));
    setCarbs(String(calc.perPortion.carbs));
    setFat(String(calc.perPortion.fat));
  }

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  function toggleSet<T>(setter: React.Dispatch<React.SetStateAction<Set<T>>>, value: T) {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  }

  function updateLine(list: string[], setList: (v: string[]) => void, i: number, value: string) {
    const next = [...list];
    next[i] = value;
    setList(next);
  }

  async function handleSubmit() {
    if (!name.trim() || diet.size === 0 || phases.size === 0) {
      setError("Le nom, le régime et la phase sont requis.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const result = await onCreate({
      name,
      meal,
      diet: [...diet],
      phases: [...phases],
      season: [...season],
      temp,
      texture: [],
      price,
      region,
      prep_minutes: parseInt(prepMinutes) || 20,
      kcal: parseInt(kcal) || 0,
      protein: parseInt(protein) || 0,
      carbs: parseInt(carbs) || 0,
      fat: parseInt(fat) || 0,
      allergens: [...allergens],
      ingredients,
      steps,
      tip,
      ...(usesCalc && calc?.foodsUsed ? { foods_used: calc.foodsUsed } : {}),
    });
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
    } else {
      setSuccess(true);
      setTimeout(onDone, 1200);
    }
  }

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-5 space-y-4">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
        {editing ? t("Modifier ma recette") : t("Ajouter ma recette")}
      </p>

      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t("Nom de la recette")} aria-label={t("Nom de la recette")}
        className={inputCls}
      />

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">{t("Type de repas")}</p>
        <Select value={meal} onChange={(e) => setMeal(e.target.value as MealType)} aria-label={t("Type de repas")} className={inputCls}>
          {Object.entries(MEAL_LABELS).map(([k, l]) => (
            <option key={k} value={k}>{l}</option>
          ))}
        </Select>
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">{t("Régime(s) compatible(s)")}</p>
        <Chip options={Object.keys(DIET_LABELS) as Diet[]} labels={DIET_LABELS} selected={diet} toggle={(v) => toggleSet(setDiet, v)} />
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">{t("Phase(s)")}</p>
        <Chip options={Object.keys(PHASE_LABELS) as Phase[]} labels={PHASE_LABELS} selected={phases} toggle={(v) => toggleSet(setPhases, v)} />
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">{t("Saison")}</p>
        <Chip options={Object.keys(SEASON_LABELS) as Season[]} labels={SEASON_LABELS} selected={season} toggle={(v) => toggleSet(setSeason, v)} />
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">{t("Allergènes présents")}</p>
        <Chip options={Object.keys(ALLERGEN_LABELS) as Allergen[]} labels={ALLERGEN_LABELS} selected={allergens} toggle={(v) => toggleSet(setAllergens, v)} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Select value={temp} onChange={(e) => setTemp(e.target.value as Temp)} aria-label={t("Température")} className={inputCls}>
          {Object.entries(TEMP_LABELS).map(([k, l]) => (
            <option key={k} value={k}>{l}</option>
          ))}
        </Select>
        <Select value={price} onChange={(e) => setPrice(Number(e.target.value) as 1 | 2 | 3)} aria-label={t("Budget")} className={inputCls}>
          <option value={1}>€</option>
          <option value={2}>€€</option>
          <option value={3}>€€€</option>
        </Select>
        <input
          type="number"
          value={prepMinutes}
          onChange={(e) => setPrepMinutes(e.target.value)}
          placeholder={t("Minutes")} aria-label={t("Minutes")}
          className={inputCls}
        />
      </div>

      <input value={region} onChange={(e) => setRegion(e.target.value)} placeholder={t("Région / localité")} aria-label={t("Région / localité")} className={inputCls} />

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">{t("Valeurs nutritionnelles (optionnel)")}</p>
        <div className="grid grid-cols-4 gap-2">
          <input type="number" value={kcal} onChange={(e) => setKcal(e.target.value)} placeholder={t("kcal (calculées si vide)")} aria-label={t("kcal")} className={inputCls} />
          <input type="number" value={protein} onChange={(e) => setProtein(e.target.value)} placeholder={t("Prot. (g)")} aria-label={t("Prot. (g)")} className={inputCls} />
          <input type="number" value={carbs} onChange={(e) => setCarbs(e.target.value)} placeholder={t("Gluc. (g)")} aria-label={t("Gluc. (g)")} className={inputCls} />
          <input type="number" value={fat} onChange={(e) => setFat(e.target.value)} placeholder={t("Lip. (g)")} aria-label={t("Lip. (g)")} className={inputCls} />
        </div>
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">{t("Ingrédients")}</p>
        <div className="space-y-1.5">
          {ingredients.map((ing, i) => (
            <div key={i} className="flex gap-1.5">
              <input
                value={ing}
                onChange={(e) => updateLine(ingredients, setIngredients, i, e.target.value)}
                placeholder={`Ingrédient ${i + 1}`}
                aria-label={`Ingrédient ${i + 1}`}
                className={inputCls}
              />
              {ingredients.length > 1 && (
                <button type="button" onClick={() => setIngredients(ingredients.filter((_, idx) => idx !== i))} aria-label={`Supprimer l'ingrédient ${i + 1}`} className="text-(--ep-muted) hover:text-red-400 px-1">
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setIngredients([...ingredients, ""])}
          className="flex items-center gap-1 text-[11px] font-semibold text-(--ep-accent) mt-1.5"
        >
          <Plus size={11} />{" "}{t("Ajouter un ingrédient")}
        </button>

        {calc && calc.lines.length > 0 && (
          <div className="mt-3 rounded-lg border border-(--ep-line)/25 bg-(--ep-s2) p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-(--ep-strong)">
                {counted > 0
                  ? `${calc.perPortion.kcal} kcal · P ${calc.perPortion.protein}g · G ${calc.perPortion.carbs}g · L ${calc.perPortion.fat}g`
                  : t("Rien à calculer pour l'instant")}
              </p>
              <div className="flex items-center gap-1 text-[11px] text-(--ep-muted)">
                <button type="button" aria-label={t("Moins de portions")} disabled={portions <= 1} onClick={() => setPortions((p) => Math.max(1, p - 1))} className="w-6 h-6 rounded-md border border-(--ep-line)/30 disabled:opacity-30">−</button>
                <span className="tabular-nums w-14 text-center">{portions} {portions > 1 ? t("portions") : t("portion")}</span>
                <button type="button" aria-label={t("Plus de portions")} disabled={portions >= 8} onClick={() => setPortions((p) => Math.min(8, p + 1))} className="w-6 h-6 rounded-md border border-(--ep-line)/30 disabled:opacity-30">+</button>
              </div>
            </div>
            {notCounted.length > 0 && (
              <ul className="text-[11px] text-(--ep-muted) space-y-0.5">
                {notCounted.map((l, i) => (
                  <li key={i}>
                    <span className="text-amber-400">•</span> {l.text} :{" "}
                    {l.status === "sans-quantite" ? t("indique le poids en g pour le compter") : t("aliment pas dans la base, non compté")}
                  </li>
                ))}
              </ul>
            )}
            {counted > 0 && (
              <button
                type="button"
                onClick={applyCalc}
                disabled={usesCalc}
                className="text-[11px] font-semibold text-(--ep-accent) disabled:text-(--ep-ink)/40"
              >
                {usesCalc ? t("Valeurs calculées utilisées") : calc.complete ? t("Utiliser ces valeurs") : t("Utiliser ces valeurs (incomplètes)")}
              </button>
            )}
          </div>
        )}
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">{t("Préparation")}</p>
        <div className="space-y-1.5">
          {steps.map((s, i) => (
            <div key={i} className="flex gap-1.5">
              <input
                value={s}
                onChange={(e) => updateLine(steps, setSteps, i, e.target.value)}
                placeholder={`Étape ${i + 1}`}
                aria-label={`Étape ${i + 1}`}
                className={inputCls}
              />
              {steps.length > 1 && (
                <button type="button" onClick={() => setSteps(steps.filter((_, idx) => idx !== i))} aria-label={`Supprimer l'étape ${i + 1}`} className="text-(--ep-muted) hover:text-red-400 px-1">
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setSteps([...steps, ""])}
          className="flex items-center gap-1 text-[11px] font-semibold text-(--ep-accent) mt-1.5"
        >
          <Plus size={11} />{" "}{t("Ajouter une étape")}
        </button>
      </div>

      <textarea
        value={tip}
        onChange={(e) => setTip(e.target.value)}
        placeholder={t("Astuce (optionnel)")} aria-label={t("Astuce (optionnel)")}
        rows={2}
        className={`${inputCls} resize-none`}
      />

      <div className="flex items-center gap-3 pt-1">
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="flex items-center gap-1.5 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-4 py-2.5 rounded-lg transition-colors"
        >
          {submitting ? <Loader2 size={13} className="animate-spin" /> : editing ? t("Enregistrer") : t("Publier ma recette")}
        </button>
        <button onClick={onDone} className="text-xs text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors">
          {t("Annuler")}
        </button>
      </div>

      {success && (
        <div className="flex items-center gap-2 text-green-400 text-xs font-semibold">
          <Check size={12} />{" "}{editing ? t("Recette mise à jour !") : t("Recette publiée !")}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 text-red-400 text-xs font-semibold">
          <AlertCircle size={12} /> {t(error)}
        </div>
      )}
    </div>
  );
}
