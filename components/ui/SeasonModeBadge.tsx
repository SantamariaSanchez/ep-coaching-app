export default function SeasonModeBadge({ mode }: { mode: "off_season" | "prep" | null }) {
  const isPrep = mode === "prep";
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full border ${
        isPrep
          ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)"
          : "bg-(--ep-ink)/5 border-(--ep-ink)/15 text-(--ep-muted)"
      }`}
    >
      {isPrep ? "Prep" : "Off-season"}
    </span>
  );
}
