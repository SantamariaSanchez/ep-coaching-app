"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useTransition } from "react";
import { setCoachPlatformStatus } from "@/app/dashboard/coach/admin/actions";
import { safeAction } from "@/lib/safe-action";

export default function CoachStatusToggle({
  coachId,
  status,
}: {
  coachId: string;
  status: "inactive" | "active" | "canceled";
}) {
  const t = useT();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState(status);
  const [confirming, setConfirming] = useState(false);

  // MASTERCLASS.md Axe E : rendu dans une liste de coachs — sans ça, une
  // ligne resterait affichée au statut périmé si la liste se rafraîchit
  // pour une autre raison (un autre coach modifié, etc.).
  const [synced, setSynced] = useState(status);
  if (synced !== status) { setSynced(status); setCurrent(status); }

  function apply(next: "inactive" | "active" | "canceled") {
    startTransition(async () => {
      const result = await safeAction(() => setCoachPlatformStatus(coachId, next));
      if (result.success) setCurrent(next);
      setConfirming(false);
    });
  }

  function handleClick() {
    if (current === "active") {
      // Désactive l'accès d'un coach potentiellement payant : jamais en un
      // seul clic, un mis-clic ne doit pas couper son accès sans confirmation.
      setConfirming(true);
    } else {
      apply("active");
    }
  }

  if (confirming) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 11, color: "rgba(var(--ep-ink-rgb),0.6)" }}>{t("Désactiver ce coach ?")}</span>
        <button
          type="button"
          onClick={() => apply("canceled")}
          disabled={pending}
          style={{ fontSize: 11, fontWeight: 600, color: "var(--ep-accent-hi2)", background: "none", border: "none", cursor: "pointer" }}
        >
          {pending ? "…" : t("Confirmer")}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={pending}
          style={{ fontSize: 11, fontWeight: 600, color: "var(--ep-muted)", background: "none", border: "none", cursor: "pointer" }}
        >
          {t("Annuler")}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      style={{
        height: 32, padding: "0 14px", borderRadius: 8, border: "none",
        background: current === "active" ? "rgba(var(--ep-ok-rgb),0.15)" : "var(--ep-accent)",
        color: current === "active" ? "var(--ep-ok)" : "var(--ep-strong)",
        fontWeight: 600, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.04em",
        cursor: "pointer", whiteSpace: "nowrap",
      }}
    >
      {pending ? "…" : current === "active" ? t("Actif · désactiver") : t("Activer")}
    </button>
  );
}
