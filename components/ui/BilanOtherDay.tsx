"use client";

import { CalendarDays } from "lucide-react";

// Pastille « Autre jour » : le sélecteur natif s'ouvre au tap, et la page
// change dès qu'un jour est choisi (plus de champ brut + bouton « Ouvrir »).
export default function BilanOtherDay({ basePath, min, max, value }: { basePath: string; min: string; max: string; value: string }) {
  return (
    <label style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 6, minHeight: 36, padding: "0 12px", borderRadius: 99, background: "rgba(var(--ep-ink-rgb),0.06)", border: "1px solid rgba(var(--ep-line-rgb),0.3)", fontSize: 12, fontWeight: 800, color: "var(--ep-strong)", cursor: "pointer" }}>
      <CalendarDays size={14} color="var(--ep-accent)" /> Autre jour
      <input
        type="date"
        min={min}
        max={max}
        defaultValue={value}
        aria-label="Choisir un autre jour"
        onChange={(e) => { if (e.target.value) window.location.href = `${basePath}?jour=${e.target.value}`; }}
        style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%", cursor: "pointer", colorScheme: "dark" }}
      />
    </label>
  );
}
