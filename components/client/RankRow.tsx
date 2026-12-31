"use client";

import { useState } from "react";
import { Check, Lock } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { RANKS, getRankForPoints } from "@/lib/gamification-types";
import { frNumber } from "@/lib/fr-number";

/** Le rang en une ligne. Ce que chaque rang ouvre se lit dans la fiche. */
export default function RankRow({ points }: { points: number }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { rank, next, progressPct } = getRankForPoints(points);
  return (
    <>
      <button type="button" className="ep-group-row" onClick={() => setOpen(true)}>
        <Pic name="trophee" size={44} />
        <span className="ep-group-text">
          <strong>{t(rank.label)}</strong>
          <span className="ep-rank-bar" aria-hidden><i style={{ width: `${Math.max(4, progressPct)}%` }} /></span>
        </span>
        <span className="ep-group-side">{points} {t(points > 1 ? "points" : "point")}</span>
      </button>
      {open && (
        <Sheet label={t("Les rangs")} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t(rank.label)}</h2>
          <p className="ep-sheet-sub">{next ? `${t("Encore")} ${next.minPoints - points} ${t("points avant")} ${t(next.label)}` : t("Tu es tout en haut.")}</p>
          <ul className="ep-group" data-inset style={{ marginTop: 14 }}>
            {RANKS.filter((r) => r.minPoints > 0).map((r) => {
              const what = [...(r.unlocks ?? []), ...(r.reward ? [r.reward] : [])].map((x) => t(x)).join(", ");
              const done = points >= r.minPoints;
              return (
                <li key={r.key} className="ep-group-row">
                  {done ? <Check size={20} className="ep-group-icon" style={{ color: "var(--ep-accent)" }} aria-label={t("Atteint")} /> : <Lock size={18} className="ep-group-icon" aria-hidden />}
                  <span className="ep-group-text"><strong>{t(r.label)}</strong>{what && <small>{what}</small>}</span>
                  <span className="ep-group-side">{frNumber(r.minPoints)}</span>
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
    </>
  );
}
