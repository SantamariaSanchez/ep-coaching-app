"use client";

import { useState } from "react";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import { Minus, Plus } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { countOf, countUnit, fmtGrams, simpleEquivalent } from "@/lib/diet-day";
import { macrosFor, roundGrams } from "@/lib/nutrition-engine";
import type { Food } from "@/utils/nutrition";

const toNum = (v: string) => Math.max(0, Number(v.replace(",", ".")) || 0);
const show = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

/**
 * Combien (25/12/2026) : on compte comme on mange, en œufs, en tranches, en pots
 * ou en cuillères, et en grammes si on pèse. L'aliment change : passer une
 * nouvelle `key`, l'unité repart de la bonne.
 */
export default function QuantityField({ food, grams, suggestions, autoFocus, onGrams, onEnter }: {
  food: Food;
  grams: number;
  /** Quantités proposées en grammes, la plus probable d'abord. */
  suggestions: number[];
  autoFocus?: boolean;
  onGrams: (grams: number) => void;
  onEnter: () => void;
}) {
  const t = useT();
  const quiet = useQuietFood();
  const unit = countUnit(food);
  const [counted, setCounted] = useState(() => !!unit && countOf(unit, grams) != null);
  const per = counted && unit ? unit.grams : 1;
  const [text, setText] = useState(() => show(counted && unit ? countOf(unit, grams)! : grams));
  const value = toNum(text);

  function set(next: number) {
    setText(show(next));
    onGrams(next * per);
  }
  function type(next: string) {
    setText(next);
    onGrams(toNum(next) * per);
  }
  function choose(next: boolean) {
    if (!unit || next === counted) return;
    const g = value * per;
    const n = next ? Math.max(0.5, Math.round((g / unit.grams) * 2) / 2) : Math.round(g);
    setCounted(next);
    setText(show(n));
    onGrams(next ? n * unit.grams : n);
  }

  const step = counted ? (per >= 100 ? 0.5 : 1) : value < 20 ? 1 : 5;
  const move = (sign: 1 | -1) => {
    const next = value + sign * step;
    set(counted ? Math.max(step, next) : Math.max(1, roundGrams(next)));
  };
  const chips = counted
    ? per >= 100 ? [0.5, 1, 1.5, 2, 3] : [1, 2, 3, 4, 5]
    : [...new Set(suggestions.map((v) => Math.round(v)).filter((v) => v > 0))].slice(0, 6);

  const g = value * per;
  const m = macrosFor(food, g);
  const many = value >= 2;

  return (
    <div className="ep-qty">
      <div className="ep-qty-row">
        <button type="button" className="ep-round-btn" aria-label={t("Moins")} onClick={() => move(-1)}><Minus size={18} /></button>
        <input
          data-big
          value={text}
          onChange={(e) => type(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => {
            if (e.key === "Enter" && g > 0) onEnter();
          }}
          enterKeyHint="done"
          inputMode="decimal"
          autoFocus={autoFocus}
          aria-label={counted && unit ? `${t("Combien")}, ${unit.many}` : t("Quantité en grammes")}
        />
        <button type="button" className="ep-round-btn" aria-label={t("Plus")} onClick={() => move(1)}><Plus size={18} /></button>
      </div>
      {unit ? (
        <div className="ep-seg" role="group" aria-label={t("Unité")}>
          <button type="button" aria-pressed={counted} onClick={() => choose(true)}><span className="first-letter:uppercase">{counted && !many ? unit.one : unit.many}</span></button>
          <button type="button" aria-pressed={!counted} onClick={() => choose(false)}>{t("Grammes")}</button>
        </div>
      ) : (
        <p className="ep-qty-unit">{t("grammes")}</p>
      )}
      <p className="ep-qty-info">
        {[counted ? fmtGrams(g) : unit ? null : simpleEquivalent(food, g), !quiet && `${Math.round(m.calories)} ${t("kcal")}`, !quiet && `${Math.round(m.proteins)} g ${t("de protéines")}`].filter(Boolean).join(", ")}
      </p>
      <div className="ep-chips">
        {chips.map((v) => (
          <button key={v} type="button" onClick={() => set(v)} aria-pressed={value === v} className="ep-chip">{counted ? (v === 0.5 ? "½" : v === 1.5 ? "1 ½" : v) : `${v} g`}</button>
        ))}
      </div>
    </div>
  );
}
