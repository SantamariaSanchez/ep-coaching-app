"use client";

// Pastille « Autre jour » : le sélecteur natif s'ouvre au tap, et la page
// change dès qu'un jour est choisi (plus de champ brut + bouton « Ouvrir »).
export default function BilanOtherDay({ basePath, min, max, value }: { basePath: string; min: string; max: string; value: string }) {
  return (
    <label style={{ position: "relative", display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 4px", fontSize: 15, fontWeight: 500, color: "var(--ep-muted)", cursor: "pointer" }}>
      Autre jour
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
