"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";

// Invitation à configurer "Mon appli" tant que le questionnaire n'a pas été
// rempli. Affichée seulement sur l'accueil ; une fois fermée, elle ne revient plus.
const KEY = "ep-setup-prompt-hidden";
const subscribe = () => () => {};

export default function AppSetupPrompt({ href }: { href: string }) {
  const t = useT();
  const hiddenAtLoad = useSyncExternalStore(subscribe, () => { try { return localStorage.getItem(KEY) === "1"; } catch { return true; } }, () => true);
  const [closed, setClosed] = useState(false);
  if (hiddenAtLoad || closed) return null;
  return (
    <div style={{ padding: "12px 16px 0" }}>
      <div className="ep-card" style={{ maxWidth: 760, margin: "0 auto", padding: "10px 12px", display: "flex", alignItems: "center", gap: 12 }}>
        <SlidersHorizontal size={16} style={{ color: "rgba(var(--ep-ink-rgb),0.6)", flexShrink: 0 }} />
        <p style={{ flex: 1, fontSize: 13, color: "rgba(var(--ep-ink-rgb),0.8)", margin: 0, lineHeight: 1.5 }}>
          <strong style={{ color: "var(--ep-ink)" }}>{t("Configure ton appli en 1 minute")}</strong>{" "}{t(": garde seulement ce que tu utilises vraiment.")}
        </p>
        <Link href={href} className="ep-btn-secondary" style={{ fontSize: 13, padding: "7px 12px", textDecoration: "none", flexShrink: 0 }}>
          {t("C'est parti")}
        </Link>
        <button
          type="button"
          aria-label={t("Plus tard")}
          onClick={() => {
            try {
              localStorage.setItem(KEY, "1");
            } catch {}
            setClosed(true);
          }}
          style={{ background: "none", border: "none", color: "rgba(var(--ep-ink-rgb),0.4)", cursor: "pointer", padding: 4 }}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
