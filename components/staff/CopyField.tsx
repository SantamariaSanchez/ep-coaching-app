"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useState } from "react";
import { Copy, Check } from "lucide-react";

export default function CopyField({ label, value }: { label: string; value: string }) {
  const t = useT();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 10, background: "rgba(var(--ep-shade-rgb),0.25)", border: "1px solid rgba(var(--ep-ink-rgb),0.06)" }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(var(--ep-ink-rgb),0.4)", margin: 0 }}>{label}</p>
        <p style={{ fontSize: 11.5, color: "var(--ep-ink)", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          } catch {
            toast(t("Copie impossible ici. Garde le doigt sur le texte pour le sélectionner."), { error: true });
          }
        }}
        aria-label={`Copier : ${label}`}
        style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "var(--ep-accent)", border: "none", borderRadius: 8, color: "var(--ep-on-accent)", fontSize: 11, fontWeight: 700, padding: "7px 10px", cursor: "pointer", flexShrink: 0 }}
      >
        {copied ? <Check size={12} /> : <Copy size={12} />}
        {copied ? t("Copié") : t("Copier")}
      </button>
    </div>
  );
}
