"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import QuantityField from "@/components/nutrition/QuantityField";
import Sheet from "@/components/nutrition/Sheet";
import { foodPic } from "@/lib/pics";
import Pic from "@/components/ui/Pic";
import { equivalentGrams, normalize, searchFoods, similarFoods, type SearchContext } from "@/lib/nutrition-engine";
import { sayQuantity } from "@/lib/diet-day";
import type { Food } from "@/utils/nutrition";

// Modifier un aliment du jour : quantité, remplacement par un aliment
// similaire (quantité équivalente déjà calculée) ou suppression.
export default function ItemSheet({
  title,
  food,
  grams,
  planGrams,
  foods,
  ctx,
  allowSwap,
  busy,
  onSave,
  onRemove,
  onClose,
}: {
  title: string;
  food: Food;
  grams: number;
  planGrams?: number | null;
  foods: Food[];
  ctx: SearchContext;
  allowSwap: boolean;
  busy?: boolean;
  onSave: (next: { food: Food; grams: number }) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const [current, setCurrent] = useState<Food>(food);
  const [g, setG] = useState(grams);
  // Change quand on choisit un autre aliment : la quantité repart de la sienne.
  const [from, setFrom] = useState(grams);
  const [query, setQuery] = useState("");

  const boost = useMemo(() => new Set([...ctx.planIds, ...ctx.recentIds]), [ctx]);
  const similar = useMemo(() => (allowSwap ? similarFoods(food, grams, foods, 8, boost) : []), [allowSwap, food, grams, foods, boost]);
  const searched = useMemo(() => {
    if (!allowSwap || normalize(query).length < 2) return [];
    return searchFoods(foods, query, ctx, "tout", 12)
      .filter((f) => f.id !== food.id)
      .map((f) => ({ food: f, grams: equivalentGrams(food, grams, f) }));
  }, [allowSwap, query, foods, ctx, food, grams]);

  const changed = current.id !== food.id || g !== grams;

  function pick(f: Food, eq: number) {
    setCurrent(f);
    setG(eq);
    setFrom(eq);
  }

  const save = () => {
    if (!busy && changed && g > 0) onSave({ food: current, grams: Math.round(g * 10) / 10 });
  };
  const others = searched.length > 0 ? searched : similar;

  return (
    <Sheet
      title={current.name}
      subtitle={title}
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onRemove} disabled={busy} className="ep-btn-secondary">{t("Retirer")}</button>
          <button type="button" onClick={save} disabled={busy || !changed || g <= 0} className="ep-btn-primary flex-1">{t("Enregistrer")}</button>
        </div>
      }
    >
      <QuantityField
        key={current.id}
        food={current}
        grams={from}
        suggestions={[...(planGrams && current.id === food.id ? [planGrams] : []), from, 50, 100, 150, 200]}
        onGrams={setG}
        onEnter={save}
      />

      {allowSwap && (
        <section style={{ marginTop: 28 }}>
          <h3 className="ep-food-h">{t("Remplacer par")}</h3>
          <div className="ep-food-field" style={{ marginBottom: 8 }}>
            <Search size={18} className="shrink-0" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Chercher un autre aliment")} aria-label={t("Chercher un aliment de remplacement")} />
          </div>
          <ul className="ep-group">
            {current.id !== food.id && (
              <li>
                <button type="button" onClick={() => pick(food, grams)} className="ep-food-pick">
                  <Pic name={foodPic(food.name, food.category)} size={48} />
                  <span className="ep-group-text"><strong>{t("Revenir à")} {food.name}</strong><small>{sayQuantity(food, grams)}</small></span>
                </button>
              </li>
            )}
            {others.filter((s) => s.food.id !== current.id).map((s) => (
              <li key={s.food.id}>
                <button type="button" onClick={() => pick(s.food, s.grams)} className="ep-food-pick">
                  <Pic name={foodPic(s.food.name, s.food.category)} size={48} />
                  <span className="ep-group-text"><strong>{s.food.name}</strong><small>{sayQuantity(s.food, s.grams)}</small></span>
                </button>
              </li>
            ))}
          </ul>
          {others.length === 0 && <p className="ep-group-empty">{t("Aucun aliment proche trouvé, cherche-le au-dessus.")}</p>}
        </section>
      )}
    </Sheet>
  );
}
