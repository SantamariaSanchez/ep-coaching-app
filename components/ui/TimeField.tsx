"use client";

// Une heure écrite « 17:30 », avec l'horloge du téléphone qui s'ouvre au tap.
// Le champ brut du navigateur affichait « 05:30 PM » et une icône grise.
export default function TimeField({ value, onChange, label, placeholder = "Heure", name, optional, wide }: {
  /** « HH:MM » */
  value: string;
  onChange: (hhmm: string) => void;
  /** Lu par les lecteurs d'écran. */
  label: string;
  placeholder?: string;
  /** Pour un formulaire envoyé tel quel. */
  name?: string;
  /** L'heure peut être effacée. */
  optional?: boolean;
  /** Toute la largeur, comme un champ de texte. */
  wide?: boolean;
}) {
  return (
    <span className="ep-date" data-wide={wide || undefined} data-empty={!value || undefined}>
      {value ? value.slice(0, 5) : placeholder}
      <input
        type="time"
        name={name}
        value={value.slice(0, 5)}
        aria-label={label}
        onChange={(e) => (e.target.value || optional) && onChange(e.target.value)}
        onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* le navigateur l'ouvre lui-même */ } }}
      />
    </span>
  );
}
