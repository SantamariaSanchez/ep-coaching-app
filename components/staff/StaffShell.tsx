"use client";

import { useT } from "@/components/i18n/I18nProvider";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Contact,
  ListChecks,
  Clapperboard,
  Megaphone,
  LifeBuoy,
  Rocket,
  Wallet,
  UserSearch,
  ClipboardCheck,
  HeartHandshake,
  Sparkles,
  Workflow,
  FileBarChart,
  MessageSquareQuote,
  Users,
  FileSignature,
  NotebookPen,
  Copy,
  GraduationCap,
  FolderOpen,
  MessagesSquare,
  CreditCard,
  CalendarRange,
  Calculator,
  ClipboardList,
  UserCog,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import { EPLogo } from "@/components/ui/EPLogo";
import NotificationBell from "@/components/ui/NotificationBell";
import { createClientSupabase } from "@/lib/supabase-client";
import type { ModuleKey } from "@/lib/staff-roles";

const ICONS: Record<ModuleKey, LucideIcon> = {
  agenda: CalendarDays,
  crm: Contact,
  taches: ListChecks,
  livrables: Clapperboard,
  campagnes: Megaphone,
  tickets: LifeBuoy,
  backlog: Rocket,
  finance: Wallet,
  recrutement: UserSearch,
  audits: ClipboardCheck,
  clients: HeartHandshake,
  opportunites: Sparkles,
  process: Workflow,
  rapports: FileBarChart,
  scripts: MessageSquareQuote,
  equipe: Users,
  espace: NotebookPen,
  modeles: Copy,
  formation: GraduationCap,
  documents: FolderOpen,
  messages: MessagesSquare,
  offres: CreditCard,
  calendrier: CalendarRange,
  calculateur: Calculator,
  scorecards: ClipboardList,
};

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface NavGroup {
  label: string | null;
  items: NavItem[];
}

// Une seule cloche montée à la fois : deux instances ouvrent le même canal
// temps réel "nav-notifications" et la seconde plante (erreur trouvée au test
// en navigateur du parcours closer, 2026-09-25).
function useIsDesktop(): boolean | null {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(min-width: 768px)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(min-width: 768px)").matches,
    () => null
  );
}

export default function StaffShell({
  fullName,
  roleTitle,
  poleName,
  poleColor,
  groups,
  unreadMessages,
  unlocked,
  children,
}: {
  fullName: string;
  roleTitle: string;
  poleName: string;
  poleColor: string;
  groups: { label: string; items: { key: ModuleKey; label: string }[] }[];
  unreadMessages: number;
  unlocked: boolean;
  children: React.ReactNode;
}) {
  const t = useT();
  const pathname = usePathname();
  const router = useRouter();
  const isDesktop = useIsDesktop();

  const navGroups: NavGroup[] = unlocked
    ? [
        { label: null, items: [{ href: "/equipe", label: t("Tableau de bord"), icon: LayoutDashboard }] },
        ...groups.map((g) => ({
          label: g.label,
          items: [
            ...g.items.map((m) => ({
              href: m.key === "messages" ? "/equipe/messages?avec=general" : `/equipe/${m.key}`,
              label: m.label,
              icon: ICONS[m.key],
              badge: m.key === "messages" ? unreadMessages : undefined,
            })),
            ...(g.label === "Moi"
              ? [
                  { href: "/equipe/poste", label: t("Fiche technique"), icon: FileSignature },
                  { href: "/equipe/claude", label: t("Claude et Notion"), icon: Sparkles },
                  { href: "/equipe/compte", label: t("Mon compte"), icon: UserCog },
                ]
              : []),
          ],
        })),
      ]
    : [];
  const items: NavItem[] = navGroups.flatMap((g) => g.items);

  const isActive = (href: string) => {
    const path = href.split("?")[0];
    return path === "/equipe" ? pathname === "/equipe" : pathname.startsWith(path);
  };

  async function logout() {
    const supabase = createClientSupabase();
    await supabase.auth.signOut();
    router.push("/auth/equipe");
    router.refresh();
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--ep-bg)" }}>
      {/* Barre latérale desktop */}
      <aside
        className="hidden md:flex"
        style={{
          position: "fixed", top: 0, left: 0, bottom: 0, width: 232, flexDirection: "column",
          background: "linear-gradient(180deg, var(--ep-s3) 0%, var(--ep-bg) 100%)",
          borderRight: "1px solid rgba(var(--ep-line-rgb),0.25)", padding: "22px 14px", zIndex: 30,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
          <EPLogo size="sm" showCoaching />
          {unlocked && isDesktop === true && <NotificationBell variant="desktop" />}
        </div>
        <div style={{ padding: "10px 12px", borderRadius: 12, background: "rgba(var(--ep-ink-rgb),0.06)", border: "1px solid rgba(var(--ep-line-rgb),0.3)", marginBottom: 16 }}>
          <p style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", color: poleColor, margin: "0 0 3px" }}>{poleName}</p>
          <p style={{ fontSize: 13, fontWeight: 800, color: "var(--ep-ink)", margin: "0 0 2px", lineHeight: 1.25 }}>{roleTitle}</p>
          <p style={{ fontSize: 11, color: "rgba(var(--ep-ink-rgb),0.45)", margin: 0 }}>{fullName}</p>
        </div>
        <nav style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1, overflowY: "auto" }} aria-label={t("Espace équipe")}>
          {navGroups.map((g) => (
            <div key={g.label ?? "top"} style={{ display: "flex", flexDirection: "column", gap: 2, marginBottom: 6 }}>
              {g.label && <p style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.16em", textTransform: "uppercase", color: "rgba(var(--ep-ink-rgb),0.28)", margin: "8px 12px 2px" }}>{g.label}</p>}
          {g.items.map(({ href, label, icon: Icon, badge }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                style={{
                  display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 10,
                  fontSize: 12.5, fontWeight: active ? 800 : 600, textDecoration: "none",
                  color: active ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.55)",
                  background: active ? "rgba(var(--ep-accent-rgb),0.14)" : "transparent",
                  border: `1px solid ${active ? "rgba(var(--ep-accent-rgb),0.35)" : "transparent"}`,
                }}
              >
                <Icon size={15} style={{ color: active ? "var(--ep-accent)" : "rgba(var(--ep-ink-rgb),0.4)" }} />
                <span style={{ flex: 1 }}>{label}</span>
                {badge ? <span style={{ minWidth: 18, height: 18, borderRadius: 999, background: "var(--ep-accent)", color: "var(--ep-on-accent)", fontSize: 10, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 5px" }}>{badge}</span> : null}
              </Link>
            );
          })}
            </div>
          ))}
        </nav>
        <button
          type="button"
          onClick={logout}
          style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 12px", background: "none", border: "none", color: "rgba(var(--ep-ink-rgb),0.35)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
        >
          <LogOut size={14} />{" "}{t("Déconnexion")}
        </button>
      </aside>

      {/* En-tête et navigation mobile */}
      <header className="md:hidden" style={{ position: "sticky", top: 0, zIndex: 30, background: "rgba(var(--ep-bg-rgb),0.96)", borderBottom: "1px solid rgba(var(--ep-line-rgb),0.25)", backdropFilter: "blur(10px)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px" }}>
          <div>
            <p style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", color: poleColor, margin: 0 }}>{poleName}</p>
            <p style={{ fontSize: 13, fontWeight: 800, color: "var(--ep-ink)", margin: 0 }}>{roleTitle}</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            {unlocked && isDesktop === false && <NotificationBell variant="mobile" />}
            <button type="button" onClick={logout} aria-label={t("Déconnexion")} style={{ background: "none", border: "none", color: "rgba(var(--ep-ink-rgb),0.45)", cursor: "pointer", padding: 6 }}>
              <LogOut size={16} />
            </button>
          </div>
        </div>
        {items.length > 0 && (
          <nav style={{ display: "flex", gap: 6, overflowX: "auto", padding: "0 12px 10px" }} aria-label={t("Espace équipe")}>
            {items.map(({ href, label, icon: Icon, badge }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  style={{
                    flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 11px", borderRadius: 999,
                    fontSize: 11, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap",
                    color: active ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.5)",
                    background: active ? "rgba(var(--ep-accent-rgb),0.16)" : "rgba(var(--ep-ink-rgb),0.03)",
                    border: `1px solid ${active ? "rgba(var(--ep-accent-rgb),0.4)" : "rgba(var(--ep-ink-rgb),0.08)"}`,
                  }}
                >
                  <Icon size={12} />
                  {label}
                  {badge ? <span style={{ minWidth: 16, height: 16, borderRadius: 999, background: "var(--ep-accent)", color: "var(--ep-on-accent)", fontSize: 9.5, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 4px" }}>{badge}</span> : null}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <main className="md:pl-[232px]">
        <div style={{ maxWidth: 1040, margin: "0 auto", padding: "28px 16px 96px" }}>{children}</div>
      </main>
    </div>
  );
}
