interface EPLogoProps {
  size?: "sm" | "md" | "lg";
  showCoaching?: boolean;
}

// Le fichier d'Emmanuel du 24/12/2026, détouré (scripts/build-logo.py).
const SIZES = {
  sm: { w: 52, coaching: "0.42rem" },
  md: { w: 92, coaching: "0.58rem" },
  lg: { w: 156, coaching: "0.82rem" },
} as const;

export function EPLogo({ size = "md", showCoaching = true }: EPLogoProps) {
  const s = SIZES[size];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: s.w * 0.1 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- déjà à la bonne taille, 31 Ko, en cache */}
      <img src="/brand/ep-logo.webp" alt="EP Coaching" width={s.w} height={Math.round(s.w * 0.55)} className="ep-logo" style={{ width: s.w, height: "auto" }} />
      {showCoaching && (
        <span
          aria-hidden
          className="ep-keep-caps"
          style={{
            fontFamily: "var(--font-montserrat, 'Montserrat'), sans-serif",
            fontWeight: 700,
            fontSize: s.coaching,
            letterSpacing: "0.36em",
            marginRight: "-0.36em",
            color: "rgba(var(--ep-ink-rgb),0.60)",
            textTransform: "uppercase",
          }}
        >
          COACHING
        </span>
      )}
    </div>
  );
}
