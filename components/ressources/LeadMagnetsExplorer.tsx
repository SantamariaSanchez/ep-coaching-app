"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, Copy, Hash, Search } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { normalizeKeyword } from "@/lib/lead-magnet-keyword";
import type { LeadMagnetFormat, LeadMagnetSummary } from "@/lib/lead-magnets";
import { RESOURCE_CATEGORIES, type ResourceCategory } from "@/lib/resource-categories";

const FORMAT: Record<LeadMagnetFormat, string> = { guide: "Guide", checklist: "Checklist", quiz: "Quiz" };
const PAGE = 40;

/**
 * La seule liste de guides de l'appli, pour le coach : trouver un guide par son
 * numéro ou son titre, copier le lien à envoyer en DM (lib/guide-access.ts).
 */
export default function LeadMagnetsExplorer({ magnets, dmLinks }: { magnets: LeadMagnetSummary[]; dmLinks: Record<string, string> }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<ResourceCategory | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [copied, setCopied] = useState<string | null>(null);

  const categories = useMemo(() => {
    const present = new Set(magnets.map((m) => m.category));
    return RESOURCE_CATEGORIES.filter((c) => present.has(c));
  }, [magnets]);

  // Un numéro tapé donne ce guide-là, quel que soit le filtre.
  const keyword = normalizeKeyword(q);
  const found = useMemo(() => {
    const exact = keyword ? magnets.find((m) => m.keyword === keyword) : null;
    if (exact) return [exact];
    return magnets.filter((m) => (!category || m.category === category) && fuzzyMatchAny([m.title, m.hook, m.subcategory], q));
  }, [magnets, keyword, category, q]);

  const copy = async (text: string, slug: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(slug);
      setTimeout(() => setCopied((s) => (s === slug ? null : s)), 1800);
      toast(done);
    } catch {
      toast(t("La copie n'a pas marché. Réessaie."), { error: true });
    }
  };
  const open = (m: LeadMagnetSummary) => router.push(`/ressources/${m.slug}`);
  const [hold, menu] = useHoldMenu<LeadMagnetSummary>((m) => ({
    title: m.title,
    actions: [
      { label: "Copier le lien", icon: Copy, run: () => copy(dmLinks[m.slug], m.slug, t("Lien copié")) },
      { label: "Copier le numéro", icon: Hash, run: () => copy(m.keyword, m.slug, t("Numéro copié")) },
      { label: "Lire le guide", icon: BookOpen, run: () => open(m) },
    ],
  }));

  return (
    <section>
      <label className="ep-searchbar">
        <Search size={19} aria-hidden />
        <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} placeholder={t("Numéro ou sujet")} aria-label={t("Chercher un guide")} autoComplete="off" />
      </label>
      <div className="ep-chips" style={{ marginTop: 12 }}>
        <button type="button" className="ep-chip" aria-pressed={!category} onClick={() => { setCategory(null); setShown(PAGE); }}>{t("Tout")}</button>
        {categories.map((c) => (
          <button key={c} type="button" className="ep-chip" aria-pressed={category === c} onClick={() => { setCategory(category === c ? null : c); setShown(PAGE); }}>{t(c)}</button>
        ))}
      </div>

      <div className="ep-group ep-guides">
        {found.slice(0, shown).map((m) => (
          <div key={m.slug} className="ep-client-row" {...hold(m)}>
            <button type="button" className="ep-group-row" onClick={() => open(m)}>
              <b className="ep-guide-num">{m.keyword}</b>
              <span className="ep-group-text"><strong>{m.title}</strong><small>{t(FORMAT[m.format])}, {m.readTime}</small></span>
            </button>
            <button type="button" className="ep-round-btn" aria-label={`${t("Copier le lien")} ${m.keyword}`} onClick={() => copy(dmLinks[m.slug], m.slug, t("Lien copié"))}>
              {copied === m.slug ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
            </button>
          </div>
        ))}
        {found.length === 0 && <p className="ep-group-empty">{keyword ? `${t("Aucun guide avec le numéro")} ${keyword}.` : t("Rien pour ce mot. Essaie avec un autre.")}</p>}
      </div>
      {found.length > shown && <button type="button" className="ep-pill-btn" style={{ margin: "16px auto 0", display: "flex" }} onClick={() => setShown((n) => n + PAGE)}>{t("Voir plus")}</button>}
      {menu}
    </section>
  );
}
