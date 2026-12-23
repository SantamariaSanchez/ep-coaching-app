"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";

// Bilan déjà fait à l'ouverture de la page : replié derrière « Modifier ».
// L'état est figé au chargement : un enregistrement en cours de saisie ne
// referme plus le formulaire (avant, le premier poids enregistré repliait
// tout le bilan comme s'il était terminé).
export default function BilanCollapse({ doneAtLoad, children }: { doneAtLoad: boolean; children: React.ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(!doneAtLoad);
  if (open) return <>{children}</>;
  return (
    <button type="button" onClick={() => setOpen(true)} className="ep-tile ep-tile-row" style={{ border: 0, cursor: "pointer" }}>
      <span className="ep-tile-icon" data-ok="true"><Check size={20} strokeWidth={3} aria-hidden /></span>
      <span className="ep-tile-text"><strong>{t("Bilan du jour rempli")}</strong></span>
      <span className="ep-pill-btn">{t("Modifier")}</span>
    </button>
  );
}
