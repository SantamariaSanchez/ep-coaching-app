"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";

// Copier est le geste principal : l'icône devient une coche, le tél vibre.
export default function CopyButton({ text, variant = "pill", label = "Copier", onCopied }: { text: string; variant?: "pill" | "round" | "main"; label?: string; onCopied?: () => void }) {
  const tr = useT();
  const [copied, setCopied] = useState(false);
  const Icon = copied ? Check : Copy;
  return (
    <button
      type="button"
      data-copied={copied || undefined}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          return; // Presse-papier refusé : le texte reste sélectionnable à la main.
        }
        navigator.vibrate?.(8);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
        onCopied?.();
      }}
      aria-label={tr(label)}
      className={`ep-copy ${variant === "main" ? "ep-btn-primary" : variant === "round" ? "ep-copy-round" : "ep-pill-btn"}`}
    >
      <Icon key={copied ? "ok" : "copy"} size={variant === "pill" ? 16 : 20} strokeWidth={copied ? 2.8 : 2} aria-hidden />
      {variant !== "round" && (copied ? tr("Copié") : tr(label))}
    </button>
  );
}
