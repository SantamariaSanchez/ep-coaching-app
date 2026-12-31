"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, ExternalLink, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import Select from "@/components/ui/Select";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useT } from "@/components/i18n/I18nProvider";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { toPubMedQuery } from "@/lib/pubmed-query";
import { safeAction } from "@/lib/safe-action";
import type { PubMedSummary } from "@/lib/pubmed";
import { ARTICLE_TYPE_LABELS, SCIENCE_TOPICS, articleHeadline, guessArticleType, type ScienceArticle, type ScienceArticleType } from "@/utils/science-types";
import { deleteArticle, importArticle, updateArticle } from "@/app/dashboard/coach/science/actions";

// « Études » (coach) : une seule liste, une seule recherche. Ce qu'on tape
// cherche d'abord dans la bibliothèque, puis dans PubMed si on le demande.
// Seul le fondateur ajoute, corrige ou supprime : la liste est commune.

const PAGE = 30;
type Filter = "resume" | "brut" | string;
type Draft = { id: string | null; from: PubMedSummary | null; titleFr: string; summaryFr: string; topic: string; type: ScienceArticleType };

const year = (d: string | null) => d?.slice(0, 4) ?? "";

export default function LibraryView({ articles, canCurate, query = "" }: { articles: ScienceArticle[]; canCurate: boolean; query?: string }) {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [q, setQ] = useState(query);
  const [filter, setFilter] = useState<Filter>("resume");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<ScienceArticle | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [web, setWeb] = useState<{ q: string; state: "load" | "ok" | "error"; rows: PubMedSummary[] } | null>(null);
  const [gone, setGone] = useState<Set<string>>(new Set());

  const list = useMemo(() => articles.filter((a) => !gone.has(a.id)), [articles, gone]);
  const raw = useMemo(() => list.filter((a) => !a.summary_fr).length, [list]);
  const topics = useMemo(() => SCIENCE_TOPICS.filter((x) => list.some((a) => a.topic === x && a.summary_fr)), [list]);
  const found = useMemo(() => {
    const s = q.trim();
    return list.filter((a) => {
      if (filter === "brut" ? !!a.summary_fr : !a.summary_fr) return false;
      if (filter !== "resume" && filter !== "brut" && a.topic !== filter) return false;
      return !s || fuzzyMatchAny([a.title, a.title_fr, a.summary_fr, a.authors, a.topic], s);
    });
  }, [list, q, filter]);

  async function searchWeb() {
    const s = q.trim();
    if (!s) return;
    setWeb({ q: s, state: "load", rows: [] });
    try {
      const res = await fetch(`/api/science/search?q=${encodeURIComponent(toPubMedQuery(s))}`);
      const json = await res.json();
      setWeb({ q: s, state: res.ok ? "ok" : "error", rows: json.results ?? [] });
    } catch {
      setWeb({ q: s, state: "error", rows: [] });
    }
  }

  const edit = (a: ScienceArticle) => {
    setOpen(null);
    setDraft({ id: a.id, from: null, titleFr: a.title_fr ?? "", summaryFr: a.summary_fr ?? "", topic: a.topic, type: a.article_type && a.article_type !== "autre" ? a.article_type : guessArticleType(a.title) });
  };
  const add = (r: PubMedSummary) => setDraft({ id: null, from: r, titleFr: "", summaryFr: "", topic: SCIENCE_TOPICS[0], type: guessArticleType(r.title) });

  async function remove(a: ScienceArticle) {
    if (!(await confirm(t("Supprimer cette étude pour tout le monde ?"), { danger: true, confirmLabel: t("Supprimer") }))) return;
    setOpen(null);
    setGone((g) => new Set(g).add(a.id));
    const res = await safeAction(() => deleteArticle(a.id));
    if (res.error) {
      setGone((g) => { const n = new Set(g); n.delete(a.id); return n; });
      toast(t(res.error), { error: true });
    } else toast(t("Supprimée"));
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    const shared = { titleFr: draft.titleFr, summaryFr: draft.summaryFr, topic: draft.topic, articleType: draft.type };
    const r = draft.from;
    const res = await safeAction(() => r
      ? importArticle({ ...shared, pmid: r.pmid, doi: r.doi, title: r.title, authors: r.authors, journal: r.journal, pubDate: r.pubDate, url: r.url, pmcId: r.pmcId })
      : updateArticle(draft.id ?? "", shared));
    setSaving(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    setDraft(null);
    toast(t(r ? "Ajoutée à tes études" : "Enregistré"));
    router.refresh();
  }

  const [hold, menu] = useHoldMenu<ScienceArticle>((a) => ({
    title: articleHeadline(a),
    actions: [
      { label: t("Ouvrir l'étude"), icon: ExternalLink, run: () => window.open(a.url, "_blank", "noopener") },
      canCurate && { label: t("Modifier"), icon: Pencil, run: () => edit(a) },
      canCurate && { label: t("Supprimer"), icon: Trash2, danger: true, run: () => void remove(a) },
    ],
  }));

  const pick = (f: Filter) => { setFilter(f); setShown(PAGE); };

  return (
    <>
      <div className="ep-searchbar">
        <Search size={19} aria-hidden />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setShown(PAGE); setWeb(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") void searchWeb(); }}
          placeholder={t("Créatine, sommeil, fessiers")}
          aria-label={t("Chercher une étude")}
          enterKeyHint="search"
        />
        {q && <button type="button" onClick={() => { setQ(""); setWeb(null); }} aria-label={t("Effacer")} className="ep-search-clear"><X size={18} aria-hidden /></button>}
      </div>

      <div className="ep-chips">
        <button type="button" className="ep-chip" aria-pressed={filter === "resume"} onClick={() => pick("resume")}>{t("Tout")}</button>
        {topics.map((x) => <button key={x} type="button" className="ep-chip" aria-pressed={filter === x} onClick={() => pick(x)}>{t(x)}</button>)}
        {canCurate && raw > 0 && <button type="button" className="ep-chip" aria-pressed={filter === "brut"} onClick={() => pick("brut")}>{t("Sans résumé")} {raw}</button>}
      </div>

      {q.trim().length > 1 && web?.q !== q.trim() && (
        <div className="ep-group">
          <button type="button" className="ep-group-row" onClick={() => void searchWeb()}>
            <Search size={20} strokeWidth={1.9} className="ep-group-icon" aria-hidden />
            <span className="ep-group-text"><strong>{t("Chercher sur PubMed")}</strong><small>{toPubMedQuery(q)}</small></span>
            <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
          </button>
        </div>
      )}

      {web && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>PubMed</h2></div>
          {web.state === "load" ? <div className="ep-skeleton" style={{ height: 180, borderRadius: 24 }} />
            : web.rows.length === 0 ? <p className="ep-group-empty">{t(web.state === "error" ? "PubMed ne répond pas, réessaie dans un instant." : "Rien trouvé. Essaie avec un seul mot.")}</p>
            : (
              <div className="ep-group">
                {web.rows.map((r) => (
                  <div key={r.pmid} className="ep-group-row">
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="ep-group-text ep-plain-link"><strong>{r.title}</strong><small>{[r.journal, year(r.pubDate)].filter(Boolean).join(" · ")}</small></a>
                    {canCurate && !list.some((a) => a.pmid === r.pmid) && <button type="button" className="ep-round-btn" aria-label={t("Ajouter à mes études")} title={t("Ajouter à mes études")} onClick={() => add(r)}><Plus size={19} aria-hidden /></button>}
                  </div>
                ))}
              </div>
            )}
        </section>
      )}

      {found.length > 0 ? (
        <div className="ep-group">
          {found.slice(0, shown).map((a) => (
            <button key={a.id} type="button" className="ep-group-row" {...hold(a)} onClick={() => setOpen(a)}>
              <span className="ep-group-text">
                <strong className="ep-clamp-2">{articleHeadline(a)}</strong>
                <small>{[t(a.topic), year(a.pub_date)].filter(Boolean).join(" · ")}</small>
              </span>
            </button>
          ))}
        </div>
      ) : !web && <p className="ep-group-empty">{t("Rien dans ta liste avec ces mots.")}</p>}
      {found.length > shown && <button type="button" className="ep-btn-secondary" onClick={() => setShown((n) => n + PAGE)}>{t("Voir la suite")}</button>}

      {menu}

      {open && (
        <Sheet
          label={articleHeadline(open)}
          onClose={() => setOpen(null)}
          footer={<a href={open.url} target="_blank" rel="noopener noreferrer" className="ep-btn-primary">{t("Ouvrir l'étude")}</a>}
        >
          <h2 className="ep-sheet-title" style={{ margin: "0 48px 14px 0" }}>{open.title_fr || t(open.topic)}</h2>
          <div className="ep-stack">
            {open.summary_fr && <p className="ep-read ep-selectable">{open.summary_fr}</p>}
            <dl className="ep-kv">
              {open.article_type && <div><dt>{t("Type")}</dt><dd>{t(ARTICLE_TYPE_LABELS[open.article_type])}</dd></div>}
              {open.journal && <div><dt>{t("Revue")}</dt><dd>{open.journal}</dd></div>}
              {open.pub_date && <div><dt>{t("Année")}</dt><dd>{year(open.pub_date)}</dd></div>}
            </dl>
            <p className="ep-set-note ep-selectable">{open.title}</p>
            {canCurate && <button type="button" className="ep-btn-secondary" onClick={() => edit(open)}>{t(open.summary_fr ? "Modifier" : "Écrire le résumé")}</button>}
          </div>
        </Sheet>
      )}

      {draft && (
        <Sheet
          label={t("Résumé")}
          onClose={() => setDraft(null)}
          footer={<button type="button" className="ep-btn-primary" disabled={saving || !draft.summaryFr.trim()} onClick={() => void save()}>{t(saving ? "Enregistrement…" : "Enregistrer")}</button>}
        >
          <h2 className="ep-sheet-title" style={{ margin: "0 48px 14px 0" }}>{t(draft.from ? "Ajouter cette étude" : "Le résumé")}</h2>
          <div className="ep-form">
            <textarea className="ep-input" rows={5} value={draft.summaryFr} onChange={(e) => setDraft({ ...draft, summaryFr: e.target.value })} placeholder={t("Ce que l'étude a trouvé, en 2 phrases")} aria-label={t("Résumé")} />
            <input className="ep-input" value={draft.titleFr} onChange={(e) => setDraft({ ...draft, titleFr: e.target.value })} placeholder={t("Titre en français")} aria-label={t("Titre en français")} />
            <Select value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value })} aria-label={t("Sujet")} className="ep-input">
              {SCIENCE_TOPICS.map((x) => <option key={x} value={x}>{t(x)}</option>)}
            </Select>
            <Select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as ScienceArticleType })} aria-label={t("Type")} className="ep-input">
              {Object.entries(ARTICLE_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
            </Select>
          </div>
        </Sheet>
      )}
    </>
  );
}
