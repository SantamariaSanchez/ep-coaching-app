"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Play, Search } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import { useT } from "@/components/i18n/I18nProvider";
import { restartTour } from "@/components/help/WelcomeTour";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { GUIDES, type Guide, type HelpSpace } from "@/lib/help-content";

const COACH_PATHS: Record<string, string> = { agenda: "moi/agenda", bilan: "moi/bilan" };

// « Aide » : une recherche, une liste. Un tap ouvre les étapes dans une fiche.
export default function HelpCenter({ space }: { space: HelpSpace }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Guide | null>(null);
  const guides = GUIDES.filter((g) => g.for.includes(space) && (!q.trim() || fuzzyMatchAny([g.title, g.steps.join(" ")], q)));
  const href = open?.href && `/dashboard/${space}/${space === "coach" ? COACH_PATHS[open.href] ?? open.href : open.href}`;

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Aide")}</h1>
      <label className="ep-searchbar">
        <Search size={20} aria-hidden />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Chercher")} aria-label={t("Chercher")} />
      </label>
      <div className="ep-group" data-plain>
        {!q.trim() && (
          <button type="button" className="ep-group-row" onClick={restartTour}>
            <Play size={20} strokeWidth={1.8} className="ep-group-icon" aria-hidden />
            <span className="ep-group-text"><strong>{t("Revoir la visite de l'appli")}</strong></span>
          </button>
        )}
        {guides.map((g) => (
          <button key={g.id} type="button" className="ep-group-row" onClick={() => setOpen(g)}>
            <span className="ep-group-text"><strong>{t(g.title)}</strong></span>
            <ChevronRight size={18} className="ep-group-icon" aria-hidden />
          </button>
        ))}
        {guides.length === 0 && <p className="ep-group-empty">{t("Rien pour ce mot. Essaie avec un autre.")}</p>}
      </div>
      {open && (
        <Sheet
          label={t(open.title)}
          onClose={() => setOpen(null)}
          footer={href ? <Link href={href} className="ep-btn-primary" onClick={() => setOpen(null)}>{t(open.cta ?? "Y aller")}</Link> : undefined}
        >
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t(open.title)}</h2>
          <ol className="ep-steps" style={{ marginTop: 18 }}>{open.steps.map((s) => <li key={s}>{t(s)}</li>)}</ol>
        </Sheet>
      )}
    </div>
  );
}
