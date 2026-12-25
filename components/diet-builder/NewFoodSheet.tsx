"use client";

// Créer un aliment, « comme sur l'étiquette » : la même fiche dans la création
// de diète et dans le suivi du jour.

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { foodPic } from "@/lib/pics";

export type NewFood = { name: string; category: string; calories_per_100: number; proteins_per_100: number; carbs_per_100: number; fats_per_100: number; fibers_per_100: number };

export const FAMILIES = [["proteine", "Protéines"], ["feculent", "Glucides"], ["legume", "Légumes"], ["fruit", "Fruits"], ["laitier", "Laitages"], ["gras", "Gras"]] as const;
export type Family = (typeof FAMILIES)[number][0];

const CATEGORY: Record<string, string> = { proteine: "Viandes", feculent: "Feculents", legume: "Legumes", fruit: "Fruits", laitier: "Laitiers", gras: "Matieres grasses" };
const amount = (v: string) => Math.max(0, Number(v.replace(",", ".")) || 0);

export default function NewFoodSheet({ name = "", family: start = null, busy = false, error, onCreate, onClose }: {
  name?: string;
  family?: Family | null;
  busy?: boolean;
  error?: string | null;
  onCreate: (food: NewFood) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [family, setFamily] = useState<Family | null>(start);
  const [draft, setDraft] = useState({ name, kcal: "", p: "", c: "", f: "" });
  const p = amount(draft.p), c = amount(draft.c), f = amount(draft.f);
  // Calories pas remplies : elles se calculent avec les 3 autres.
  const kcal = draft.kcal ? amount(draft.kcal) : Math.round(p * 4 + c * 4 + f * 9);
  const category = family ? CATEGORY[family] : "";
  const field = (k: "kcal" | "p" | "c" | "f", title: string, hue: string) => (
    <label data-hue={hue}><span>{t(title)}</span><input data-big inputMode="decimal" value={draft[k]} placeholder={k === "kcal" && kcal ? String(kcal) : "0"} onChange={(e) => setDraft({ ...draft, [k]: e.target.value.replace(/[^\d.,]/g, "").slice(0, 6) })} aria-label={t(title)} /></label>
  );
  return (
    <Sheet label={t("Créer un aliment")} onClose={onClose} footer={<button type="button" className="ep-btn-primary w-full" disabled={!draft.name.trim() || !kcal || busy} onClick={() => onCreate({ name: draft.name.trim(), category: category || "Divers", calories_per_100: kcal, proteins_per_100: p, carbs_per_100: c, fats_per_100: f, fibers_per_100: 0 })}>{busy ? t("Un instant…") : t("Ajouter")}</button>}>
      <div className="ep-form">
        <div className="ep-edit-head"><Pic name={foodPic(draft.name, category)} size={52} /><input data-big value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder={t("Nom de l'aliment")} aria-label={t("Nom de l'aliment")} maxLength={200} /></div>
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
