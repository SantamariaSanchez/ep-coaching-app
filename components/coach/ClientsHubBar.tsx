"use client";

import { useState } from "react";
import Link from "next/link";
import { Bot, Check, Mail, MessageCircle, UserPlus } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { ensureInviteCode } from "@/app/dashboard/coach/profile/actions";
import { inviteLinkFor, inviteMessage } from "@/components/coach/InviteFirstClientCard";

// Barre d'actions de l'onglet Clients (audit 2026-11-13) : inviter en un tap,
// et les anciens sous-onglets (Messages, Mailing, Assistant) en icônes.
export default function ClientsHubBar({ inviteCode, coachFirstName, unread }: { inviteCode: string | null; coachFirstName: string | null; unread: number }) {
  const t = useT();
  const [code, setCode] = useState(inviteCode);
  const [done, setDone] = useState(false);

  async function invite() {
    let c = code;
    if (!c) {
      const res = await ensureInviteCode().catch(() => ({ code: null as string | null }));
      c = res.code ?? null;
      setCode(c);
    }
    if (!c) return;
    const text = inviteMessage(inviteLinkFor(c), coachFirstName);
    if (typeof navigator.share === "function") {
      try { await navigator.share({ text }); return; } catch { return; }
    }
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch { /* copie refusée */ }
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
      <button
        type="button"
        onClick={invite}
        className="ep-btn-primary"
        style={{ minHeight: 44, padding: "0 20px", gap: 8 }}
      >
        {done ? <Check size={15} /> : <UserPlus size={15} />}
        {done ? t("Copié") : t("Inviter")}
      </button>
      <span style={{ flex: 1 }} />
      <Link href="/dashboard/coach/messages" aria-label="Messages" className="ep-round-btn" style={{ position: "relative" }}>
        <MessageCircle size={18} />
        {unread > 0 && (
          <span style={{ position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, padding: "0 5px", borderRadius: 999, background: "var(--ep-accent)", color: "var(--ep-on-accent)", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>
      <Link href="/dashboard/coach/mailing" aria-label="Mailing" className="ep-round-btn" style={{ position: "relative" }}><Mail size={18} /></Link>
      <Link href="/dashboard/coach/assistant" aria-label="Assistant" className="ep-round-btn" style={{ position: "relative" }}><Bot size={18} /></Link>
    </div>
  );
}
