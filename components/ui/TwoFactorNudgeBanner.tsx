"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useSyncExternalStore, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Pic from "@/components/ui/Pic";
import { X } from "lucide-react";

// Item 47 (chantier 50 idées) : le blocage dur d'enrôlement obligatoire
// pour le fondateur reste désactivé (voir app/dashboard/layout.tsx, incident
// du 2026-08-05). Cette ligne pousse sans forcer : sur l'accueil seulement,
// et fermée, elle revient au bout de trente jours.
const KEY = "ep-2fa-nudge-closed-at";
const REST_MS = 30 * 24 * 3600 * 1000;

function resting(): boolean {
  try {
    return Date.now() - Number(window.localStorage.getItem(KEY) ?? 0) < REST_MS;
  } catch {
    return false;
  }
}

export default function TwoFactorNudgeBanner() {
  const t = useT();
  const pathname = usePathname();
  const [closed, setClosed] = useState(false);
  // Côté serveur : cachée, pour ne jamais apparaître puis disparaître.
  const asleep = useSyncExternalStore(() => () => {}, resting, () => true);
  if (closed || asleep || pathname !== "/dashboard/coach") return null;

  function close() {
    setClosed(true);
    try { window.localStorage.setItem(KEY, String(Date.now())); } catch { /* stockage bloqué : fermée pour cette visite */ }
  }

  return (
    <div className="ep-page-wide" style={{ padding: "12px 16px 0" }}>
      <div className="ep-group" style={{ display: "flex", alignItems: "center" }}>
        <Link href="/dashboard/coach/parametres" className="ep-group-row" style={{ flex: 1, minWidth: 0, paddingRight: 4 }}>
          <Pic name="securite" size={44} />
          <span className="ep-group-text">
            <strong>{t("Protège ton compte")}</strong>
            <small>{t("Un code en plus du mot de passe")}</small>
          </span>
        </Link>
        <button type="button" onClick={close} aria-label={t("Masquer")} className="ep-round-btn" style={{ background: "none", marginRight: 6 }}><X size={18} /></button>
      </div>
    </div>
  );
}
