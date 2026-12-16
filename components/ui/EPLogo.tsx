interface EPLogoProps {
  size?: "sm" | "md" | "lg";
  showCoaching?: boolean;
}

// Couleurs du relief, relevées sur le fichier du logo (public/LOGO EP.jpg).
export const LOGO_PINK = "#E58F97";
export const LOGO_PINK_DEEP = "#D88A8E";

const SIZES = {
  sm: { ep: "1.8rem",  dot: 6,  coaching: "0.42rem" },
  md: { ep: "2.8rem",  dot: 9,  coaching: "0.58rem" },
  lg: { ep: "4.4rem",  dot: 13, coaching: "0.82rem" },
} as const;

export function EPLogo({ size = "md", showCoaching = true }: EPLogoProps) {
  const s = SIZES[size];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <span
        style={{
          fontFamily: "var(--font-playfair, 'Playfair Display'), serif",
          fontStyle: "italic",
          fontWeight: 800,
          fontSize: s.ep,
          color: "var(--ep-ink)",
          lineHeight: 1,
          letterSpacing: "-0.02em",
          textShadow: [
            // Extrusion 3D du logo (logo du 16/12 : EP blanc, relief rose).
            `1px 1px 0 ${LOGO_PINK}`,
            `2px 2px 0 ${LOGO_PINK}`,
            `3px 3px 0 ${LOGO_PINK_DEEP}`,
            `4px 4px 0 rgba(216,138,142,0.55)`,
            `5px 5px 0 rgba(216,138,142,0.3)`,
          ].join(", "),
        }}
      >
        EP
      </span>
      {showCoaching && (
        <>
          <span aria-hidden className="ep-diamond" style={{ width: s.dot * 0.7, height: s.dot * 0.7, margin: `${s.dot * 0.25}px 0` }} />
          <span
            className="ep-keep-caps"
            style={{
              fontFamily: "var(--font-montserrat, 'Montserrat'), sans-serif",
              fontWeight: 700,
              fontSize: s.coaching,
              letterSpacing: "0.36em",
              color: "rgba(var(--ep-ink-rgb),0.60)",
              textTransform: "uppercase",
            }}
          >
            COACHING
          </span>
        </>
      )}
    </div>
  );
}
