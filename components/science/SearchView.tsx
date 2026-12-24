"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { Search, ExternalLink, Plus, X } from "lucide-react";
import type { PubMedSummary } from "@/lib/pubmed";
import { SCIENCE_TOPICS, ARTICLE_TYPE_LABELS, guessArticleType, type ScienceArticleType } from "@/utils/science-types";
import type { ImportArticleInput } from "@/app/dashboard/client/science/actions";

const inputCls =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/60 transition-colors";

// Suggestions cliquables — PubMed n'indexe qu'en anglais, la plupart des
// clients ne savent pas quel terme medical taper. Mappe des sujets courants
// en francais vers une requete anglaise qui marche bien.
const QUICK_TOPICS: { label: string; query: string }[] = [
  { label: "Créatine", query: "creatine supplementation muscle strength" },
  { label: "Protéines & prise de muscle", query: "protein intake muscle hypertrophy" },
  { label: "Perte de gras", query: "fat loss caloric deficit resistance training" },
  { label: "Sommeil & récupération", query: "sleep recovery athletic performance" },
  { label: "Jeûne intermittent", query: "intermittent fasting body composition" },
  { label: "Cardio & santé", query: "cardiovascular exercise health outcomes" },
  { label: "Stress & cortisol", query: "cortisol stress exercise" },
  { label: "Cycle féminin & entraînement", query: "menstrual cycle resistance training performance" },
];

function formatDate(d: string | null): string {
  if (!d) return "";
  try {
    return new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return d;
  }
}

function ImportForm({ result, onImport, onCancel }: {
  result: PubMedSummary;
  onImport: (input: ImportArticleInput) => Promise<void>;
  onCancel: () => void;
}) {
  const tr = useT();
  const [topic, setTopic] = useState<string>(SCIENCE_TOPICS[0]);
  const [articleType, setArticleType] = useState<ScienceArticleType>(guessArticleType(result.title));
  const [titleFr, setTitleFr] = useState("");
  const [summaryFr, setSummaryFr] = useState("");
  const [asActualite, setAsActualite] = useState(true);
  const [saving, setSaving] = useState(false);

  const canImport = titleFr.trim().length > 0 && summaryFr.trim().length > 0;

  return (
    <div className="bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg p-3 mt-2 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label={tr("Thématique")} className={inputCls}>
          {SCIENCE_TOPICS.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </Select>
        <Select value={articleType} onChange={(e) => setArticleType(e.target.value as ScienceArticleType)} aria-label={tr("Type d'article")} className={inputCls}>
          {Object.entries(ARTICLE_TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </Select>
      </div>
      <input
        value={titleFr}
        onChange={(e) => setTitleFr(e.target.value)}
        placeholder={tr("Titre en français (obligatoire, c'est ce que le client verra en premier)")} aria-label={tr("Titre en français (obligatoire, c'est ce que le client verra en premier)")}
        className={inputCls}
      />
      <textarea
        value={summaryFr}
        onChange={(e) => setSummaryFr(e.target.value)}
        rows={2}
        placeholder={tr("Résumé en langage simple, à quoi ça sert concrètement (obligatoire)…")} aria-label={tr("Résumé en langage simple, à quoi ça sert concrètement (obligatoire)…")}
        className={`${inputCls} resize-none`}
      />
      <label className="flex items-center gap-2 text-[11px] text-(--ep-muted)">
        <input type="checkbox" checked={asActualite} onChange={(e) => setAsActualite(e.target.checked)} />
        {tr("Afficher aussi dans Actualité")}
      </label>
      <div className="flex gap-2">
        <button
          onClick={async () => {
            setSaving(true);
            await onImport({
              pmid: result.pmid,
              doi: result.doi,
              title: result.title,
              titleFr,
              authors: result.authors,
              journal: result.journal,
              pubDate: result.pubDate,
              url: result.url,
              pmcId: result.pmcId,
              topic,
              articleType,
              summaryFr,
              asActualite,
            });
            setSaving(false);
          }}
          disabled={saving || !canImport}
          title={canImport ? undefined : tr("Le titre FR et le résumé sont obligatoires")} aria-label={canImport ? undefined : tr("Le titre FR et le résumé sont obligatoires")}
          className="flex-1 py-2 text-xs font-semibold uppercase tracking-widest bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) rounded-lg transition-colors"
        >
          {saving ? tr("Ajout…") : tr("Confirmer l'ajout")}
        </button>
        <button onClick={onCancel} aria-label={tr("Annuler")} className="px-3 py-2 text-xs font-semibold uppercase tracking-widest border border-(--ep-line)/40 text-(--ep-muted) hover:text-(--ep-ink)/80 rounded-lg transition-colors">
          <X size={14} />
        </button>
      </div>
    </div>
  );
}

function ResultCard({ result, isCoach, importArticle }: {
  result: PubMedSummary;
  isCoach: boolean;
  importArticle?: (input: ImportArticleInput) => Promise<{ error?: string }>;
}) {
  const tr = useT();
  const [showImport, setShowImport] = useState(false);
  const [imported, setImported] = useState(false);

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl px-4 py-3.5">
      <p className="text-sm font-semibold text-(--ep-strong) leading-snug">{result.title}</p>
      <p className="text-[11px] text-(--ep-muted) mt-1">{result.authors}</p>
      <p className="text-[11px] text-(--ep-muted)">
        {result.journal}{result.pubDate ? ` · ${formatDate(result.pubDate)}` : ""}
      </p>
      <div className="flex items-center gap-3 mt-2">
        <a
          href={result.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi) transition-colors"
        >
          <ExternalLink size={11} />{" "}{tr("Voir sur PubMed")}
        </a>
        {isCoach && importArticle && !imported && (
          <button
            onClick={() => setShowImport((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors ml-auto"
          >
            <Plus size={11} />{" "}{tr("Ajouter à la biblio")}
          </button>
        )}
        {imported && <span className="ml-auto text-[11px] font-semibold text-green-400">{tr("Ajouté ✓")}</span>}
      </div>
      {showImport && importArticle && (
        <ImportForm
          result={result}
          onCancel={() => setShowImport(false)}
          onImport={async (input) => {
            const res = await importArticle(input);
            if (!res.error) {
              setImported(true);
              setShowImport(false);
            }
          }}
        />
      )}
    </div>
  );
}

export default function SearchView({ isCoach, importArticle }: {
  isCoach: boolean;
  importArticle?: (input: ImportArticleInput) => Promise<{ error?: string }>;
}) {
  const tr = useT();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PubMedSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  async function handleSearch(explicitQuery?: string) {
    const q = explicitQuery ?? query;
    if (!q.trim() || loading) return;
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const res = await fetch(`/api/science/search?q=${encodeURIComponent(q.trim())}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Erreur lors de la recherche.");
        setResults([]);
      } else {
        setResults(json.results ?? []);
      }
    } catch {
      setError("Erreur lors de la recherche.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-muted)" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder={tr("Ex. creatine supplementation muscle hypertrophy…")} aria-label={tr("Rechercher un article scientifique")}
            className={`${inputCls} pl-9`}
          />
        </div>
        <button
          onClick={() => handleSearch()}
          disabled={!query.trim() || loading}
          className="px-4 py-2 text-xs font-semibold uppercase tracking-widest bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-40 text-(--ep-on-accent) rounded-lg transition-colors flex-shrink-0"
        >
          {loading ? "…" : tr("Rechercher")}
        </button>
      </div>
      <p className="text-[11px] text-(--ep-muted)">
        {tr("Recherche directement sur PubMed (NCBI) en anglais, la base de référence des publications scientifiques en santé. Consulte la source pour te faire ta propre opinion.")}
      </p>

      {!searched && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-2">
            {tr("Pas d'idée de recherche ? Sujets courants (déjà traduits pour PubMed) :")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TOPICS.map((t) => (
              <button
                key={t.label}
                onClick={() => {
                  setQuery(t.query);
                  handleSearch(t.query);
                }}
                className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-(--ep-s2) border border-(--ep-line)/25 text-(--ep-ink)/60 hover:border-(--ep-accent)/50 hover:text-(--ep-strong) transition-colors"
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && <p className="text-xs text-red-400">{tr(error)}</p>}

      <div className="space-y-2">
        {results.map((r) => (
          <ResultCard key={r.pmid} result={r} isCoach={isCoach} importArticle={importArticle} />
        ))}
        {searched && !loading && results.length === 0 && !error && (
          <p className="text-xs text-(--ep-muted) italic text-center py-10">{tr("Aucun résultat pour cette recherche.")}</p>
        )}
      </div>
    </div>
  );
}
