"use client";

// Composer un repas : un vrai repas est déjà là, à la taille de sa journée.
// On change un aliment en le touchant, on demande une autre idée, on le note.
// Aucune question : le régime et les allergies viennent de sa fiche.

import { useMemo, useState } from "react";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import { useRouter } from "next/navigation";
import { Bookmark, Check, Plus, Repeat2, Shuffle, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { FoodPicker, RowSheet } from "@/components/diet-builder/FoodSheets";
import type { NewFood } from "@/components/diet-builder/NewFoodSheet";
import Pic from "@/components/ui/Pic";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { buildMeal, type MenuTargets } from "@/lib/diet-menu";
import { missingNeeds, type NeedKey } from "@/lib/diet-needs";
import { buildFoodWatchContext, checkFoodWatch } from "@/lib/food-watch-keywords";
import { mealRecipe } from "@/lib/meal-recipe";
import { equivalentGrams, macrosFor } from "@/lib/nutrition-engine";
import { foodPic, type PicName } from "@/lib/pics";
import type { Diet } from "@/lib/recipes-data";
import type { ClientIntake } from "@/utils/client-intake";
import type { Food } from "@/utils/nutrition";

const MOMENTS: { slot: string; label: string; pic: PicName; at: string }[] = [
  { slot: "breakfast", label: "Petit-déjeuner", pic: "petitdej", at: "Noté au petit-déjeuner." },
  { slot: "lunch", label: "Déjeuner", pic: "dejeuner", at: "Noté au déjeuner." },
  { slot: "afternoon", label: "Collation", pic: "collation", at: "Noté à la collation." },
  { slot: "dinner", label: "Dîner", pic: "diner", at: "Noté au dîner." },
];

interface Line { id: string; foodId: string; grams: number }
const uid = () => Math.random().toString(36).slice(2, 10);
/** Le repas qui vient, selon l'heure. */
const nextMoment = (h: number) => (h < 10 ? "breakfast" : h < 14 ? "lunch" : h < 17 ? "afternoon" : "dinner");

export default function MealComposer({ foods, intake, diet, aim, home, createFood, keep, log }: {
  foods: Food[];
  intake: ClientIntake | null;
  diet: Diet | null;
  /** Sa journée visée ; null : des portions courantes, sans viser de chiffre. */
  aim: MenuTargets | null;
  /** La page où elle retrouve ses repas. */
  home: string;
  createFood: (f: NewFood) => Promise<{ food?: Food; error?: string }>;
  keep: (name: string, items: { foodId: string; quantityG: number }[]) => Promise<{ error?: string }>;
  log?: (slot: string, uses: { food_id: string; grams: number }[]) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const quiet = useQuietFood();
  const toast = useToast();
  const router = useRouter();
  const watch = useMemo(() => buildFoodWatchContext(intake), [intake]);
  const byId = useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods]);
  const idea = (slot: string, seed: number): Line[] =>
    buildMeal({ foods, slot, targets: aim, diet: diet ?? "omnivore", seed, allowed: (f) => checkFoodWatch(f, { ...watch, diet: null, excludedCategoryKeywords: [] }).length === 0 })
      .map((m) => ({ id: uid(), foodId: m.food.id, grams: m.grams }));

  const [slot, setSlot] = useState(() => nextMoment(new Date().getHours()));
  const [seed, setSeed] = useState(0);
  const [lines, setLines] = useState<Line[]>(() => idea(slot, 0));
  const [editId, setEditId] = useState<string | null>(null);
  const [picking, setPicking] = useState<{ start: NeedKey | null } | null>(null);
  const [busy, setBusy] = useState<"log" | "keep" | null>(null);
  const [kept, setKept] = useState(false);

  const edit = (next: Line[] | ((l: Line[]) => Line[])) => { setLines(next); setKept(false); };
  const items = lines.flatMap((l) => { const food = byId.get(l.foodId); return food && l.grams > 0 ? [{ food, grams: l.grams }] : []; });
  const recipe = mealRecipe(items);
  const needs = missingNeeds(slot, items.map((i) => i.food));
  const line = lines.find((l) => l.id === editId);
  const lineFood = line && byId.get(line.foodId);
  const moment = MOMENTS.find((m) => m.slot === slot) ?? MOMENTS[0];

  function propose(to: string, n: number) { setSlot(to); setSeed(n); edit(idea(to, n)); }
  function remove(l: Line) {
    const before = lines;
    edit(lines.filter((x) => x.id !== l.id));
    setEditId(null);
    toast(t("{name} retiré.", { name: byId.get(l.foodId)?.name ?? "" }), { onAction: () => setLines(before) });
  }
  function add(food: Food) {
    const per = food.calories_per_100;
    edit((l) => [...l, { id: uid(), foodId: food.id, grams: per > 500 ? 15 : per > 300 ? 40 : 120 }]);
  }
  const [hold, holdMenu] = useHoldMenu<Line>((l) => ({
    title: byId.get(l.foodId)?.name ?? "",
    actions: [
      { label: t("Changer"), icon: Repeat2, run: () => setEditId(l.id) },
      { label: t("Retirer"), icon: Trash2, danger: true, run: () => remove(l) },
    ],
  }));

  async function note() {
    if (!log) return;
    setBusy("log");
    const res = await log(slot, items.map((i) => ({ food_id: i.food.id, grams: i.grams })));
    setBusy(null);
    if (res.error) toast(t(res.error), { error: true });
    else toast(t(moment.at), { actionLabel: t("Voir"), onAction: () => router.push(home) });
  }
  async function save() {
    setBusy("keep");
    const res = await keep(recipe.name, items.map((i) => ({ foodId: i.food.id, quantityG: i.grams })));
    setBusy(null);
    if (res.error) toast(t(res.error), { error: true });
    else { setKept(true); toast(t("Gardé dans tes repas.")); }
  }

  return (
    <div>
      <div className="ep-rounds" role="group" aria-label={t("Moment du repas")} data-no-swipe style={{ paddingTop: 6 }}>
        {MOMENTS.map((m) => (
          <button key={m.slot} type="button" aria-pressed={slot === m.slot} onClick={() => propose(m.slot, 0)}>
            <Pic name={m.pic} size={72} round />
            <span>{t(m.label)}</span>
          </button>
        ))}
      </div>

      <section>
        <div className="ep-compose-head">
          <div>
            <h2>{recipe.name || t("Ton repas")}</h2>
            <p>{[!quiet && `${recipe.kcal} kcal`, !quiet && `${recipe.protein} g ${t("de protéines")}`, `${recipe.minutes} min`].filter(Boolean).join(" · ")}</p>
          </div>
          <button type="button" className="ep-round-btn" onClick={() => propose(slot, seed + 1)} aria-label={t("Une autre idée")} title={t("Une autre idée")}><Shuffle size={20} aria-hidden /></button>
        </div>
        <ul className="ep-lines">
          {lines.map((l) => {
            const f = byId.get(l.foodId);
            if (!f) return null;
            const warn = checkFoodWatch(f, watch);
            return (
              <li key={l.id} className="ep-line">
                <button type="button" {...hold(l)} onClick={() => setEditId(l.id)}>
                  <Pic name={foodPic(f.name, f.category)} size={48} />
                  <span><strong>{f.name}</strong><small data-warn={warn.length > 0 || undefined}>{warn.length ? warn.join(", ") : quiet ? "" : `${Math.round(macrosFor(f, l.grams).calories)} kcal`}</small></span>
                </button>
                <label className="ep-food-qty" style={{ marginRight: 16 }}>
                  <input inputMode="numeric" value={l.grams || ""} onFocus={(e) => e.currentTarget.select()} onChange={(e) => edit(lines.map((x) => (x.id === l.id ? { ...x, grams: Math.min(2000, parseInt(e.target.value, 10) || 0) } : x)))} aria-label={`${t("Grammes de")} ${f.name}`} />
                  <span>g</span>
                </label>
              </li>
            );
          })}
        </ul>
        <div className="ep-needs">
          {needs.map((n) => <button key={n.key} type="button" onClick={() => setPicking({ start: n.key })}><Plus size={15} aria-hidden />{t(n.label)}</button>)}
          <button type="button" onClick={() => setPicking({ start: null })}><Plus size={15} aria-hidden />{t("Aliment")}</button>
        </div>
      </section>

      {recipe.steps.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Préparation")}</h2></div>
          <ol className="ep-steps">{recipe.steps.map((s) => <li key={s}><span>{s}</span></li>)}</ol>
        </section>
      )}

      <div className="flex gap-2" style={{ marginTop: 26 }}>
        {log && <button type="button" className="ep-btn-primary flex-1" disabled={!items.length || busy !== null} onClick={note}>{t(busy === "log" ? "Ajout…" : "Noter ce repas")}</button>}
        <button type="button" className={`${log ? "ep-btn-secondary" : "ep-btn-primary"} flex-1 inline-flex items-center justify-center gap-2`} disabled={!items.length || busy !== null || kept} onClick={save}>
          {kept ? <Check size={18} aria-hidden /> : <Bookmark size={18} aria-hidden />}{t(kept ? "Gardé" : "Garder")}
        </button>
      </div>

      {holdMenu}
      {picking && <FoodPicker foods={foods} chosen={lines} start={picking.start} create={async (f) => { const res = await createFood(f); if (res.food) add(res.food); return res; }} warn={(f) => checkFoodWatch(f, watch)} onPick={add} onUnpick={(id) => edit(lines.filter((l) => l.id !== id))} onClose={() => setPicking(null)} />}
      {line && lineFood && (
        <RowSheet key={line.id} row={line} food={lineFood} foods={foods} allowed={(f) => checkFoodWatch(f, watch).length === 0}
          onGrams={(grams) => edit(lines.map((x) => (x.id === line.id ? { ...x, grams } : x)))}
          onSwap={(f) => edit(lines.map((x) => (x.id === line.id ? { ...x, foodId: f.id, grams: Math.max(5, Math.round(equivalentGrams(lineFood, line.grams, f) / 5) * 5) } : x)))}
          onRemove={() => remove(line)} onClose={() => setEditId(null)} />
      )}
    </div>
  );
}
