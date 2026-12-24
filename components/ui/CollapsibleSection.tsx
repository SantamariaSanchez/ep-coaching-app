"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

// Composant générique repliable (retour direct 2026-09-01 : la section
// Volume & intensité et le bloc "changer de programme" restaient toujours
// dépliés en entier, "ça doit être optimisé et en liste dépliable et pas
// long comme actuellement"). Un seul composant réutilisé pour les deux, au
// lieu de dupliquer la logique d'accordéon à chaque endroit.
export default function CollapsibleSection({
  title,
  subtitle,
  defaultOpen = false,
  plain = false,
  children,
}: {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  /** Contenu hors de la carte, pleine largeur : pour ce qui a déjà ses propres cartes. */
  plain?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  if (plain) {
    return (
      <div className="mb-4">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="ep-btn-secondary w-full" style={{ justifyContent: "space-between", padding: "0 20px", minHeight: 56 }}>
          {title}
          <ChevronDown size={20} aria-hidden style={{ color: "var(--ep-muted)", transition: "transform 0.2s ease", transform: open ? "rotate(180deg)" : undefined }} />
        </button>
        {open && <div className="pt-5">{children}</div>}
      </div>
    );
  }

  return (
    <div className="ep-card" style={{ padding: 0, overflow: "hidden", marginBottom: 16 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
          gap: 10, padding: "14px 16px", background: "none", border: "none", cursor: "pointer", textAlign: "left",
        }}
        aria-expanded={open}
      >
        <div>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "var(--ep-ink)" }}>{title}</p>
          {subtitle && <p style={{ margin: "2px 0 0", fontSize: 11, color: "var(--ep-muted)" }}>{subtitle}</p>}
        </div>
        <ChevronDown
          size={16}
          style={{ color: "var(--ep-muted)", flexShrink: 0, transition: "transform 0.2s ease", transform: open ? "rotate(180deg)" : "rotate(0deg)" }}
        />
      </button>
      {open && <div style={{ padding: "0 16px 16px" }}>{children}</div>}
    </div>
  );
}
