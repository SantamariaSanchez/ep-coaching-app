"use client";

import Link from "next/link";
import { Search, Lock } from "lucide-react";
import { COVERS, COVER_INK } from "@/lib/ep-covers";
import { useT } from "@/components/i18n/I18nProvider";
import { COACH_SIDEBAR, CLIENT_SIDEBAR, ADMIN_SIDEBAR_ITEMS, type SidebarGroup } from "@/components/ui/DashboardNav";

// Onglet « Plus » (navigation téléphone, 2026-09-30) : tout ce qui n'a pas
// son propre onglet, rangé par rubrique, avec la recherche en tête.
// 10/12/2026 : grille de tuiles façon Canva / écran d'accueil, icônes sur
// les dégradés de la charte au lieu d'une liste de réglages.

const COACH_GROUPS = ["Mes notes", "Bibliothèque", "Science", "Communauté", "Compte"];
const CLIENT_GROUPS = ["Mes notes", "Contenu", "Science", "Communauté", "Compte"];

export default function PlusMenu({ space, hidden, isFounder, isFreeTier }: { space: "coach" | "client"; hidden: string[]; isFounder: boolean; isFreeTier: boolean }) {
  const t = useT();
  const base = `/dashboard/${space}`;
  const hiddenSet = new Set(hidden);
  const source = space === "coach" ? COACH_SIDEBAR : CLIENT_SIDEBAR;
  const wanted = space === "coach" ? COACH_GROUPS : CLIENT_GROUPS;
  const groups: SidebarGroup[] = [
    ...(space === "coach" && isFounder ? [{ group: "Administration", items: ADMIN_SIDEBAR_ITEMS }] : []),
    ...wanted.map((name) => source.find((g) => g.group === name)).filter((g): g is SidebarGroup => !!g),
  ]
    .map((g) => ({ ...g, items: g.items.filter((i) => !hiddenSet.has(i.segment)) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="page-transition" style={{ padding: "24px 16px 110px", maxWidth: 720, margin: "0 auto" }}>
      <h1 className="sr-only">{t("Plus")}</h1>

      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event("ep:open-search"))}
        className="ep-card"
        style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "13px 14px", marginBottom: 20, cursor: "pointer", color: "var(--ep-muted)", fontSize: 14, textAlign: "left" }}
      >
        <Search size={17} /> {space === "coach" ? t("Rechercher une page, un client, une info...") : t("Rechercher dans l'appli")}
      </button>

      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {groups.map((g, gi) => (
          <section key={g.group}>
            <p className="ep-label" style={{ margin: "0 0 8px 2px" }}>{t(g.group)}</p>
            <div className="ep-app-grid">
              {g.items.map((item, idx) => {
                const Icon = item.icon;
                const href = item.href ?? (item.segment ? `${base}/${item.segment}` : base);
                const locked = item.locked || (item.freeLocked && isFreeTier);
                const k = (gi + idx) % COVERS.length;
                return (
                  <Link key={href} href={href} className="ep-app-tile">
                    <span className="ep-app-icon" style={{ background: COVERS[k], color: COVER_INK[k] }} aria-hidden>
                      <Icon size={20} strokeWidth={2.2} />
                      {locked && <span className="ep-app-lock"><Lock size={9} strokeWidth={3} /></span>}
                    </span>
                    <span className="ep-app-label">{t(item.label)}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
