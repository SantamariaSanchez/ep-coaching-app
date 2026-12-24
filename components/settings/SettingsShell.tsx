"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, Briefcase, ChevronLeft, ChevronRight, CreditCard, Dumbbell, Info, Lock, Palette, Search, UserRound, Watch, X, type LucideIcon } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import BackLink from "@/components/ui/BackLink";

export interface SettingsSection {
  id: string;
  title: string;
  /** Mots qu'une personne pourrait taper pour trouver ce réglage. */
  keywords: string;
  node: React.ReactNode;
}

const ICONS: Record<string, LucideIcon> = {
  toi: UserRound, affichage: Palette, activite: Briefcase, abonnement: CreditCard, entrainement: Dumbbell,
  notifications: Bell, connexions: Watch, securite: Lock, appareil: Info,
};

// Un sommaire, puis une rubrique à la fois (24/12/2026). Sur ordinateur, les
// deux côte à côte. La rubrique est dans l'adresse (#notifications) : le bouton
// retour du téléphone revient au sommaire, et un lien peut y mener droit.
export default function SettingsShell({ sections, backHref = "/dashboard/client/plus" }: { sections: SettingsSection[]; backHref?: string }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [id, setId] = useState("");
  useEffect(() => {
    const read = () => setId(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    window.addEventListener("popstate", read);
    return () => { window.removeEventListener("hashchange", read); window.removeEventListener("popstate", read); };
  }, []);

  const list = useMemo(() => {
    const q = query.trim();
    return q ? sections.filter((s) => fuzzyMatchAny([t(s.title), s.title, s.keywords, t(s.keywords)], q)) : sections;
  }, [sections, query, t]);
  const open = sections.find((s) => s.id === id);

  const pushed = useRef(false);
  function show(next: string) {
    const phone = window.matchMedia("(max-width: 899px)").matches;
    if (phone) { pushed.current = true; window.history.pushState(null, "", `#${next}`); window.scrollTo(0, 0); }
    else window.history.replaceState(null, "", `#${next}`);
    setId(next);
  }
  function backToList() {
    if (pushed.current) { pushed.current = false; window.history.back(); return; }
    window.history.replaceState(null, "", window.location.pathname);
    setId("");
  }

  return (
    <div className="page-transition ep-page-wide ep-set" data-open={open ? "" : undefined}>
      <h1 className="sr-only">{t("Paramètres")}</h1>
      <div className="ep-set-index">
        <BackLink fallback={backHref} />
        <label className="ep-searchbar">
          <Search size={19} aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Chercher un réglage")} aria-label={t("Chercher un réglage")} />
          {query && <button type="button" onClick={() => setQuery("")} aria-label={t("Effacer")}><X size={18} aria-hidden /></button>}
        </label>
        <nav className="ep-group ep-settings" aria-label={t("Paramètres")}>
          {list.map((s) => {
            const Icon = ICONS[s.id] ?? Info;
            return (
              <button key={s.id} type="button" className="ep-group-row" aria-current={(open ?? sections[0]).id === s.id ? "true" : undefined} onClick={() => show(s.id)}>
                <Icon size={21} strokeWidth={1.8} aria-hidden />
                <span className="ep-group-text"><strong>{t(s.title)}</strong></span>
                <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
              </button>
            );
          })}
          {list.length === 0 && <p className="ep-group-empty">{t("Aucun réglage ne correspond.")}</p>}
        </nav>
      </div>
      {sections.map((s) => (
        <section key={s.id} className="ep-set-body" aria-label={t(s.title)} data-now={(open ?? sections[0]).id === s.id || undefined}>
          <button type="button" className="ep-set-back" onClick={backToList}><ChevronLeft size={18} aria-hidden />{t("Paramètres")}</button>
          <h2 className="ep-sheet-title">{t(s.title)}</h2>
          {s.node}
        </section>
      ))}
    </div>
  );
}
