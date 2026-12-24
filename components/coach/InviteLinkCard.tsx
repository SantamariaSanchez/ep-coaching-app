"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { Link2, Copy, Check } from "lucide-react";
import { ensureInviteCode } from "@/app/dashboard/coach/profile/actions";

export default function InviteLinkCard({ inviteCode }: { inviteCode: string | null }) {
  const t = useT();
  const [code, setCode] = useState(inviteCode);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://ep-coaching.vercel.app";
  const link = code ? `${origin}/auth/client?coach=${code}` : null;

  async function generate() {
    setLoading(true);
    const result = await ensureInviteCode();
    setLoading(false);
    if (result.code) setCode(result.code);
  }

  async function copy() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="mt-8">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">
        {t("Tes clients")}
      </p>
      <h2 className="text-xl font-semibold uppercase tracking-tight mb-4">{t("Ton lien d'invitation")}</h2>
      <div className="ep-card" style={{ padding: "16px 20px" }}>
        <p style={{ fontSize: 12, color: "var(--ep-muted)", margin: "0 0 12px", lineHeight: 1.6 }}>
          {t("Partage ce lien à tes clients pour qu'ils s'inscrivent et soient automatiquement rattachés à toi, jamais à un autre coach de la plateforme.")}
        </p>
        {link ? (
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <div style={{
              flex: 1, display: "flex", alignItems: "center", gap: 8,
              padding: "10px 14px", borderRadius: 10, minWidth: 0,
              background: "rgba(var(--ep-shade-rgb),0.3)", border: "1px solid rgba(var(--ep-accent-rgb),0.15)",
            }}>
              <Link2 size={14} style={{ color: "var(--ep-accent)", flexShrink: 0 }} />
              <span style={{ fontSize: 12, color: "var(--ep-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {link}
              </span>
            </div>
            <button
              type="button"
              onClick={copy}
              style={{
                display: "flex", alignItems: "center", gap: 6, flexShrink: 0,
                height: 38, padding: "0 14px", borderRadius: 8, border: "none",
                background: copied ? "var(--ep-ok)" : "var(--ep-accent)", color: copied ? "var(--ep-okbg)" : "var(--ep-on-accent)",
                fontWeight: 600, fontSize: 12, cursor: "pointer",
              }}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? t("Copié") : t("Copier")}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={generate}
            disabled={loading}
            style={{
              height: 40, padding: "0 18px", borderRadius: 8, border: "none",
              background: "var(--ep-accent)", color: "var(--ep-on-accent)", fontWeight: 600, fontSize: 12,
              textTransform: "uppercase", letterSpacing: "0.05em", cursor: "pointer",
            }}
          >
            {loading ? t("Génération...") : t("Générer mon lien")}
          </button>
        )}
      </div>
    </div>
  );
}
