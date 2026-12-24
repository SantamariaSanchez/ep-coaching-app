"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useEffect } from "react";

export default function SeasonModeToggle({
  currentMode,
  setSeasonMode,
}: {
  currentMode: "off_season" | "prep";
  setSeasonMode: (mode: "off_season" | "prep") => Promise<{ error?: string }>;
}) {
  const t = useT();
  const [mode, setMode] = useState(currentMode);
  const [saving, setSaving] = useState(false);

  // MASTERCLASS.md Axe E : sans ça, un changement fait ailleurs (coach,
  // autre onglet) restait invisible tant que le composant ne remontait pas.
  useEffect(() => {
    setMode(currentMode);
  }, [currentMode]);

  async function handleChange(next: "off_season" | "prep") {
    if (next === mode || saving) return;
    const previous = mode;
    setMode(next);
    setSaving(true);
    const result = await setSeasonMode(next);
    setSaving(false);
    // MASTERCLASS.md Axe B : sans ça, un échec serveur laissait le mauvais
    // mode affiché comme sélectionné jusqu'au prochain rechargement complet.
    if (result.error) setMode(previous);
  }

  return (
    <div className="flex gap-2 mb-4">
      {[
        { value: "off_season" as const, label: t("Off-season") },
        { value: "prep" as const, label: t("Prep") },
      ].map((opt) => (
        <button
          key={opt.value}
          onClick={() => handleChange(opt.value)}
          disabled={saving}
          className={`flex-1 py-2 text-xs font-semibold uppercase tracking-widest rounded-lg border transition-colors disabled:opacity-60 ${
            mode === opt.value
              ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
              : "border-(--ep-line)/25 text-(--ep-muted) hover:text-(--ep-ink)/70"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
