"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { loadSupabase, type SupabaseBrowser } from "@/lib/supabase-lazy";
import { roleBadge } from "@/utils/auth-client";
import RoleBadge from "@/components/ui/RoleBadge";
import { safeExternalUrl } from "@/lib/sanitize";

interface NotificationSender {
  full_name: string | null;
  role: "coach" | "client";
  is_platform_owner: boolean;
  subscription_status: "free" | "active" | "canceled";
}

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  url: string | null;
  read_at: string | null;
  created_at: string;
  sender: NotificationSender | null;
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  return `${days} j`;
}

export default function NotificationBell({
  variant = "desktop",
  openUpward = false,
  alignLeft = false,
}: {
  variant?: "desktop" | "mobile";
  /** Panneau ouvert vers le haut plutôt que vers le bas — pour un déclencheur ancré en bas d'écran */
  openUpward?: boolean;
  /** Panneau aligné sur le bord gauche du déclencheur plutôt que le droit */
  alignLeft?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  function refreshCount() {
    fetch("/api/notifications/unread")
      .then((r) => r.json())
      .then((d) => setCount(d.count ?? 0))
      .catch(() => {});
  }

  useEffect(() => {
    refreshCount();

    let supabase: SupabaseBrowser | null = null;
    let channel: ReturnType<SupabaseBrowser["channel"]> | null = null;
    // Deux garde-fous (erreur "cannot add postgres_changes callbacks after
    // subscribe()" vue en test navigateur le 2026-09-25) : si le composant
    // est démonté avant la fin de getUser(), on n'ouvre jamais le canal
    // (sinon il fuit et reste abonné), et chaque instance a son propre nom de
    // canal (le client Supabase est partagé : le même nom renvoyait le canal
    // déjà abonné d'une autre instance).
    let cancelled = false;
    (async () => {
      const client = (supabase = await loadSupabase());
      const user = (await client.auth.getSession()).data.session?.user;
      if (!user || cancelled) return;
      channel = client
        .channel(`nav-notifications-${user.id}-${Math.random().toString(36).slice(2)}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
          () => refreshCount()
        )
        .subscribe();
    })().catch(() => {});

    function handleClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      cancelled = true;
      document.removeEventListener("mousedown", handleClickOutside);
      if (channel) supabase?.removeChannel(channel);
    };
  }, []);

  async function handleOpen() {
    const next = !open;
    setOpen(next);
    if (next) {
      if (!loaded) {
        const res = await fetch("/api/notifications");
        const json = await res.json();
        setItems(json.notifications ?? []);
        setLoaded(true);
      }
      if (count > 0) {
        await fetch("/api/notifications/read", { method: "POST" });
        setCount(0);
        setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
      }
    }
  }

  const size = variant === "mobile" ? 18 : 16;

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <button
        onClick={handleOpen}
        aria-label={t("Notifications")}
        className="ep-btn-icon"
        style={{
          position: "relative",
          width: variant === "mobile" ? 36 : 32,
          height: variant === "mobile" ? 36 : 32,
          background: open ? "rgba(var(--ep-accent-rgb),0.12)" : "rgba(var(--ep-ink-rgb),0.04)",
        }}
      >
        <Bell size={size} strokeWidth={1.8} style={{ color: count > 0 ? "var(--ep-accent)" : "var(--ep-muted)" }} />
        {count > 0 && (
          <span
            style={{
              position: "absolute",
              top: -4,
              right: -4,
              background: "var(--ep-accent)",
              color: "var(--ep-on-accent)",
              borderRadius: "50%",
              minWidth: 16,
              height: 16,
              padding: "0 3px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 11,
              fontWeight: 600,
              border: "1.5px solid var(--ep-bg)",
            }}
          >
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div
          className="ep-popover"
          style={{
            position: "absolute",
            ...(openUpward ? { bottom: "calc(100% + 8px)" } : { top: "calc(100% + 8px)" }),
            ...(alignLeft ? { left: 0 } : { right: 0 }),
            // Le panneau s'ouvre depuis le coin où vit la cloche, pas depuis
            // le centre — sinon l'échelle d'entrée "grandit" visuellement
            // depuis un point qui n'a aucun rapport avec le déclencheur.
            transformOrigin: `${openUpward ? "bottom" : "top"} ${alignLeft ? "left" : "right"}`,
            // maxWidth (pas juste width) : même bien ancré du bon côté, un
            // panneau de 320px fixe peut encore mordre sur le bord opposé
            // d'un petit écran de téléphone (~360-375px) une fois la marge
            // du cluster fixed retranchée — retour direct 2026-09-10.
            width: 320,
            maxWidth: "calc(100vw - 24px)",
            maxHeight: 420,
            overflowY: "auto",
            background: "rgba(var(--ep-page-rgb),0.97)",
            backdropFilter: "blur(20px)",
            border: "1px solid rgba(var(--ep-accent-rgb),0.18)",
            borderRadius: 14,
            boxShadow: "0 16px 48px rgba(var(--ep-shade-rgb),0.6)",
            zIndex: 100,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 14px",
              borderBottom: "1px solid rgba(var(--ep-accent-rgb),0.1)",
            }}
          >
            <span style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--ep-ink)" }}>
              {t("Notifications")}
            </span>
            <CheckCheck size={13} style={{ color: "var(--ep-muted)" }} />
          </div>

          {items.length === 0 ? (
            <p style={{ padding: "24px 16px", textAlign: "center", fontSize: 12, color: "var(--ep-muted)" }}>
              {t("Rien pour l'instant.")}
            </p>
          ) : (
            items.map((n) => (
              <Link
                key={n.id}
                href={safeExternalUrl(n.url) ?? "#"}
                onClick={() => setOpen(false)}
                style={{
                  display: "block",
                  padding: "10px 14px",
                  borderBottom: "1px solid rgba(var(--ep-ink-rgb),0.06)",
                  textDecoration: "none",
                }}
              >
                <p style={{ fontSize: 12, fontWeight: 600, color: "var(--ep-ink)", margin: 0 }}>{n.title}</p>
                {n.sender?.full_name && (
                  <p style={{ display: "flex", alignItems: "center", gap: 5, margin: "3px 0 0" }}>
                    <span style={{ fontSize: 11, color: "var(--ep-muted)", fontWeight: 600 }}>
                      {n.sender.full_name.split(" ")[0]}
                    </span>
                    <RoleBadge label={roleBadge(n.sender)} />
                  </p>
                )}
                {n.body && (
                  <p style={{ fontSize: 11, color: "var(--ep-muted)", margin: "2px 0 0" }}>{n.body}</p>
                )}
                <p style={{ fontSize: 11, color: "var(--ep-muted)", margin: "4px 0 0", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  {timeAgo(n.created_at)}
                </p>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
