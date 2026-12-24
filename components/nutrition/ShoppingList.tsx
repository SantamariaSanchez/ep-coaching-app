"use client";

// Courses (24/12/2026, « voir pour un repas, enlève le stock ») : une période,
// un repas ou tous, et la liste rangée par rayon. On coche en magasin, on ajoute
// ce qui n'est pas dans la diète, on partage. Tout reste sur l'appareil.

import { useMemo, useState, useSyncExternalStore } from "react";
import { Check, Copy, Plus, RotateCcw, Share2, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Pic from "@/components/ui/Pic";
import { aggregatePlan, fmtGrams, RAYONS, rawEquivalent, rayonOf, roundUpForShopping, simpleEquivalent, type ShoppingLine } from "@/lib/diet-day";
import { slotLabel, slotRank, type VariantChoice } from "@/lib/nutrition-engine";
import { cleanCart, EMPTY_CART, FOOD_IDEAS, habitsList, type Cart } from "@/lib/shopping-list";
import type { DietPlanWithMeals, FoodLogWithFood } from "@/utils/nutrition";

const PERIODS = [1, 3, 7, 14] as const;
const STORE_KEY = "ep-courses-v2";
const noopSubscribe = () => () => {};

function readCart(planKey: string, today: string): Cart {
  try {
    return cleanCart(JSON.parse(localStorage.getItem(STORE_KEY) ?? "null"), planKey, today);
  } catch {
    return EMPTY_CART;
  }
}

type Row = { id: string; name: string; qty: string | null; hint: string | null; mine: boolean };

export default function ShoppingList({ plan, today, logs }: {
  plan: DietPlanWithMeals | null;
  today: string;
  /** Sans plan : la liste vient de ce qui est mangé le plus souvent. */
  logs: FoodLogWithFood[];
}) {
  const t = useT();
  const toast = useToast();
  const planned = (plan?.diet_plan_meals.length ?? 0) > 0;
  const planKey = plan?.id ?? "habitudes";
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [state, setState] = useState<Cart | null>(null);
  const cart = state ?? (mounted ? readCart(planKey, today) : EMPTY_CART);
  const [text, setText] = useState("");

  function update(patch: Partial<Cart>) {
    const next = { ...cart, ...patch, planKey, on: today };
    setState(next);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(next));
    } catch {
      // Stockage indisponible : la liste marche quand même.
    }
  }

  // Les repas du plan, ou ceux qu'on note sans plan.
  const slots = useMemo(
    () => [...new Set((planned ? plan!.diet_plan_meals : logs).map((m) => m.meal_slot).filter((s): s is string => !!s))].sort((a, b) => slotRank(a) - slotRank(b)),
    [plan, planned, logs]
  );
  const slot = cart.slot && slots.includes(cart.slot) ? cart.slot : null;

  const lines: ShoppingLine[] = useMemo(() => {
    if (planned) {
      const choiceFor = (d: string): VariantChoice => {
        try {
          return JSON.parse(localStorage.getItem(`ep-variants:${plan!.id}:${d}`) ?? "{}") as VariantChoice;
        } catch {
          return {};
        }
      };
      return aggregatePlan(plan, today, cart.days, mounted ? choiceFor : undefined, slot);
    }
    return habitsList(slot ? logs.filter((l) => l.meal_slot === slot) : logs, today).map((n) => {
      const food = { id: n.foodId, name: n.name, category: n.category, calories_per_100: 0, proteins_per_100: 0, carbs_per_100: 0, fats_per_100: 0 };
      return { foodId: n.foodId, food, grams: (n.totalGrams * cart.days) / 7, rayon: rayonOf(food), days: cart.days };
    });
  }, [plan, planned, logs, today, cart.days, slot, mounted]);

  const sections: [string, Row[]][] = useMemo(() => {
    const row = (l: ShoppingLine): Row => {
      const g = roundUpForShopping(l.grams);
      // En magasin, le riz s'achète cru : c'est ce poids qu'on lit d'abord.
      const raw = rawEquivalent(l.food, g)?.replace("≈ ", "");
      return { id: l.foodId, name: l.food.name, qty: raw ?? fmtGrams(g), hint: raw ? t("{q} cuit", { q: fmtGrams(g) }) : simpleEquivalent(l.food, g), mine: false };
    };
    const out: [string, Row[]][] = RAYONS.map((r) => [r as string, lines.filter((l) => l.rayon === r).map(row)] as [string, Row[]]).filter(([, list]) => list.length > 0);
    // Ce qu'on a ajouté soi-même ne dépend d'aucun repas.
    if (!slot && cart.extra.length) out.push(["Ajouté par toi", cart.extra.map((name) => ({ id: `mine:${name}`, name, qty: null, hint: null, mine: true }))]);
    return out;
  }, [lines, cart.extra, slot, t]);

  const rows = sections.flatMap(([, list]) => list);
  const checked = new Set(cart.checked);
  const left = rows.filter((r) => !checked.has(r.id)).length;

  const toggle = (id: string) => update({ checked: checked.has(id) ? cart.checked.filter((x) => x !== id) : [...cart.checked, id] });
  function add(name: string) {
    const clean = name.trim().slice(0, 60);
    setText("");
    if (!clean || cart.extra.some((x) => x.toLowerCase() === clean.toLowerCase())) return;
    update({ extra: [...cart.extra, clean], slot: null });
  }
  function removeMine(name: string) {
    const before = cart;
    update({ extra: cart.extra.filter((x) => x !== name), checked: cart.checked.filter((x) => x !== `mine:${name}`) });
    toast(t("{nom} supprimé", { nom: name }), { onAction: () => update(before) });
  }

  const line = (r: Row) => (r.qty ? `${r.name} : ${r.qty}${r.hint ? ` (${r.hint})` : ""}` : r.name);
  async function share() {
    // Ce qui est déjà dans le panier ne part pas dans le message.
    const todo = sections.map(([title, list]) => [title, list.filter((r) => !checked.has(r.id))] as const).filter(([, list]) => list.length > 0);
    const body = todo.map(([title, list]) => `${t(title)}\n${list.map((r) => `- ${line(r)}`).join("\n")}`).join("\n\n");
    try {
      if (typeof navigator.share === "function") return await navigator.share({ title: t("Ma liste de courses"), text: body });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(body);
      toast(t("Copié"));
    } catch {
      toast(t("Impossible de copier."), { error: true });
    }
  }

  const [hold, holdMenu] = useHoldMenu<Row>((r) => ({
    title: r.name,
    actions: [
      { label: checked.has(r.id) ? "Décocher" : "Je l'ai", icon: Check, run: () => toggle(r.id) },
      { label: "Copier", icon: Copy, run: () => void navigator.clipboard.writeText(line(r)).then(() => toast(t("Copié"))).catch(() => toast(t("Impossible de copier."), { error: true })) },
      r.mine && { label: "Supprimer", icon: Trash2, danger: true, run: () => removeMine(r.name) },
    ],
  }));

  return (
    <div className="ep-buy">
      <div className="ep-buy-top">
        <div className="ep-seg" role="group" aria-label={t("Courses pour")}>
          {PERIODS.map((d) => <button key={d} type="button" aria-pressed={cart.days === d} onClick={() => update({ days: d })}>{d === 1 ? t("Un jour") : t("{n} jours", { n: d })}</button>)}
        </div>
        {left > 0 && <button type="button" className="ep-round-btn" onClick={() => void share()} aria-label={t("Partager la liste")} title={t("Partager la liste")}><Share2 size={19} aria-hidden /></button>}
        {cart.checked.length > 0 && <button type="button" className="ep-round-btn" onClick={() => { const before = cart; update({ checked: [] }); toast(t("Tout est décoché"), { onAction: () => update(before) }); }} aria-label={t("Tout décocher")} title={t("Tout décocher")}><RotateCcw size={19} aria-hidden /></button>}
      </div>

      {slots.length > 1 && (
        <div className="ep-chips" role="group" aria-label={t("Repas")}>
          <button type="button" className="ep-chip" aria-pressed={!slot} onClick={() => update({ slot: null })}>{t("Tous les repas")}</button>
          {slots.map((s) => <button key={s} type="button" className="ep-chip" aria-pressed={slot === s} onClick={() => update({ slot: slot === s ? null : s })}>{t(slotLabel(s))}</button>)}
        </div>
      )}

      {sections.map(([title, list]) => (
        <section key={title}>
          <h2>{t(title)}</h2>
          <ul>
            {list.map((r) => (
              <li key={r.id}>
                <button type="button" aria-pressed={checked.has(r.id)} {...hold(r)} onClick={() => toggle(r.id)}>
                  <i>{checked.has(r.id) && <Check size={16} strokeWidth={3} aria-hidden />}</i>
                  <strong>{r.name}</strong>
                  {r.qty && <span>{r.qty}{r.hint && <small>{r.hint}</small>}</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {rows.length === 0 && (
        <div className="ep-empty">
          <Pic name="courses" size={110} />
          <strong>{t("Ta liste est vide")}</strong>
          <div className="ep-chips" data-wrap style={{ justifyContent: "center" }}>
            {FOOD_IDEAS.flatMap((g) => g.items.slice(0, 4)).map((x) => <button key={x} type="button" className="ep-chip" onClick={() => add(x)}>{t(x)}</button>)}
          </div>
        </div>
      )}

      <form className="ep-next" onSubmit={(e) => { e.preventDefault(); add(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} className="ep-input" placeholder={t("Ajouter un article")} aria-label={t("Ajouter un article")} enterKeyHint="done" maxLength={60} />
        <button type="submit" className="ep-round-btn" disabled={!text.trim()} aria-label={t("Ajouter")} title={t("Ajouter")}><Plus size={20} aria-hidden /></button>
      </form>
      {holdMenu}
    </div>
  );
}
