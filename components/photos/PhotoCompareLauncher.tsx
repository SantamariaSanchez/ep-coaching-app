"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Columns2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { type PhotoSet, daysBetween, durationLabel, formatSetDate } from "@/lib/photo-sets";
import type { ComparatorAudience } from "./PhotoComparator";

// Chargé seulement au premier tap : le comparateur (gestes, dessin,
// export canvas) ne pèse rien sur la page tant qu'on ne l'ouvre pas.
const PhotoComparator = dynamic(() => import("./PhotoComparator"), { ssr: false });

/** La première et la dernière photo côte à côte. On touche, le comparateur s'ouvre. */
export default function PhotoCompareLauncher({ sets, audience, subjectName, className, variant = "card", initialAfterId }: {
  sets: PhotoSet[];
  audience: ComparatorAudience;
  subjectName?: string | null;
  className?: string;
  /** "button" : un seul bouton (étape Photos du check-in guidé). */
  variant?: "card" | "button";
  initialAfterId?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (sets.length < 2) return null;
  const first = sets[0];
  const last = sets[sets.length - 1];
  const gap = daysBetween(first.date, last.date);

  return (
    <>
      {variant === "button" ? (
        <button type="button" onClick={() => setOpen(true)} className={`ep-btn-primary ${className ?? ""}`} style={{ width: "100%" }}><Columns2 size={18} aria-hidden /> {t("Comparer")}</button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={`ep-duo ${className ?? ""}`} aria-label={t("Comparer les photos")}>
          {[first, last].map((s) => (
            <span key={s.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.urls[0]} alt="" />
              <small>{formatSetDate(s.date)}</small>
            </span>
          ))}
          <b><Columns2 size={17} aria-hidden /> {gap > 0 ? t(durationLabel(gap)) : t("Comparer")}</b>
        </button>
      )}
      {open && <PhotoComparator sets={sets} audience={audience} subjectName={subjectName} initialAfterId={initialAfterId} onClose={() => setOpen(false)} />}
    </>
  );
}
