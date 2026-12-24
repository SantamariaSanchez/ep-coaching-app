"use client";

import Link from "next/link";
import { ChevronRight, Lock, Search } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import MyAvatar from "@/components/ui/MyAvatar";
import Pic from "@/components/ui/Pic";
import type { PicName } from "@/lib/pics";
import { COACH_SIDEBAR, CLIENT_SIDEBAR, ADMIN_SIDEBAR_ITEMS, type SidebarGroup } from "@/components/ui/DashboardNav";

// Onglet « Plus » (navigation téléphone) : tout ce qui n'a pas son propre
// onglet, en grille illustrée, puis les réglages en liste, avec la recherche en tête.

// Une image par page : on la reconnaît avant de lire son nom.
const PICS: Record<string, PicName> = {
  notes: "logbook", formations: "formation", ressources: "livre", recettes: "bol", exercises: "haltere", contraintes: "coeur",
  "science/recherche": "loupe", "science/actualite": "journal", "science/bibliotheque": "fiole", "science/etudes": "microscope",
  "communaute/classement": "medaille", "communaute/victoires": "trophee", "communaute/questions": "question",
  "communaute/coach": "megaphone", "communaute/membres": "personnes", abonnement: "couronne",
  finance: "portefeuille", admin: "securite", "admin/leads": "enveloppe", "admin/retours": "messages", "admin/organisation": "dossier", "admin/tournage": "clap",
};

const COACH_GROUPS = ["Mes notes", "Bibliothèque", "Science", "Communauté", "Compte"];
const CLIENT_GROUPS = ["Mes notes", "Contenu", "Science", "Communauté", "Compte"];

export default function PlusMenu({ space, hidden, isFounder, isFreeTier }: { space: "coach" | "client"; hidden: string[]; isFounder: boolean; isFreeTier: boolean }) {
  const t = useT();
  const base = `/dashboard/${space}`;
  const hiddenSet = new Set(hidden);
  const source = space === "coach" ? COACH_SIDEBAR : CLIENT_SIDEBAR;
  const wanted = space === "coach" ? COACH_GROUPS : CLIENT_GROUPS;
  const found: SidebarGroup[] = [
    ...(space === "coach" && isFounder ? [{ group: "Administration", items: ADMIN_SIDEBAR_ITEMS }] : []),
    ...wanted.map((name) => source.find((g) => g.group === name)).filter((g): g is SidebarGroup => !!g),
  ]
    .map((g) => ({ ...g, items: g.items.filter((i) => !hiddenSet.has(i.segment)) }))
    .filter((g) => g.items.length > 0);
  // Une rubrique d'une seule ligne n'a pas besoin de titre : elle rejoint la suivante.
  const groups: SidebarGroup[] = [];
  let pending: SidebarGroup["items"] = [];
  for (const g of found) {
    if (g.items.length === 1 && g !== found[found.length - 1]) { pending = [...pending, ...g.items]; continue; }
    groups.push({ ...g, items: [...pending, ...g.items] });
    pending = [];
  }

  return (
    <div className="page-transition" style={{ padding: "20px 16px 110px", maxWidth: 720, margin: "0 auto" }}>
      <header className="ep-home-head" style={{ gridTemplateColumns: "auto 1fr" }}>
        <MyAvatar />
        <h1 className="ep-title-xl">{t("Plus")}</h1>
      </header>

      <button type="button" onClick={() => window.dispatchEvent(new Event("ep:open-search"))} className="ep-searchbar">
        <Search size={19} aria-hidden /> {t("Rechercher")}
      </button>

      {groups.map((g) => (
        <section key={g.group} className="ep-sec" style={{ marginTop: 32 }}>
          <div className="ep-sec-head"><h2>{t(g.group)}</h2></div>
          {g.items.every((i) => PICS[i.segment]) ? (
            <div className="ep-app-grid">
              {g.items.map((item) => (
                <Link key={item.segment} href={item.href ?? `${base}/${item.segment}`} className="ep-app-cell">
                  <Pic name={PICS[item.segment]} size={64} />
                  <span>{t(item.label)}</span>
                  {(item.locked || (item.freeLocked && isFreeTier)) && <Lock size={15} aria-label={t("Réservé au coaching")} />}
                </Link>
              ))}
            </div>
          ) : (
          <div className="ep-group">
            {g.items.map((item) => {
              const Icon = item.icon;
              const href = item.href ?? (item.segment ? `${base}/${item.segment}` : base);
              const locked = item.locked || (item.freeLocked && isFreeTier);
              return (
                <Link key={href} href={href} className="ep-group-row">
                  <Icon size={20} strokeWidth={1.9} className="ep-group-icon" aria-hidden />
                  <span className="ep-group-text"><strong>{t(item.label)}</strong></span>
                  {locked ? <Lock size={16} className="ep-tile-chev" aria-label={t("Réservé au coaching")} /> : <ChevronRight size={18} className="ep-tile-chev" aria-hidden />}
                </Link>
              );
            })}
          </div>
          )}
        </section>
      ))}
    </div>
  );
}
