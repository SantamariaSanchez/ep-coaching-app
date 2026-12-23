"use client";

import Link from "next/link";
import { ChevronRight, Check } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import QuickBilan, { type QuickBilanProps } from "@/components/tracking/QuickBilan";

// Le bilan sur l'accueil : une ligne, qui s'ouvre sur les 3 infos utiles
// aujourd'hui (moteur de tracking). Déjà fait : une ligne de confirmation.

export default function HomeQuickBilan({
  doneAtLoad, summary, bilanHref = "/dashboard/client/bilan", ...props
}: QuickBilanProps & { doneAtLoad: boolean; summary: string; bilanHref?: string }) {
  const t = useT();
  if (doneAtLoad) {
    return (
      <Link href={bilanHref} className="ep-tile ep-tile-row animate-fade-up stagger-2">
        <span className="ep-tile-icon" data-ok="true"><Check size={20} strokeWidth={3} aria-hidden /></span>
        <span className="ep-tile-text">
          <strong>{t("Bilan du jour fait")}</strong>
          <small>{summary}</small>
        </span>
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </Link>
    );
  }
  return (
    <QuickBilan {...props} collapsible footer={<Link href={bilanHref} className="ep-tile-link">{t("Voir le bilan complet")}</Link>} />
  );
}
