"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Pic from "@/components/ui/Pic";
import { X } from "lucide-react";

// Item 47 (chantier 50 idées) : le blocage dur d'enrôlement obligatoire
// pour le fondateur reste désactivé (voir app/dashboard/layout.tsx, incident
// du 2026-08-05). Cette ligne pousse sans forcer : sur l'accueil seulement,
// et fermée, elle revient au bout de trente jours.
const KEY = "ep-2fa-nudge-closed-at";
const REST_S = 30 * 24 * 3600;

const rest = () => { document.cookie = `ep-2fa-rest=1; path=/; max-age=${REST_S}; samesite=lax`; };

/** `asleep` vient du serveur (cookie) : la ligne est là dès le premier affichage, elle ne pousse plus la page. */
export default function TwoFactorNudgeBanner({ asleep }: { asleep: boolean }) {
  const t = useT();
  const pathname = usePathname();
  const [closed, setClosed] = useState(asleep);
  // Fermée avant le cookie (localStorage) : elle reste fermée.
  useEffect(() => {
    try {
      if (Date.now() - Number(localStorage.getItem(KEY) ?? 0) > REST_S * 1000) return;
      localStorage.removeItem(KEY);
      rest();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setClosed(true);
    } catch { /* stockage bloqué */ }
  }, []);
  if (closed || pathname !== "/dashboard/coach") return null;

  function close() {
    setClosed(true);
    rest();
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
