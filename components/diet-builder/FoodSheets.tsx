"use client";

// Choisir un aliment, régler un aliment : les 2 mêmes fiches dans la diète et
// quand on compose un repas.

import { ANY_MEAL } from "@/lib/common-foods";
import { useMemo, useState } from "react";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import { Check, Minus, Plus, Repeat2, Search, Shuffle, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import NewFoodSheet, { FAMILIES, type NewFood } from "@/components/diet-builder/NewFoodSheet";
import { simpleEquivalent } from "@/lib/diet-day";
import type { NeedKey } from "@/lib/diet-needs";
import { macrosFor, searchFoods, similarFoods } from "@/lib/nutrition-engine";
import { foodPic } from "@/lib/pics";
import type { Food } from "@/utils/nutrition";

export function RowSheet({ row, food, foods, allowed, onGrams, onNotes, onSwap, onVariant, onRemove, onClose }: {
  row: { grams: number; notes?: string; variant?: number }; food: Food; foods: Food[]; allowed: (f: Food) => boolean;
  onGrams: (g: number) => void; onSwap: (f: Food) => void; onRemove: () => void; onClose: () => void;
  /** Dans une diète seulement : une note et un autre choix au même repas. */
  onNotes?: (v: string) => void; onVariant?: () => void;
}) {
  const t = useT();
  const quiet = useQuietFood();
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
        <p className="ep-diet-facts">{[simpleEquivalent(food, row.grams), !quiet && `${Math.round(m.calories)} kcal`, !quiet && `${Math.round(m.proteins)} g ${t("de protéines")}`].filter(Boolean).join(" · ")}</p>
        {swapping && (
          <ul className="ep-lines" data-pick style={{ margin: 0 }}>
            {others.map(({ food: f, grams }) => <li key={f.id} className="ep-line"><button type="button" onClick={() => { onSwap(f); setSwapping(false); }} style={{ paddingLeft: 0 }}><Pic name={foodPic(f.name, f.category)} size={44} /><span><strong>{f.name}</strong><small>{Math.round(grams)} g</small></span></button></li>)}
          </ul>
        )}
        {!swapping && onNotes && <input value={row.notes ?? ""} onChange={(e) => onNotes(e.target.value)} placeholder={t("Cuisson, marque…")} aria-label={t("Note")} className="ep-build-input" />}
        <div className="ep-edit-acts">
          <button type="button" aria-pressed={swapping} onClick={() => setSwapping(!swapping)}><Repeat2 size={20} aria-hidden />{t("Changer")}</button>
          {onVariant && <button type="button" aria-pressed={(row.variant ?? 1) > 1} onClick={onVariant}><Shuffle size={20} aria-hidden />{t("Autre choix")}</button>}
          <button type="button" data-bad onClick={onRemove}><Trash2 size={20} aria-hidden />{t("Retirer")}</button>
        </div>
      </div>
    </Sheet>
  );
}

export function FoodPicker({ foods, chosen, start, create, warn, onPick, onUnpick, onClose }: { foods: Food[]; chosen: { id: string; foodId: string }[]; start: NeedKey | null; create?: (f: NewFood) => Promise<{ food?: Food; error?: string }>; warn: (f: Food) => string[]; onPick: (f: Food) => void; onUnpick: (rowId: string) => void; onClose: () => void }) {
  const t = useT();
  const quiet = useQuietFood();
  const [q, setQ] = useState("");
  const [family, setFamily] = useState<(typeof FAMILIES)[number][0] | null>(start);
  const [drafting, setDrafting] = useState(false);
  const [brands, setBrands] = useState<{ q: string; foods: NewFood[]; state: "loading" | "ok" | "error" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useMemo(() => searchFoods(foods, q, { planIds: new Set(), recentIds: [], counts: new Map(), slot: ANY_MEAL }, family ?? "tout", 50), [foods, q, family]);
  const have = new Map(chosen.map((c) => [c.foodId, c.id]));
  const text = q.trim();

  async function keep(f: NewFood) {
    if (!create || busy) return;
    setBusy(true);
    setError(null);
    const res = await create(f).catch(() => ({ error: "Connexion perdue, réessaie." as string, food: undefined }));
    setBusy(false);
    if (!res.food) { setError(res.error ?? "Erreur."); return; }
    setDrafting(false);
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

  if (drafting) return <NewFoodSheet name={text} family={family} busy={busy} error={error} onCreate={keep} onClose={() => setDrafting(false)} />;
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
                <span><strong>{f.name}</strong><small data-warn={bad.length > 0 || undefined}>{bad.length ? bad.join(", ") : quiet ? "" : `${Math.round(f.calories_per_100)} kcal · ${Math.round(f.proteins_per_100)} g ${t("de protéines")}`}</small></span>
                <i data-on={!!on || undefined}>{on ? <Check size={17} strokeWidth={3} aria-hidden /> : <Plus size={18} aria-hidden />}</i>
              </button>
            </li>
          );
        })}
        {brands?.foods.map((f) => (
          <li key={f.name} className="ep-line">
            <button type="button" disabled={busy} onClick={() => keep(f)}>
              <Pic name={foodPic(f.name, f.category)} size={48} />
              <span><strong>{f.name}</strong>{!quiet && <small>{Math.round(f.calories_per_100)} kcal · {Math.round(f.proteins_per_100)} g {t("de protéines")}</small>}</span>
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
          <button type="button" className="ep-group-row" onClick={() => { setError(null); setDrafting(true); }}><Plus size={21} aria-hidden /><span className="ep-group-text"><strong>{text ? t("Créer « {name} »", { name: text }) : t("Créer un aliment")}</strong></span></button>
        </div>
      )}
    </Sheet>
  );
}
