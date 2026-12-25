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
  optional,
  wide,
}: {
  value: string;
  onChange: (iso: string) => void;
  /** Lu par les lecteurs d'écran. */
  label: string;
  min?: string;
  max?: string;
  placeholder?: string;
  /** La date peut être effacée. */
  optional?: boolean;
  /** Toute la largeur, comme un champ de texte. */
  wide?: boolean;
}) {
  return (
    <span className="ep-date" data-wide={wide || undefined} data-empty={!value || undefined}>
      {value ? formatIsoFr(value, { day: "numeric", month: "long", year: "numeric" }) : placeholder}
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        aria-label={label}
        onChange={(e) => (e.target.value || optional) && onChange(e.target.value)}
        onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* le navigateur ouvre le calendrier lui-même */ } }}
      />
    </span>
  );
}
