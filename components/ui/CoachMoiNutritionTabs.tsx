"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import ClientNutritionView from "@/components/ui/ClientNutritionView";
import CoachClientNutritionTabs from "@/components/ui/CoachClientNutritionTabs";
import type { ComponentProps } from "react";

type ClientViewProps = ComponentProps<typeof ClientNutritionView>;
type ManageProps = ComponentProps<typeof CoachClientNutritionTabs>;

export default function CoachMoiNutritionTabs({
  clientView,
  manageProps,
}: {
  clientView: ClientViewProps;
  manageProps: ManageProps;
}) {
  const t = useT();
  const [tab, setTab] = useState<"suivi" | "gerer">("suivi");

  const go = (next: "suivi" | "gerer") => {
    setTab(next);
    window.scrollTo({ top: 0 });
  };

  return (
    <div>
      {/*
        Retour direct 2026-09-11 ("ça reste coché seulement si je reste sur
        la page") : rendu conditionnel avant ce correctif — passer sur
        "Mes objectifs & plan" puis revenir sur "Suivi du jour" DÉMONTAIT
        entièrement ClientNutritionView, puis le REMONTAIT en réinitialisant
        tout son état local (todayLogs, variantChoice...) depuis les props
        initiales figées au dernier vrai chargement de page — perdant ainsi
        toute coche faite entre-temps, même déjà sauvegardée en base.
        Aucun lien avec les correctifs précédents (cache/refresh) : un pur
        bug de démontage React, indépendant. Les deux onglets restent
        maintenant montés en permanence, seule la visibilité change — l'état
        de ClientNutritionView survit désormais à un aller-retour entre les
        deux onglets.
      */}
      <div hidden={tab !== "suivi"}>
        <ClientNutritionView {...clientView} />
        <div className="px-4 ep-page-medium">
          <div className="ep-group">
            <button type="button" onClick={() => go("gerer")} className="ep-group-row" style={{ width: "100%", textAlign: "left" }}>
              <SlidersHorizontal size={20} strokeWidth={1.9} className="ep-group-icon" aria-hidden />
              <span className="ep-group-text"><strong>{t("Régler mes objectifs et mon plan")}</strong></span>
              <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
            </button>
          </div>
        </div>
      </div>
      <div hidden={tab !== "gerer"} className="px-4 pt-5 ep-page-medium">
        <button type="button" onClick={() => go("suivi")} className="ep-chip" style={{ marginBottom: 20 }}>
          <ChevronLeft size={16} aria-hidden /> {t("Mes repas du jour")}
        </button>
        <CoachClientNutritionTabs {...manageProps} />
      </div>
    </div>
  );
}
