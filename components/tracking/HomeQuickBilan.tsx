"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import QuickBilan, { type QuickBilanProps } from "@/components/tracking/QuickBilan";

// Le bilan sur l'accueil : une ligne, qui s'ouvre sur les 3 infos utiles
// aujourd'hui (moteur de tracking). Déjà fait : une ligne de confirmation.

export default function HomeQuickBilan({
  doneAtLoad, summary, bilanHref = "/dashboard/client/bilan", ...props
}: QuickBilanProps & { doneAtLoad: boolean; summary: string; bilanHref?: string }) {
  const t = useT();
  // Figé à l'ouverture (24/12) : l'enregistrement automatique relit la page, et
  // le bilan se refermait dès les infos essentielles, en pleine saisie.
  const [opened, setOpened] = useState({ day: props.today, done: doneAtLoad });
  if (opened.day !== props.today) setOpened({ day: props.today, done: doneAtLoad });
  if (opened.done) {
    return (
      <Link href={bilanHref} className="ep-tile ep-tile-row animate-fade-up stagger-2">
        <Pic name="bilan" size={56} />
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
