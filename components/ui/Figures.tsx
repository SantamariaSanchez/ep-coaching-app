/** Quelques chiffres sur une ligne : le nombre, un mot dessous. Rien d'autre. */
export default function Figures({ items }: { items: { value: string; label: string; tone?: "good" | "bad" }[] }) {
  return (
    <dl className="ep-figures">
      {items.map((f) => (
        <div key={f.label}><dd data-tone={f.tone}>{f.value}</dd><dt>{f.label}</dt></div>
      ))}
    </dl>
  );
}
