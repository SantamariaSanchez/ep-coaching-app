"use client";

import { CalendarDays } from "lucide-react";

// Icône calendrier au bout de la semaine : le sélecteur natif s'ouvre au tap, et la page
// change dès qu'un jour est choisi (plus de champ brut + bouton « Ouvrir »).
export default function BilanOtherDay({ basePath, min, max, value, label }: { basePath: string; min: string; max: string; value: string; label: string }) {
  return (
    <label className="ep-day-other">
      <CalendarDays size={21} strokeWidth={1.8} aria-hidden />
      <input
        type="date"
        min={min}
        max={max}
        defaultValue={value}
        aria-label={label}
        onChange={(e) => { if (e.target.value) window.location.href = `${basePath}?jour=${e.target.value}`; }}
        style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%", cursor: "pointer", colorScheme: "dark" }}
      />
    </label>
  );
}
