"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import { TRACKING_LEVELS, TRACKING_LEVEL_HINT, TRACKING_LEVEL_LABEL, type TrackingLevel } from "@/lib/tracking-profile";

// Niveau de suivi en 1 tap (Simple / Standard / Avancé). Déduit
// automatiquement du profil, modifiable ici par la personne ; retoucher le
// niveau choisi rend la main au moteur. Le même sélecteur sert au coach sur la fiche client
// (`onPick` fourni) : il fixe alors ce qui est demandé au client, rien d'autre.

export default function TrackingLevelPicker({
  level, source, onPick, suggestion,
}: {
  level: TrackingLevel;
  source: "auto" | "client" | "coach";
  onPick: (level: TrackingLevel | "auto") => Promise<{ error?: string }>;
  suggestion?: { level: TrackingLevel; reason: string } | null;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function pick(v: TrackingLevel | "auto") {
    setError(null);
    start(async () => {
      const res = await onPick(v);
      if (res.error) setError(res.error);
      else router.refresh();
    });
  }

  return (
    <div style={{ opacity: pending ? 0.7 : 1 }}>
      <div role="radiogroup" aria-label={t("Niveau de suivi")} className="ep-seg">
        {TRACKING_LEVELS.map((l) => (
          <button key={l} type="button" role="radio" aria-checked={level === l} title={t(TRACKING_LEVEL_HINT[l])} disabled={pending} onClick={() => pick(l === level && source !== "auto" ? "auto" : l)}>
            {t(TRACKING_LEVEL_LABEL[l])}
          </button>
        ))}
      </div>
      {suggestion && suggestion.level !== level && (
        <button type="button" disabled={pending} onClick={() => pick(suggestion.level)} title={t(suggestion.reason)} className="ep-chip" style={{ marginTop: 10 }}>
          {t("Passer en")} {t(TRACKING_LEVEL_LABEL[suggestion.level])}
        </button>
      )}
      {error && <p role="alert" style={{ margin: "8px 0 0", fontSize: 14, color: "var(--ep-bad)" }}>{t(error)}</p>}
    </div>
  );
}
