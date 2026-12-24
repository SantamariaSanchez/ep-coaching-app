"use client";

// L'espace diète (24/12) : une seule page pour choisir comment on mange et
// construire sa diète. Trois façons : compter ses calories sans plan, suivre
// un plan fixe, ou un plan souple qui se recalcule quand on mange autre chose.
// Même espace plein écran que le programme, pour soi ou pour une cliente.

import { useScrollLock } from "@/lib/scroll-lock";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { BookmarkPlus, CalendarDays, Check, ClipboardList, Copy, Ellipsis, Loader2, Minus, NotebookPen, Plus, Repeat2, Scale, Search, Shuffle, Sparkles, Trash2, X } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import NotesPeek from "@/components/notes/NotesPeek";
import Pic from "@/components/ui/Pic";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import { autoAdjustQuantities } from "@/lib/diet-adjust";
import { buildMenu, MENU_SLOTS } from "@/lib/diet-menu";
import { missingNeeds, type NeedKey } from "@/lib/diet-needs";
import type { DietType } from "@/lib/diet-models";
import { simpleEquivalent } from "@/lib/diet-day";
import type { EatingRelation } from "@/lib/eating-safety";
import { buildFoodWatchContext, checkFoodWatch } from "@/lib/food-watch-keywords";
import { equivalentGrams, macrosFor, searchFoods, similarFoods } from "@/lib/nutrition-engine";
import type { MealTime } from "@/lib/meal-agenda";
import { MEAL_SLOT_TIMES } from "@/lib/meal-slots";
import { foodPic, mealPic } from "@/lib/pics";
import type { DietPlanMealInput } from "@/app/dashboard/coach/clients/[id]/nutrition/diet-plan-actions";
import type { ClientIntake } from "@/utils/client-intake";
import type { DayOfWeek, DietMode, DietStructure, Food, NutritionProfile, NutritionProfileInput } from "@/utils/nutrition";
import TargetsForm, { useTargets } from "./TargetsForm";

type Way = "libre" | "fixe" | "souple";
const WAYS: { key: Way; label: string }[] = [
  { key: "libre", label: "Calories" },
  { key: "fixe", label: "Plan fixe" },
  { key: "souple", label: "Plan souple" },
];
const SLOTS: [string, string][] = [
  ["breakfast", "Petit-déjeuner"], ["morning", "Collation matin"], ["lunch", "Déjeuner"], ["afternoon", "Collation après-midi"],
  ["preworkout", "Avant séance"], ["intraworkout", "Pendant séance"], ["postworkout", "Après séance"], ["dinner", "Dîner"],
];
const ORDER = SLOTS.map(([k]) => k);
const WEEK: DayOfWeek[] = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
const WEEK_NAMES = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const DIETS: { key: DietType; label: string }[] = [
  { key: "omnivore", label: "Tout" }, { key: "pescetarien", label: "Poisson" }, { key: "vegetarien", label: "Végé" }, { key: "vegan", label: "Végan" },
];

interface Row { id: string; slot: string; day: DayOfWeek | null; foodId: string; grams: number; notes: string; variant: number }
export interface DietModel {
  id: string;
  name: string;
  mode: DietMode;
  structure: DietStructure;
  meals: { meal_slot: string; food_id: string; quantity_g: number; day_of_week: DayOfWeek | null; notes?: string | null; variant_group?: number | null }[];
}

const uid = () => Math.random().toString(36).slice(2, 10);
const none = () => () => {};
const toRows = (m: DietModel, known: Set<string>): Row[] =>
  m.meals.filter((x) => known.has(x.food_id)).map((x) => ({ id: uid(), slot: x.meal_slot, day: m.structure === "weekly" ? x.day_of_week : null, foodId: x.food_id, grams: Number(x.quantity_g), notes: x.notes ?? "", variant: x.variant_group && x.variant_group > 1 ? x.variant_group : 1 }));

export type NewFood = { name: string; category: string; calories_per_100: number; proteins_per_100: number; carbs_per_100: number; fats_per_100: number; fibers_per_100: number };

export default function DietSpace({ self, clientName, foods: catalogue, intake, plan, models, profile, weight, relation, askRelation = false, back, saveTargets, saveRelation, createPlan, stopPlan, removePlan, saveModel, createFood, mealTimes, saveMealTimes, panel }: {
  self: boolean;
  clientName: string;
  foods: Food[];
  intake: ClientIntake | null;
  /** La diète suivie en ce moment. */
  plan: DietModel | null;
  /** Modèles du coach et anciennes diètes. */
  models: DietModel[];
  profile: NutritionProfile | null;
  weight: number | null;
  relation: EatingRelation | null;
  askRelation?: boolean;
  back: string;
  saveTargets: (data: NutritionProfileInput) => Promise<{ error?: string }>;
  saveRelation?: (value: string) => Promise<{ error?: string }>;
  createPlan: (name: string, mode: DietMode, meals: DietPlanMealInput[], structure: DietStructure) => Promise<{ error?: string }>;
  stopPlan: (id: string) => Promise<{ error?: string }>;
  removePlan: (id: string) => Promise<{ error?: string }>;
  saveModel?: (name: string, mode: DietMode, meals: DietPlanMealInput[], structure: DietStructure) => Promise<{ error?: string }>;
  createFood?: (food: NewFood) => Promise<{ food?: Food; error?: string }>;
  /** Pour soi : l'heure de chaque repas dans l'agenda, et de quoi la changer. */
  mealTimes?: Record<string, string>;
  saveMealTimes?: (times: MealTime[]) => Promise<{ error?: string }>;
  panel?: React.ReactNode;
}) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const mounted = useSyncExternalStore(none, () => true, () => false);
  const [mine, setMine] = useState<Food[]>([]);
  const foods = useMemo(() => (mine.length ? [...mine, ...catalogue] : catalogue), [mine, catalogue]);
  const byId = useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods]);
  const watch = useMemo(() => buildFoodWatchContext(intake), [intake]);
  const targets = useTargets(profile, weight, relation, askRelation);

  const [way, setWay] = useState<Way>(plan ? (plan.mode === "flexible" ? "souple" : "fixe") : self ? "libre" : "fixe");
  const [name, setName] = useState(plan?.name ?? "");
  const [structure, setStructure] = useState<DietStructure>(plan?.structure ?? "daily");
  const [day, setDay] = useState<DayOfWeek>("lun");
  const [rows, setRows] = useState<Row[]>(() => (plan ? toRows(plan, new Set(foods.map((f) => f.id))) : []));
  const [slots, setSlots] = useState<string[]>(() => ORDER.filter((k) => plan?.meals.some((m) => m.meal_slot === k)));
  const [current, setCurrent] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [times, setTimes] = useState<Record<string, string>>(mealTimes ?? {});
  const [timed, setTimed] = useState(false);
  const [family, setFamily] = useState<NeedKey | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"auto" | "besoins" | "modeles" | "menu" | "aliment" | "repas" | "garder" | "fiche" | "notes" | null>(null);
  const [then, setThen] = useState<"auto" | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [modelName, setModelName] = useState("");
  const [quick, setQuick] = useState({ meals: Math.min(5, Math.max(3, intake?.meals_ideal ?? 4)), diet: (intake?.diet_type ?? "omnivore") as DietType, week: false, seed: 0 });
  const strip = useRef<HTMLDivElement>(null);

  useScrollLock();
  const slot = current && slots.includes(current) ? current : slots[0] ?? null;
  useEffect(() => {
    strip.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [slot]);

  const [hold, holdMenu] = useHoldMenu<Row>((r) => {
    const name = byId.get(r.foodId)?.name ?? "";
    return {
      title: name,
      actions: [
        { label: "Régler", icon: Scale, run: () => setEditId(r.id) },
        { label: "Retirer", icon: Trash2, danger: true, run: () => removeRows([r], t("{name} retiré.", { name })) },
      ],
    };
  });

  if (!mounted) return null;

  const onDay = structure === "weekly" ? day : null;
  const today = rows.filter((r) => r.day === onDay);
  const meal = today.filter((r) => r.slot === slot);
  const sum = (list: Row[]) => list.reduce((a, r) => {
    const f = byId.get(r.foodId);
    if (!f || r.variant > 1) return a;
    const m = macrosFor(f, r.grams);
    return { calories: a.calories + m.calories, proteins: a.proteins + m.proteins, carbs: a.carbs + m.carbs, fats: a.fats + m.fats };
  }, { calories: 0, proteins: 0, carbs: 0, fats: 0 });
  const total = sum(today), goal = targets.value;
  const empty = way !== "libre" && slots.length === 0;
  const row = rows.find((r) => r.id === editId) ?? null;
  const rowFood = row ? byId.get(row.foodId) ?? null : null;
  const needs = slot ? missingNeeds(slot, meal.flatMap((r) => byId.get(r.foodId) ?? [])) : [];
  const timeOf = (k: string) => times[k] ?? MEAL_SLOT_TIMES[k] ?? "12:30";
  const label = (k: string) => t(SLOTS.find(([s]) => s === k)?.[1] ?? k);
  const first = clientName.split(" ")[0];

  const edit = (next: Row[] | ((p: Row[]) => Row[])) => { setRows(next); setDirty(true); };
  const patch = (id: string, p: Partial<Row>) => edit((l) => l.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const inputs = (list = rows): DietPlanMealInput[] => list
    .filter((r) => slots.includes(r.slot) && r.grams > 0 && (structure === "weekly" ? r.day : !r.day))
    .map((r, i) => ({ meal_slot: r.slot, food_id: r.foodId, quantity_g: Math.round(r.grams), position: i, day_of_week: r.day, notes: r.notes.trim() || null, variant_group: r.variant > 1 ? r.variant : null }));

  function openAuto() {
    if (goal) { setSheet("auto"); return; }
    setThen("auto");
    setSheet("besoins");
  }
  function fill(seed: number) {
    const allowed = (f: Food) => checkFoodWatch(f, { ...watch, diet: null, excludedCategoryKeywords: [] }).length === 0;
    // Relation compliquée à la nourriture : des portions courantes, aucun chiffre visé.
    const aim = targets.blocked ? null : goal;
    const days: (DayOfWeek | null)[] = quick.week ? WEEK : [null];
    const before = { rows, slots, structure };
    const next = days.flatMap((d, i) => buildMenu({ foods, targets: aim, meals: quick.meals, diet: quick.diet, seed: seed + i, allowed }).map((m) => ({ id: uid(), slot: m.slot, day: d, foodId: m.food.id, grams: m.grams, notes: "", variant: 1 })));
    if (!next.length) { setError(t("Aucun aliment du catalogue ne convient. Pars de 0.")); return; }
    edit(next);
    setSlots(MENU_SLOTS[quick.meals]);
    setStructure(quick.week ? "weekly" : "daily");
    setDay("lun");
    setCurrent(null);
    setQuick({ ...quick, seed: seed + 1 });
    setError(null);
    setSheet(null);
    if (before.rows.length) toast(t("Repas remplacés."), { onAction: () => { setRows(before.rows); setSlots(before.slots); setStructure(before.structure); } });
  }
  function blank() {
    setSlots(MENU_SLOTS[quick.meals]);
    setDirty(true);
  }
  function load(m: DietModel) {
    const next = toRows(m, new Set(byId.keys()));
    edit(next);
    setSlots(ORDER.filter((k) => next.some((r) => r.slot === k)));
    setStructure(m.structure);
    setWay(m.mode === "flexible" ? "souple" : "fixe");
    if (!name) setName(m.name);
    setCurrent(null);
    setSheet(null);
  }
  function adjust() {
    if (!goal) { setSheet("besoins"); return; }
    const main = today.filter((r) => r.variant === 1 && byId.has(r.foodId));
    const res = autoAdjustQuantities(main.map((r) => ({ localId: r.id, foodId: r.foodId, quantityG: r.grams })), foods, goal);
    if (!res) { toast(t("Il manque une source de protéines, de glucides ou de lipides."), { error: true }); return; }
    const before = rows;
    edit((l) => l.map((r) => (r.id in res ? { ...r, grams: res[r.id] } : r)));
    toast(t("Grammes ajustés."), { onAction: () => setRows(before) });
  }
  function toggleWeek() {
    const before = { rows, structure };
    if (structure === "daily") {
      edit(WEEK.flatMap((d) => rows.map((r) => ({ ...r, id: uid(), day: d }))));
      setStructure("weekly");
    } else {
      edit(rows.filter((r) => r.day === day).map((r) => ({ ...r, day: null })));
      setStructure("daily");
    }
    setSheet(null);
    toast(t(structure === "daily" ? "Un menu par jour." : "Le même menu chaque jour."), { onAction: () => { setRows(before.rows); setStructure(before.structure); } });
  }
  function add(food: Food) {
    if (!slot) return;
    const past = rows.find((r) => r.foodId === food.id);
    const per = food.calories_per_100;
    edit((l) => [...l, { id: uid(), slot, day: onDay, foodId: food.id, grams: past?.grams ?? (per > 500 ? 15 : per > 300 ? 40 : 120), notes: "", variant: 1 }]);
  }
  function removeRows(list: Row[], message: string) {
    const before = rows, ids = new Set(list.map((r) => r.id));
    edit(rows.filter((r) => !ids.has(r.id)));
    setEditId(null);
    toast(message, { onAction: () => setRows(before) });
  }
  function removeMeal() {
    if (!slot) return;
    const before = { rows, slots };
    edit(rows.filter((r) => r.slot !== slot));
    setSlots(slots.filter((s) => s !== slot));
    setCurrent(null);
    toast(t("{name} retiré.", { name: label(slot) }), { onAction: () => { setRows(before.rows); setSlots(before.slots); } });
  }
  function rename(to: string) {
    if (!slot || slots.includes(to)) return;
    edit(rows.map((r) => (r.slot === slot ? { ...r, slot: to } : r)));
    setSlots(ORDER.filter((k) => (k === to ? true : k !== slot && slots.includes(k))));
    setCurrent(to);
  }
  function swap(r: Row, to: Food) {
    const from = byId.get(r.foodId);
    patch(r.id, { foodId: to.id, grams: from ? Math.max(5, Math.round(equivalentGrams(from, r.grams, to) / 5) * 5) : r.grams });
  }

  async function keepTargets(): Promise<boolean> {
    const data = targets.input();
    if (!data) { setError(t("Il manque le poids, la taille ou l'âge.")); return false; }
    const res = await saveTargets(data);
    if (res.error) { setError(res.error); return false; }
    setError(null);
    return true;
  }
  async function save() {
    setSaving(true);
    setError(null);
    if (way === "libre") {
      const ok = await keepTargets();
      const res = ok && plan ? await stopPlan(plan.id) : {};
      setSaving(false);
      if (res.error) setError(res.error);
      if (!ok || res.error) return;
    } else {
      const meals = inputs();
      if (!meals.length) { setSaving(false); setError(t("Ajoute au moins un aliment.")); return; }
      // Juste une heure changée : la diète reste la même, seul l'agenda bouge.
      const same = plan && !dirty && way === (plan.mode === "flexible" ? "souple" : "fixe");
      const mode: DietMode = way === "souple" ? "flexible" : plan?.mode === "fixed_flexible" ? "fixed_flexible" : "fixed";
      const res = same ? {} : await createPlan(name.trim() || t(way === "souple" ? "Plan souple" : "Ma diète"), mode, meals, structure);
      const agenda = !res.error && saveMealTimes && (timed || !same)
        ? await saveMealTimes(WEEK.flatMap((d, i) => [...new Set(meals.filter((m) => !m.day_of_week || m.day_of_week === d).map((m) => m.meal_slot))].map((k) => ({ day: i + 1, slot: k, time: timeOf(k) }))))
        : {};
      setSaving(false);
      if (res.error) { setError(res.error); return; }
      if (agenda.error) toast(t(agenda.error), { error: true });
    }
    toast(self ? t("C'est enregistré.") : t("Envoyé à {name}.", { name: first }));
    router.push(back);
  }
  async function leave() {
    if ((dirty || timed) && rows.length && !(await confirm(t("Quitter sans enregistrer ?"), { confirmLabel: t("Quitter") }))) return;
    router.push(back);
  }
  async function drop() {
    if (!plan) return;
    setSheet(null);
    const res = await removePlan(plan.id);
    if (res.error) { setError(res.error); return; }
    toast(t("Diète supprimée."), {
      onAction: async () => {
        await createPlan(plan.name, plan.mode, plan.meals.map((m, i) => ({ ...m, position: i })), plan.structure);
        router.refresh();
      },
    });
    router.push(back);
  }

  const openFoods = (k: NeedKey | null = null) => { setFamily(k); setSheet("aliment"); };
  const option = (text: string, Icon: typeof Plus, run: () => void, bad = false) => (
    <button type="button" className="ep-group-row" onClick={run}><Icon size={21} aria-hidden style={bad ? { color: "var(--ep-bad)" } : undefined} /><span className="ep-group-text"><strong style={bad ? { color: "var(--ep-bad)" } : undefined}>{t(text)}</strong></span></button>
  );
  const seg = <T extends string | number>(title: string, options: { key: T; label: string }[], value: T, pick: (v: T) => void) => (
    <section className="ep-quick">
      <h3>{t(title)}</h3>
      <div className="ep-seg" role="radiogroup" aria-label={t(title)}>
        {options.map((o) => <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => pick(o.key)}>{t(o.label)}</button>)}
      </div>
    </section>
  );
  const answer = async (v: EatingRelation) => { const res = await saveRelation?.(v); if (res?.error) setError(res.error); else targets.setRel(v); };

  return createPortal(
    <div className="ep-space" role="dialog" aria-modal="true" aria-label={t("Ma diète")}>
      <header className="ep-space-bar">
        <button type="button" className="ep-round-btn" onClick={leave} aria-label={t("Fermer")}><X size={21} aria-hidden /></button>
        {way === "libre" ? <span className="flex-1" /> : <input value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} placeholder={t("Nom de la diète")} aria-label={t("Nom de la diète")} />}
        {way !== "libre" && !empty && <button type="button" className="ep-round-btn" onClick={() => setSheet("menu")} aria-label={t("Plus")}><Ellipsis size={21} aria-hidden /></button>}
        {!empty && <button type="button" className="ep-space-save" onClick={save} disabled={saving || (way === "libre" ? !goal : !rows.length)}>{saving ? <Loader2 size={18} className="animate-spin" aria-label={t("Un instant…")} /> : t(self ? "Enregistrer" : "Envoyer")}</button>}
      </header>

      <div className="ep-diet-ways">
        <div className="ep-seg" role="radiogroup" aria-label={t("Ma façon de manger")}>
          {WAYS.map((w) => <button key={w.key} type="button" role="radio" aria-checked={way === w.key} onClick={() => { setWay(w.key); setError(null); }}>{t(w.label)}</button>)}
        </div>
      </div>

      {way !== "libre" && !empty && (
        <>
          <button type="button" className="ep-diet-sum" onClick={() => setSheet("besoins")} aria-label={t("Mes besoins")}>
            {([["kcal", "kcal", total.calories, goal?.calories], ["prot", "Protéines", total.proteins, goal?.proteins], ["glu", "Glucides", total.carbs, goal?.carbs], ["lip", "Lipides", total.fats, goal?.fats]] as const).map(([hue, text, v, g]) => (
              <span key={hue} data-hue={hue}>
                <strong>{Math.round(v)}{g ? <small>/{g}</small> : null}</strong>
                <i><b style={{ width: `${g ? Math.min(100, (v / g) * 100) : 0}%` }} data-over={(g && v > g * 1.08) || undefined} /></i>
                <em>{t(text)}</em>
              </span>
            ))}
          </button>
          {structure === "weekly" && (
            <div className="ep-days" role="group" aria-label={t("Jour")} style={{ padding: "0 16px" }}>
              {WEEK.map((d, i) => <button key={d} type="button" aria-pressed={day === d} aria-label={t(WEEK_NAMES[i])} onClick={() => setDay(d)}>{t(WEEK_NAMES[i]).charAt(0)}</button>)}
            </div>
          )}
          <div ref={strip} className="ep-space-tabs" role="tablist" aria-label={t("Repas")}>
            {slots.map((k) => <button key={k} type="button" role="tab" aria-selected={k === slot} onClick={() => setCurrent(k)}>{label(k)}<i>{Math.round(sum(today.filter((r) => r.slot === k)).calories)}</i></button>)}
            {slots.length < SLOTS.length && <button type="button" data-add onClick={() => setSheet("repas")} aria-label={t("Ajouter un repas")} title={t("Ajouter un repas")}><Plus size={19} aria-hidden /></button>}
          </div>
        </>
      )}

      <div className="ep-space-page">
        {error && <p role="alert" className="ep-space-error">{t(error)}</p>}
        {way === "libre" ? (
          <TargetsForm s={targets} onAnswer={saveRelation ? answer : undefined} />
        ) : empty ? (
          <div className="ep-space-start">
            <button type="button" onClick={openAuto}><Pic name="cible" size={60} /><strong>{t("Sur mesure")}</strong></button>
            <button type="button" onClick={blank}><Pic name="bol" size={60} /><strong>{t("De 0")}</strong></button>
            {models.length > 0 && <button type="button" onClick={() => setSheet("modeles")}><Pic name="logbook" size={60} /><strong>{t("Un modèle")}</strong></button>}
          </div>
        ) : slot && (
          <section aria-label={label(slot)}>
            {meal.length === 0 ? (
              <button type="button" className="ep-session-empty" onClick={() => openFoods()}><Pic name={mealPic(SLOTS.find(([k]) => k === slot)?.[1])} size={96} /><span>{t("Ajouter un aliment")}</span></button>
            ) : (
              <ul className="ep-lines">
                {meal.map((r) => {
                  const f = byId.get(r.foodId);
                  if (!f) return null;
                  const warn = checkFoodWatch(f, watch);
                  return (
                    <li key={r.id} className="ep-line">
                      <button type="button" {...hold(r)} onClick={() => setEditId(r.id)}>
                        <Pic name={foodPic(f.name, f.category)} size={48} />
                        <span><strong>{f.name}</strong><small data-warn={warn.length > 0 || undefined}>{warn.length ? warn.join(", ") : r.variant > 1 ? t("Autre choix") : `${Math.round(macrosFor(f, r.grams).calories)} kcal`}</small></span>
                      </button>
                      <label className="ep-food-qty" style={{ marginRight: 16 }}>
                        <input inputMode="numeric" value={r.grams || ""} onFocus={(e) => e.currentTarget.select()} onChange={(e) => patch(r.id, { grams: Math.min(2000, parseInt(e.target.value, 10) || 0) })} aria-label={`${t("Grammes de")} ${f.name}`} />
                        <span>g</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            {needs.length > 0 && (
              <div className="ep-needs" aria-label={t("Ce qu'il manque")}>
                {needs.map((n) => <button key={n.key} type="button" onClick={() => openFoods(n.key)}><Plus size={15} aria-hidden />{t(n.label)}</button>)}
              </div>
            )}
            <div className="ep-diet-meal">
              <Select value={slot} onChange={(e) => rename(e.target.value)} aria-label={t("Moment du repas")} className="ep-build-input">
                {SLOTS.filter(([k]) => k === slot || !slots.includes(k)).map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}
              </Select>
              {saveMealTimes && <input type="time" className="ep-build-input" data-time value={timeOf(slot)} onChange={(e) => { if (!e.target.value) return; setTimes({ ...times, [slot]: e.target.value }); setTimed(true); }} aria-label={t("Heure du repas")} />}
              <button type="button" className="ep-round-btn" onClick={removeMeal} aria-label={t("Supprimer le repas")} title={t("Supprimer le repas")}><Trash2 size={18} aria-hidden /></button>
            </div>
          </section>
        )}
      </div>

      {way !== "libre" && !empty && (
        <div className="ep-space-tools ep-glass">
          <button type="button" onClick={openAuto} aria-label={t("Remplir sur mesure")} title={t("Remplir sur mesure")}><Sparkles size={21} aria-hidden /></button>
          <button type="button" onClick={adjust} aria-label={t("Ajuster les grammes")} title={t("Ajuster les grammes")}><Scale size={21} aria-hidden /></button>
          <button type="button" onClick={toggleWeek} aria-pressed={structure === "weekly"} aria-label={t("Un menu par jour")} title={t("Un menu par jour")}><CalendarDays size={21} aria-hidden /></button>
          <button type="button" onClick={() => setSheet("notes")} aria-label={t("Mes notes")} title={t("Mes notes")}><NotebookPen size={20} aria-hidden /></button>
          {panel && <button type="button" onClick={() => setSheet("fiche")} aria-label={`${t("Fiche")} ${first}`} title={t("Fiche")}><ClipboardList size={21} aria-hidden /></button>}
          <button type="button" data-main onClick={() => openFoods()}><Plus size={20} aria-hidden />{t("Aliment")}</button>
        </div>
      )}

      {holdMenu}
      {sheet === "besoins" && (
        <Sheet label={t("Mes besoins")} onClose={() => { setSheet(null); setThen(null); }} footer={<button type="button" className="ep-btn-primary w-full" disabled={!goal || targets.needsAnswer} onClick={async () => { if (await keepTargets()) { setSheet(then); setThen(null); } }}>{t("Enregistrer")}</button>}>
          <div style={{ paddingTop: 22 }}>{error && <p role="alert" className="ep-space-error">{t(error)}</p>}<TargetsForm s={targets} onAnswer={saveRelation ? answer : undefined} /></div>
        </Sheet>
      )}
      {sheet === "auto" && (
        <Sheet label={t("Sur mesure")} onClose={() => setSheet(null)} footer={<button type="button" className="ep-btn-primary w-full" onClick={() => fill(quick.seed)}>{goal && !targets.blocked ? `${t("Créer mes repas")} · ${goal.calories} kcal` : t("Créer mes repas")}</button>}>
          <div className="ep-form">
            <h2 className="ep-sheet-title">{t("Sur mesure")}</h2>
            {seg("Repas par jour", [3, 4, 5].map((n) => ({ key: n, label: String(n) })), quick.meals, (meals) => setQuick({ ...quick, meals }))}
            {seg("Régime", DIETS, quick.diet, (diet) => setQuick({ ...quick, diet }))}
            {seg("Menus", [{ key: 0, label: "Le même chaque jour" }, { key: 1, label: "Un par jour" }], quick.week ? 1 : 0, (n) => setQuick({ ...quick, week: n === 1 }))}
          </div>
        </Sheet>
      )}
      {sheet === "modeles" && (
        <Sheet label={t("Modèles")} onClose={() => setSheet(null)}>
          <h2 className="ep-sheet-title">{t("Modèles")}</h2>
          <div className="ep-group" data-inset>
            {models.map((m) => <button key={m.id} type="button" className="ep-group-row" onClick={() => load(m)}><span className="ep-group-text"><strong>{m.name}</strong></span><span className="ep-group-side">{new Set(m.meals.map((x) => x.meal_slot)).size} {t("repas")}</span></button>)}
          </div>
        </Sheet>
      )}
      {sheet === "repas" && (
        <Sheet label={t("Ajouter un repas")} onClose={() => setSheet(null)}>
          <div className="ep-group" data-inset style={{ paddingTop: 30 }}>
            {SLOTS.filter(([k]) => !slots.includes(k)).map(([k, l]) => <button key={k} type="button" className="ep-group-row" onClick={() => { setSlots(ORDER.filter((x) => x === k || slots.includes(x))); setCurrent(k); setSheet(null); }}><Pic name={mealPic(l)} size={40} /><span className="ep-group-text"><strong>{t(l)}</strong></span></button>)}
          </div>
        </Sheet>
      )}
      {sheet === "aliment" && slot && <FoodPicker foods={foods} chosen={meal} start={family} create={createFood ? async (f) => { const res = await createFood(f); if (res.food) { const food = res.food; setMine((l) => [food, ...l]); add(food); } return res; } : undefined} warn={(f) => checkFoodWatch(f, watch)} onPick={add} onUnpick={(id) => edit(rows.filter((r) => r.id !== id))} onClose={() => setSheet(null)} />}
      {sheet === "menu" && (
        <Sheet label={t("Plus")} onClose={() => setSheet(null)}>
          <div className="ep-group ep-settings" data-inset style={{ paddingTop: 30 }}>
            {models.length > 0 && option("Partir d'un modèle", Copy, () => setSheet("modeles"))}
            {structure === "weekly" && option("Copier ce jour sur la semaine", Copy, () => { const before = rows; edit(WEEK.flatMap((d) => today.map((r) => ({ ...r, id: d === day ? r.id : uid(), day: d })))); setSheet(null); toast(t("Copié sur la semaine."), { onAction: () => setRows(before) }); })}
            {saveModel && option("Garder comme modèle", BookmarkPlus, () => { setModelName(name); setSheet("garder"); })}
            {option("Vider les repas", Trash2, () => { const before = { rows, slots }; edit([]); setSlots([]); setSheet(null); toast(t("Repas vidés."), { onAction: () => { setRows(before.rows); setSlots(before.slots); } }); })}
            {plan && option("Supprimer la diète", Trash2, drop, true)}
          </div>
        </Sheet>
      )}
      {sheet === "garder" && saveModel && (
        <Sheet label={t("Garder comme modèle")} onClose={() => setSheet(null)} footer={<button type="button" className="ep-btn-primary w-full" disabled={!modelName.trim()} onClick={async () => { const res = await saveModel(modelName.trim(), way === "souple" ? "flexible" : "fixed", inputs(), structure); setSheet(null); toast(res.error ? t(res.error) : t("Modèle gardé."), { error: !!res.error }); }}>{t("Garder comme modèle")}</button>}>
          <input className="ep-build-input" style={{ marginTop: 40 }} value={modelName} onChange={(e) => setModelName(e.target.value)} placeholder={t("Nom du modèle")} aria-label={t("Nom du modèle")} autoFocus />
        </Sheet>
      )}
      {sheet === "notes" && <NotesPeek topic="diete" self={self} onClose={() => setSheet(null)} />}
      {sheet === "fiche" && panel && <Sheet label={t("Fiche")} onClose={() => setSheet(null)}><div style={{ paddingTop: 30 }}>{panel}</div></Sheet>}

      {row && rowFood && (
        <RowSheet key={row.id} row={row} food={rowFood} foods={foods} allowed={(f) => checkFoodWatch(f, watch).length === 0} onGrams={(grams) => patch(row.id, { grams })} onNotes={(notes) => patch(row.id, { notes })} onSwap={(f) => swap(row, f)} onVariant={() => patch(row.id, { variant: row.variant > 1 ? 1 : 2 })} onRemove={() => removeRows([row], t("{name} retiré.", { name: rowFood.name }))} onClose={() => setEditId(null)} />
      )}
    </div>,
    document.body
  );
}

function RowSheet({ row, food, foods, allowed, onGrams, onNotes, onSwap, onVariant, onRemove, onClose }: {
  row: Row; food: Food; foods: Food[]; allowed: (f: Food) => boolean;
  onGrams: (g: number) => void; onNotes: (v: string) => void; onSwap: (f: Food) => void; onVariant: () => void; onRemove: () => void; onClose: () => void;
}) {
  const t = useT();
  const [swapping, setSwapping] = useState(false);
  const m = macrosFor(food, row.grams);
  const step = row.grams >= 60 ? 10 : 5;
  const others = useMemo(() => (swapping ? similarFoods(food, row.grams, foods.filter((f) => f.id === food.id || allowed(f)), 12) : []), [swapping, food, row.grams, foods, allowed]);
  return (
    <Sheet label={food.name} onClose={onClose} footer={<button type="button" onClick={onClose} className="ep-btn-primary w-full">{t("Terminé")}</button>}>
      <div className="ep-form">
        <div className="ep-edit-head"><Pic name={foodPic(food.name, food.category)} size={52} /><h2>{food.name}</h2></div>
        <div className="ep-diet-qty">
          <button type="button" className="ep-round-btn" aria-label={t("Moins")} onClick={() => onGrams(Math.max(5, row.grams - step))}><Minus size={20} aria-hidden /></button>
          <label><input data-big inputMode="numeric" value={row.grams || ""} onFocus={(e) => e.currentTarget.select()} onChange={(e) => onGrams(Math.min(2000, parseInt(e.target.value, 10) || 0))} aria-label={t("Quantité en grammes")} /><span>g</span></label>
          <button type="button" className="ep-round-btn" aria-label={t("Plus")} onClick={() => onGrams(row.grams + step)}><Plus size={20} aria-hidden /></button>
        </div>
        <p className="ep-diet-facts">{[simpleEquivalent(food, row.grams), `${Math.round(m.calories)} kcal`, `${Math.round(m.proteins)} g ${t("de protéines")}`].filter(Boolean).join(" · ")}</p>
        {swapping && (
          <ul className="ep-lines" data-pick style={{ margin: 0 }}>
            {others.map(({ food: f, grams }) => <li key={f.id} className="ep-line"><button type="button" onClick={() => { onSwap(f); setSwapping(false); }} style={{ paddingLeft: 0 }}><Pic name={foodPic(f.name, f.category)} size={44} /><span><strong>{f.name}</strong><small>{Math.round(grams)} g</small></span></button></li>)}
          </ul>
        )}
        {!swapping && <input value={row.notes} onChange={(e) => onNotes(e.target.value)} placeholder={t("Cuisson, marque…")} aria-label={t("Note")} className="ep-build-input" />}
        <div className="ep-edit-acts">
          <button type="button" aria-pressed={swapping} onClick={() => setSwapping(!swapping)}><Repeat2 size={20} aria-hidden />{t("Changer")}</button>
          <button type="button" aria-pressed={row.variant > 1} onClick={onVariant}><Shuffle size={20} aria-hidden />{t("Autre choix")}</button>
          <button type="button" data-bad onClick={onRemove}><Trash2 size={20} aria-hidden />{t("Retirer")}</button>
        </div>
      </div>
    </Sheet>
  );
}

const FAMILIES = [["proteine", "Protéines"], ["feculent", "Féculents"], ["legume", "Légumes"], ["fruit", "Fruits"], ["laitier", "Laitages"], ["gras", "Gras"]] as const;

const CATEGORY: Record<string, string> = { proteine: "Viandes", feculent: "Feculents", legume: "Legumes", fruit: "Fruits", laitier: "Laitiers", gras: "Matieres grasses" };
const amount = (v: string) => Math.max(0, Number(v.replace(",", ".")) || 0);

function FoodPicker({ foods, chosen, start, create, warn, onPick, onUnpick, onClose }: { foods: Food[]; chosen: Row[]; start: NeedKey | null; create?: (f: NewFood) => Promise<{ food?: Food; error?: string }>; warn: (f: Food) => string[]; onPick: (f: Food) => void; onUnpick: (rowId: string) => void; onClose: () => void }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [family, setFamily] = useState<(typeof FAMILIES)[number][0] | null>(start);
  const [draft, setDraft] = useState<{ name: string; kcal: string; p: string; c: string; f: string } | null>(null);
  const [brands, setBrands] = useState<{ q: string; foods: NewFood[]; state: "loading" | "ok" | "error" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useMemo(() => searchFoods(foods, q, { planIds: new Set(), recentIds: [], counts: new Map() }, family ?? "tout", 50), [foods, q, family]);
  const have = new Map(chosen.map((c) => [c.foodId, c.id]));
  const text = q.trim();
  const macros = draft ? { p: amount(draft.p), c: amount(draft.c), f: amount(draft.f) } : null;
  const kcal = draft && macros ? (draft.kcal ? amount(draft.kcal) : Math.round(macros.p * 4 + macros.c * 4 + macros.f * 9)) : 0;

  async function keep(f: NewFood) {
    if (!create || busy) return;
    setBusy(true);
    setError(null);
    const res = await create(f).catch(() => ({ error: "Connexion perdue, réessaie." as string, food: undefined }));
    setBusy(false);
    if (!res.food) { setError(res.error ?? "Erreur."); return; }
    setDraft(null);
    setBrands(null);
    setQ("");
  }
  async function searchBrands() {
    setBrands({ q: text, foods: [], state: "loading" });
    try {
      const res = await fetch(`/api/food-search?q=${encodeURIComponent(text)}`);
      const data = await res.json();
      setBrands({ q: text, foods: data.foods ?? [], state: !res.ok || data.error ? "error" : "ok" });
    } catch {
      setBrands({ q: text, foods: [], state: "error" });
    }
  }

  if (draft && macros) {
    const field = (k: "kcal" | "p" | "c" | "f", title: string, hue: string) => (
      <label data-hue={hue}><span>{t(title)}</span><input inputMode="decimal" value={draft[k]} placeholder={k === "kcal" && kcal ? String(kcal) : "0"} onChange={(e) => setDraft({ ...draft, [k]: e.target.value.replace(/[^\d.,]/g, "").slice(0, 6) })} aria-label={t(title)} /></label>
    );
    return (
      <Sheet label={t("Créer un aliment")} onClose={() => setDraft(null)} footer={<button type="button" className="ep-btn-primary w-full" disabled={!draft.name.trim() || !kcal || busy} onClick={() => keep({ name: draft.name.trim(), category: family ? CATEGORY[family] : "Divers", calories_per_100: kcal, proteins_per_100: macros.p, carbs_per_100: macros.c, fats_per_100: macros.f, fibers_per_100: 0 })}>{busy ? t("Un instant…") : t("Ajouter")}</button>}>
        <div className="ep-form">
          <div className="ep-edit-head"><Pic name={foodPic(draft.name, family ? CATEGORY[family] : "")} size={52} /><input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder={t("Nom de l'aliment")} aria-label={t("Nom de l'aliment")} maxLength={200} /></div>
          <div className="ep-chips" data-flush>{FAMILIES.map(([k, l]) => <button key={k} type="button" aria-pressed={family === k} onClick={() => setFamily(family === k ? null : k)} className="ep-chip">{t(l)}</button>)}</div>
          <section className="ep-quick">
            <h3>{t("Pour 100 g, comme sur l'étiquette")}</h3>
            <div className="ep-food-new">{field("kcal", "kcal", "kcal")}{field("p", "Protéines", "prot")}{field("c", "Glucides", "glu")}{field("f", "Lipides", "lip")}</div>
          </section>
          {error && <p role="alert" className="ep-space-error">{t(error)}</p>}
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet label={t("Ajouter un aliment")} onClose={onClose} footer={<button type="button" onClick={onClose} className="ep-btn-primary w-full">{chosen.length ? `${t("Terminé")} · ${chosen.length}` : t("Fermer")}</button>} top={<>
        <label className="ep-pick-search"><Search size={19} aria-hidden /><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setBrands(null); setError(null); }} placeholder={t("Riz, poulet, skyr…")} aria-label={t("Chercher un aliment")} autoComplete="off" /></label>
        <div className="ep-chips">{FAMILIES.map(([k, l]) => <button key={k} type="button" aria-pressed={family === k} onClick={() => setFamily(family === k ? null : k)} className="ep-chip">{t(l)}</button>)}</div>
      </>}>
      <ul className="ep-lines" data-pick>
        {list.map((f) => {
          const on = have.get(f.id), bad = warn(f);
          return (
            <li key={f.id} className="ep-line">
              <button type="button" aria-pressed={!!on} onClick={() => (on ? onUnpick(on) : onPick(f))}>
                <Pic name={foodPic(f.name, f.category)} size={48} />
                <span><strong>{f.name}</strong><small data-warn={bad.length > 0 || undefined}>{bad.length ? bad.join(", ") : `${Math.round(f.calories_per_100)} kcal · ${Math.round(f.proteins_per_100)} g ${t("de protéines")}`}</small></span>
                <i data-on={!!on || undefined}>{on ? <Check size={17} strokeWidth={3} aria-hidden /> : <Plus size={18} aria-hidden />}</i>
              </button>
            </li>
          );
        })}
        {brands?.foods.map((f) => (
          <li key={f.name} className="ep-line">
            <button type="button" disabled={busy} onClick={() => keep(f)}>
              <Pic name={foodPic(f.name, f.category)} size={48} />
              <span><strong>{f.name}</strong><small>{Math.round(f.calories_per_100)} kcal · {Math.round(f.proteins_per_100)} g {t("de protéines")}</small></span>
              <i><Plus size={18} aria-hidden /></i>
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="ep-space-error">{t(error)}</p>}
      {create && (
        <div className="ep-group ep-settings" data-inset>
          {text.length >= 3 && brands?.q !== text && <button type="button" className="ep-group-row" onClick={searchBrands}><Search size={21} aria-hidden /><span className="ep-group-text"><strong>{t("Chercher une marque")}</strong></span></button>}
          {brands && brands.state !== "ok" && <p className="ep-diet-none">{t(brands.state === "loading" ? "Recherche…" : "La recherche n'a pas répondu.")}</p>}
          {brands?.state === "ok" && brands.foods.length === 0 && <p className="ep-diet-none">{t("Aucune marque trouvée.")}</p>}
          <button type="button" className="ep-group-row" onClick={() => { setError(null); setDraft({ name: text, kcal: "", p: "", c: "", f: "" }); }}><Plus size={21} aria-hidden /><span className="ep-group-text"><strong>{text ? t("Créer « {name} »", { name: text }) : t("Créer un aliment")}</strong></span></button>
        </div>
      )}
    </Sheet>
  );
}
