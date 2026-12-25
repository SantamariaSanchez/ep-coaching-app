"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useMemo, useState } from "react";
import { MICRO_DAILY_REF } from "@/lib/micro-references";
import { getMicroDeficiencyOrder, topFoodsForMicro } from "@/utils/nutrition-utils";
import type { Food, FoodLogWithFood } from "@/utils/nutrition";

export default function MicroBarList({
  logs,
  foods,
}: {
  logs: Pick<FoodLogWithFood, "foods" | "quantity_g">[];
  // Catalogue complet — optionnel. Quand fourni, affiche pour chaque
  // carence notable (< 60%) une suggestion d'aliment réellement riche en
  // ce micronutriment (Axe FK, MASTERCLASS.md), plutôt que de seulement
  // constater le manque sans jamais dire quoi manger pour le combler.
  // Absent = comportement identique à avant, aucune régression sur les
  // appels qui ne le passent pas.
  foods?: Food[];
}) {
  const t = useT();
  const stats = useMemo(
    () => getMicroDeficiencyOrder(logs, MICRO_DAILY_REF),
    [logs]
  );

  // Aliments déjà présents dans ces logs — jamais resuggérés, l'idée est
  // d'ajouter de la variété, pas de répéter ce qui est déjà mangé.
  const excludeNames = useMemo(
    () => new Set(logs.map((l) => l.foods?.name).filter((n): n is string => !!n)),
    [logs]
  );

  const [all, setAll] = useState(false);
  if (stats.every((s) => s.consumed === 0)) return <p className="ep-group-empty">{t("Pas de vitamines connues pour ces aliments.")}</p>;
  const shown = all ? stats : stats.slice(0, 5);

  return (
    <div className="ep-micros">
      {shown.map((s) => {
        const suggestions = foods && s.pct < 60 ? topFoodsForMicro(s.key, foods, excludeNames) : [];
        return (
          <div key={s.key}>
            <span>{s.name}</span>
            <i><b style={{ width: `${Math.min(s.pct, 100)}%` }} /></i>
            <em title={`${s.consumed} ${s.unit} / ${s.target} ${s.unit}`}>{s.pct} %</em>
            {suggestions.length > 0 && <small>{suggestions.map((f) => f.name).join(", ")}</small>}
          </div>
        );
      })}
      {stats.length > 5 && <button type="button" onClick={() => setAll((v) => !v)}>{all ? t("Voir moins") : t("Tout voir")}</button>}
    </div>
  );
}
