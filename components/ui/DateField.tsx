"use client";

import { formatIsoFr } from "@/lib/roadmap-weeks";

// Une date écrite en français, avec le calendrier du téléphone qui s'ouvre au
// tap. Le champ brut du navigateur affichait « 12/24/2026 » et une icône grise.
export default function DateField({
  value,
  onChange,
  label,
  min,
  max,
  placeholder = "Choisir",
}: {
  value: string;
  onChange: (iso: string) => void;
  /** Lu par les lecteurs d'écran. */
  label: string;
  min?: string;
  max?: string;
  placeholder?: string;
}) {
  return (
    <span className="ep-date">
      {value ? formatIsoFr(value, { day: "numeric", month: "long", year: "numeric" }) : placeholder}
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        aria-label={label}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* le navigateur ouvre le calendrier lui-même */ } }}
      />
    </span>
  );
}
