"use client";

import Link from "next/link";
import { ChevronRight, Lock, Search } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import CoinFace from "@/components/ui/CoinFace";
import { useMe } from "@/components/ui/MyAvatar";
import Pic from "@/components/ui/Pic";
import type { PicName } from "@/lib/pics";
import { COACH_SIDEBAR, CLIENT_SIDEBAR, ADMIN_SIDEBAR_ITEMS, HUB_SECTIONS, type SidebarGroup } from "@/components/ui/DashboardNav";

// Le dernier onglet, « Profil » (29/12/2026) : ma photo et mon nom en tête, la
// recherche, puis ce qui n'a pas d'onglet à soi. Chaque page n'y est qu'une fois,
// et Communauté comme Administration tiennent en une seule case : leurs pages
// sont dans leur propre bande, en haut.

// Une image par page : on la reconnaît avant de lire son nom.
const PICS: Record<string, PicName> = {
  notes: "logbook", formations: "formation", "moi/formations": "formation", ressources: "livre", recettes: "bol", exercises: "haltere", contraintes: "coeur",
  science: "idee", abonnement: "couronne",
  "mon-equipe": "personnes", "business/ads": "megaphone", positionnement: "cible", business: "fusee", documents: "dossier", masterclass: "video",
};
const SECTION_PIC: Record<string, PicName> = { "Communauté": "trophee", Administration: "securite" };

const COACH_CELLS = ["notes", "recettes", "exercises", "ressources", "science", "contraintes", "moi/formations", "Communauté", "positionnement", "business", "business/ads", "documents", "mon-equipe", "masterclass", "Administration"];
const CLIENT_CELLS = ["notes", "recettes", "exercises", "science", "formations", "Communauté", "abonnement"];

export default function PlusMenu({ space, hidden, isFounder, isFreeTier, rank, who }: { space: "coach" | "client"; hidden: string[]; isFounder: boolean; isFreeTier: boolean; /** Mon rang et mes points (membre). */ rank?: React.ReactNode; /** « Ce qu'elle voit » : le nom de la personne, pas le mien. */ who?: string }) {
  const t = useT();
  const me = useMe();
  const base = `/dashboard/${space}`;
  const hiddenSet = new Set(hidden);
  const groups: SidebarGroup[] = [...(space === "coach" ? COACH_SIDEBAR : CLIENT_SIDEBAR), ...(space === "coach" && isFounder ? [{ group: "Administration", items: ADMIN_SIDEBAR_ITEMS }] : [])]
    .map((g) => ({ ...g, items: g.items.filter((i) => !hiddenSet.has(i.segment)) }));
  const all = groups.flatMap((g) => g.items);
  const cells = (space === "coach" ? COACH_CELLS : CLIENT_CELLS).flatMap((id) => {
    if (HUB_SECTIONS.includes(id)) {
      const first = groups.find((g) => g.group === id)?.items[0];
      return first ? [{ key: id, label: id, href: `${base}/${first.segment}`, pic: SECTION_PIC[id], locked: false }] : [];
    }
    const item = all.find((i) => i.segment === id);
    return item ? [{ key: id, label: item.label, href: item.href ?? `${base}/${id}`, pic: PICS[id], locked: !!item.locked || (!!item.freeLocked && isFreeTier) }] : [];
  });
  const account = (groups.find((g) => g.group === "Compte")?.items ?? []).filter((i) => i.segment !== "profile");

  return (
    <div className="page-transition ep-plus" style={{ padding: "14px 16px 90px", maxWidth: 720, margin: "0 auto" }}>
      <div className="ep-me-head">
        {who ? <span className="ep-avatar ep-me" aria-hidden>{who.charAt(0).toUpperCase()}</span> : <CoinFace />}
        <Link href={`${base}/profile`}>
          <h1>{who ?? me?.name ?? t("Mon profil")}</h1>
          <ChevronRight size={20} aria-hidden />
        </Link>
      </div>
      {rank && <div className="ep-group" data-pics style={{ marginTop: 14 }}>{rank}</div>}
      <button type="button" onClick={() => window.dispatchEvent(new Event("ep:open-search"))} className="ep-searchbar" style={{ marginTop: 14 }}>
        <Search size={19} aria-hidden /> {t("Rechercher")}
      </button>

      <nav className="ep-app-grid" aria-label={t("Mes pages")} style={{ marginTop: 24 }}>
        {cells.map((c) => (
          <Link key={c.key} href={c.href} className="ep-app-cell">
            <Pic name={c.pic} size={54} />
            <span>{t(c.label)}</span>
            {c.locked && <Lock size={15} aria-label={t("Réservé au coaching")} />}
          </Link>
        ))}
      </nav>

      <div className="ep-group" style={{ marginTop: 28 }}>
        {account.map(({ segment, label, icon: Icon }) => (
          <Link key={segment} href={`${base}/${segment}`} className="ep-group-row">
            <Icon size={20} strokeWidth={1.9} className="ep-group-icon" aria-hidden />
            <span className="ep-group-text"><strong>{t(label)}</strong></span>
            <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
          </Link>
        ))}
      </div>
    </div>
  );
}
