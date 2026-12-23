"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Search, X, ChevronRight, Clock, BookOpen, ListChecks, HelpCircle, LayoutGrid, SlidersHorizontal, Hash, Copy, Check, type LucideIcon } from "lucide-react";
import { normalizeKeyword } from "@/lib/lead-magnet-keyword";
import { splitForNewcomers } from "@/lib/starter-guides";
import type { LeadMagnetSummary, LeadMagnetFormat } from "@/lib/lead-magnets";
import { RESOURCE_CATEGORIES, RESOURCE_SUBCATEGORIES, type ResourceCategory } from "@/lib/resource-categories";
import { getMagnetIcon } from "@/components/ressources/lead-magnet-icons";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";

const FORMAT_LABELS: Record<LeadMagnetFormat, { label: string; icon: typeof BookOpen }> = {
  guide: { label: "Guide", icon: BookOpen },
  checklist: { label: "Checklist", icon: ListChecks },
  quiz: { label: "Quiz", icon: HelpCircle },
};

const RECENT_SEARCHES_KEY = "ep-lead-magnets-recent-searches";
const LAST_CATEGORY_KEY = "ep-lead-magnets-last-category";
const MAX_RECENT_SEARCHES = 5;
const PAGE_SIZE = 24;

function readRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term: string) {
  try {
    const trimmed = term.trim();
    if (trimmed.length < 2) return;
    const current = readRecentSearches().filter((s) => s.toLowerCase() !== trimmed.toLowerCase());
    const next = [trimmed, ...current].slice(0, MAX_RECENT_SEARCHES);
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // stockage indisponible, tant pis
  }
}

// Retour direct 2026-09-10 : "le lien du leadmagnet pret a copier coller en
// petit sur chaque leadmagnet pour faciliter le partage" — le CTA existant
// (cliquer la carte) ouvre la page, mais partager ce lien précis à un
// prospect (DM Insta, SMS...) obligeait jusqu'ici à ouvrir la page puis
// copier l'URL depuis la barre d'adresse. Bouton dédié, coach only (même
// logique que showKeyword) : un lead qui parcourt les ressources n'a aucune
// raison de voir "copier le lien", il est déjà dessus.
function CopyLinkButton({ url }: { url: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          // Presse-papiers indisponible (permission refusée, contexte non
          // sécurisé) : le lien reste visible/sélectionnable à la main juste
          // à côté, donc rien de bloquant.
        }
      }}
      title={t("Copier le lien de cette ressource")}
      style={{
        display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700,
        color: copied ? "var(--ep-ok)" : "var(--ep-muted)",
        background: "none", border: "none", padding: 0, cursor: "pointer",
        fontFamily: "inherit",
      }}
    >
      {copied ? <Check size={9} /> : <Copy size={9} />}
      <span style={{ maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {copied ? t("Lien copié") : url.replace(/^https?:\/\//, "")}
      </span>
    </button>
  );
}

// Carte partagée entre la grille normale et le résultat direct par code
// (voir keywordMatch plus bas) — même rendu, un seul endroit à maintenir.
// Icon/FormatIcon résolus par l'appelant (pas ici) : sélectionner un
// composant à l'intérieur du corps d'un composant nommé fait perdre son
// état à chaque rendu (react-hooks/static-components) — même contournement
// déjà en place pour Header dans LeadMagnetLanding.tsx.
function MagnetCard({
  magnet,
  Icon,
  FormatIcon,
  formatLabel,
  spotlight = false,
  showKeyword = false,
  showCopyLink = false,
}: {
  magnet: LeadMagnetSummary;
  Icon: LucideIcon;
  FormatIcon: LucideIcon;
  formatLabel: string;
  spotlight?: boolean;
  showKeyword?: boolean;
  showCopyLink?: boolean;
}) {
  const t = useT();
  return (
    <Link
      href={`/ressources/${magnet.slug}`}
      className="group"
      style={{
        display: "flex", flexDirection: "column", gap: 10, padding: 16, borderRadius: 14,
        background: "var(--ep-s1)",
        border: `1px solid ${spotlight ? "rgba(var(--ep-accent-rgb),0.5)" : "rgba(var(--ep-line-rgb),0.25)"}`,
        boxShadow: spotlight ? "0 0 0 1px rgba(var(--ep-accent-rgb),0.15), 0 8px 24px rgba(var(--ep-accent-rgb),0.12)" : undefined,
        textDecoration: "none",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div
          style={{
            width: 34, height: 34, borderRadius: 10, flexShrink: 0,
            background: "rgba(var(--ep-ink-rgb),0.06)", display: "flex", alignItems: "center", justifyContent: "center",
          }}
        >
          <Icon size={16} style={{ color: "var(--ep-accent)" }} strokeWidth={1.8} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {/* Réservé aux coachs : c'est un outil d'organisation interne
              (référencer un lead magnet précis dans un reel), pas une
              information utile pour un client ou un lead. */}
          {showKeyword && (
            <span
              style={{
                display: "flex", alignItems: "center", gap: 3, fontSize: 11, fontWeight: 800,
                letterSpacing: "0.04em", color: "var(--ep-muted)", fontVariantNumeric: "tabular-nums",
              }}
              title={t("Code à utiliser dans un reel pour renvoyer directement ici")}
            >
              <Hash size={9} />{magnet.keyword}
            </span>
          )}
          <span
            style={{
              display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 800,
              letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ep-muted)",
            }}
          >
            <FormatIcon size={10} /> {formatLabel}
          </span>
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <p style={{ fontSize: 15, fontWeight: 800, color: "var(--ep-ink)", lineHeight: 1.35, margin: "0 0 4px" }}>
          {magnet.title}
        </p>
        <p style={{ fontSize: 13, color: "var(--ep-muted)", lineHeight: 1.5, margin: 0 }}>{magnet.hook}</p>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--ep-muted)" }}>
          <Clock size={10} /> {magnet.readTime}
        </span>
        <ChevronRight size={14} className="text-(--ep-muted) group-hover:text-(--ep-accent) transition-colors" />
      </div>
      {showCopyLink && (
        <div style={{ borderTop: "1px solid rgba(var(--ep-line-rgb),0.15)", paddingTop: 8, marginTop: -2 }}>
          <CopyLinkButton url={`${process.env.NEXT_PUBLIC_APP_URL ?? "https://ep-coaching.vercel.app"}/ressources/${magnet.slug}`} />
        </div>
      )}
    </Link>
  );
}

// Recherche/filtre par catégorie, sous-catégorie et format, pensée pour
// grossir jusqu'à plusieurs centaines d'entrées sans devenir illisible : le
// filtre par catégorie réduit d'abord le champ, les sous-catégories
// n'apparaissent que pour la catégorie choisie (pas de mur de 40 chips
// d'un coup), et la recherche texte reste une couche par dessus, pas la
// seule porte d'entrée. Tout tourne côté client (le tableau complet est
// déjà chargé) : à l'échelle visée (jusqu'à ~1000 lead magnets), filtrer un
// tableau en mémoire reste de l'ordre de la milliseconde, pas besoin d'un
// aller retour serveur par frappe.
export default function LeadMagnetsExplorer({
  magnets,
  isCoach = false,
  initialQuery = "",
  afterStarters,
}: {
  magnets: LeadMagnetSummary[];
  // Préremplit la recherche depuis un lien de campagne (/ressources?guide=xxx,
  // voir lib/guide-keywords.ts) : auparavant reçu par PublicRessourcesClient
  // mais jamais transmis jusqu'ici, donc sans effet réel.
  initialQuery?: string;
  // Affiche les codes et les liens à copier sur les cartes. La recherche par
  // numéro, elle, marche pour tout le monde : les reels disent « commente 798 »,
  // et taper ce numéro ici doit mener au guide (23/12/2026).
  isCoach?: boolean;
  /** Inséré entre les guides pour débuter et le reste de la liste. */
  afterStarters?: ReactNode;
}) {
  const t = useT();
  const [search, setSearch] = useState(initialQuery);
  const [category, setCategory] = useState<ResourceCategory | null>(null);
  const [subcategory, setSubcategory] = useState<string | null>(null);
  const [format, setFormat] = useState<LeadMagnetFormat | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // localStorage n'existe pas côté serveur : lire ces valeurs pendant le
  // rendu (même via un initialiseur "lazy") produirait un mismatch
  // d'hydratation (le HTML serveur ne peut pas connaître ce que ce
  // navigateur a stocké) — même compromis assumé ailleurs dans l'appli
  // (PermissionsCard, DashboardNav, LeadMagnetLanding).
  useEffect(() => {
    setRecentSearches(readRecentSearches());
    try {
      const lastCategory = localStorage.getItem(LAST_CATEGORY_KEY);
      if (lastCategory && (RESOURCE_CATEGORIES as readonly string[]).includes(lastCategory)) {
        setCategory(lastCategory as ResourceCategory);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      if (category) localStorage.setItem(LAST_CATEGORY_KEY, category);
      else localStorage.removeItem(LAST_CATEGORY_KEY);
    } catch {
      // ignore
    }
  }, [category]);

  // Une catégorie n'apparaît comme filtre que si elle contient déjà du
  // contenu — évite d'afficher des chips vides pendant que la production
  // continue de démarrer sur certains thèmes.
  const categoriesWithContent = useMemo(() => {
    const present = new Set(magnets.map((m) => m.category));
    return RESOURCE_CATEGORIES.filter((c) => present.has(c));
  }, [magnets]);

  const subcategoriesForCurrent = useMemo(() => {
    if (!category) return [];
    const present = new Set(magnets.filter((m) => m.category === category).map((m) => m.subcategory));
    return RESOURCE_SUBCATEGORIES[category].filter((sc) => present.has(sc));
  }, [magnets, category]);

  // Un CTA de reel dit "tape 076 dans la recherche" : une saisie purement
  // numérique doit renvoyer directement CE lead magnet, sans être affectée
  // par les filtres catégorie/sous-catégorie/format actifs par ailleurs
  // (l'utilisateur qui tape un code connaît déjà exactement ce qu'il
  // cherche, les filtres n'ont plus lieu d'être à ce moment précis).
  const keywordMatch = useMemo(() => {
    const kw = normalizeKeyword(search);
    if (!kw) return null;
    return magnets.find((m) => m.keyword === kw) ?? null;
  }, [magnets, search]);

  const filtered = useMemo(() => {
    if (keywordMatch) return [keywordMatch];
    // Retour direct 2026-09-10 ("ameliore et optimise la recherche des
    // leadmagnet") : deux vrais trous de recall a l'echelle de ~1000
    // entrees. (1) Pas de pliage d'accents : chercher "proteine" (saisie
    // sans accent, tres frequent au clavier telephone) ne matchait jamais
    // "protéine" dans le titre. (2) Un seul gros sous-texte exact : chercher
    // "perte poids" ne matchait pas un titre "Comment perdre du poids
    // durablement" (les mots ne se suivent pas dans cet ordre).
    // Passé sur `fuzzyMatchAny` (lib/fuzzy-search.ts, 2026-09-17) plutôt que
    // la sous-chaîne exacte maison ci-dessus : même comportement pour une
    // saisie correcte (le fuzzy-match essaie d'abord la sous-chaîne exacte),
    // mais tolère en plus une vraie faute de frappe ("musculaton",
    // "proteinne") — déjà utilisé par la recherche du Studio créatif
    // (IdeationScripts.tsx) mais jamais backporté sur cette page publique,
    // la plus visitée du site.
    return magnets.filter((m) => {
      if (category && m.category !== category) return false;
      if (subcategory && m.subcategory !== subcategory) return false;
      if (format && m.format !== format) return false;
      return fuzzyMatchAny([m.title, m.hook, m.subcategory], search);
    });
  }, [magnets, search, category, subcategory, format, keywordMatch]);

  function runSearch(term: string) {
    setSearch(term);
    setVisibleCount(PAGE_SIZE);
    if (term.trim()) saveRecentSearch(term);
    setRecentSearches(readRecentSearches());
  }

  function selectCategory(next: ResourceCategory | null) {
    setCategory(next);
    setSubcategory(null);
    setVisibleCount(PAGE_SIZE);
  }

  const activeFilterCount = (category ? 1 : 0) + (subcategory ? 1 : 0) + (format ? 1 : 0);
  // Liste d'accueil (rien de cherché, rien de filtré) : les guides pour débuter
  // d'abord. Un coach garde l'ordre par date, il vient y chercher ses nouveautés.
  const newcomers = useMemo(() => (isCoach ? null : splitForNewcomers(magnets)), [magnets, isCoach]);
  const home = newcomers && newcomers.starters.length > 0 && !search.trim() && activeFilterCount === 0 ? newcomers : null;
  const listed = home ? home.others : filtered;
  const visible = listed.slice(0, visibleCount);
  const gridStyle = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 };
  const renderCard = (m: LeadMagnetSummary) => {
    const fmt = FORMAT_LABELS[m.format];
    return (
      <MagnetCard
        key={m.slug}
        magnet={m}
        Icon={getMagnetIcon(m.icon)}
        FormatIcon={fmt.icon}
        formatLabel={fmt.label}
        spotlight={!!keywordMatch}
        showKeyword={isCoach}
        showCopyLink={isCoach}
      />
    );
  };

  return (
    <section style={{ marginBottom: 32 }}>
      <div className="flex items-center justify-between mb-1">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{t("Gratuit, sans compte")}</p>
        {magnets.length > 0 && (
          <span className="text-[11px] font-semibold text-(--ep-muted)">{magnets.length}{" "}{t("ressources")}</span>
        )}
      </div>
      <h2 style={{ fontSize: 18, fontWeight: 900, color: "var(--ep-ink)", margin: "0 0 14px" }}>
        {t("Guides, checklists et quiz")}
      </h2>

      {/* Recherche */}
      <div className="relative mb-3">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-muted)" strokeWidth={1.8} />
        <input
          value={search}
          onChange={(e) => runSearch(e.target.value)}
          placeholder={isCoach ? t("Rechercher, ou taper un code (076)...") : t("Un sujet, ou le numéro du reel")}
          aria-label={t("Rechercher")}
          className="w-full bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl pl-10 pr-9 py-2.5 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/40"
        />
        {search && (
          <button
            onClick={() => runSearch("")}
            aria-label={t("Effacer la recherche")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-(--ep-muted) hover:text-(--ep-ink)/60 transition-colors"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Recherches récentes, visibles seulement champ vide */}
      {!search && recentSearches.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap mb-3">
          <span className="text-[11px] text-(--ep-muted) mr-0.5">{t("Récent :")}</span>
          {recentSearches.map((term) => (
            <button
              key={term}
              onClick={() => runSearch(term)}
              className="text-[11px] text-(--ep-muted) hover:text-(--ep-ink)/80 bg-(--ep-s1) border border-(--ep-line)/20 rounded-full px-2.5 py-1 transition-colors"
            >
              {term}
            </button>
          ))}
        </div>
      )}

      {/* Catégories */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 mb-2" style={{ WebkitOverflowScrolling: "touch" }}>
        <button
          onClick={() => selectCategory(null)}
          className="flex-shrink-0 min-h-[44px] text-[13px] font-bold px-4 rounded-full transition-colors"
          style={{
            background: category === null ? "var(--ep-accent)" : "var(--ep-s1)",
            border: `1px solid ${category === null ? "var(--ep-accent)" : "rgba(var(--ep-line-rgb),0.25)"}`,
            color: category === null ? "var(--ep-on-accent)" : "var(--ep-muted)",
          }}
        >
          {t("Tout")}
        </button>
        {categoriesWithContent.map((c) => (
          <button
            key={c}
            onClick={() => selectCategory(c)}
            className="flex-shrink-0 min-h-[44px] text-[13px] font-bold px-4 rounded-full transition-colors"
            style={{
              background: category === c ? "var(--ep-accent)" : "var(--ep-s1)",
              border: `1px solid ${category === c ? "var(--ep-accent)" : "rgba(var(--ep-line-rgb),0.25)"}`,
              color: category === c ? "var(--ep-on-accent)" : "var(--ep-muted)",
            }}
          >
            {c}
          </button>
        ))}
        <button
          onClick={() => setFiltersOpen((v) => !v)}
          className="flex-shrink-0 flex items-center gap-1 min-h-[44px] text-[13px] font-bold px-4 rounded-full transition-colors"
          style={{
            background: filtersOpen || format ? "rgba(var(--ep-accent-rgb),0.12)" : "var(--ep-s1)",
            border: `1px solid ${filtersOpen || format ? "rgba(var(--ep-accent-rgb),0.4)" : "rgba(var(--ep-line-rgb),0.25)"}`,
            color: filtersOpen || format ? "var(--ep-accent)" : "var(--ep-muted)",
          }}
        >
          <SlidersHorizontal size={11} />{" "}{t("Format")}
        </button>
      </div>

      {/* Sous-catégories, seulement si une catégorie qui en a est choisie */}
      {subcategoriesForCurrent.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 mb-2" style={{ WebkitOverflowScrolling: "touch" }}>
          <button
            onClick={() => setSubcategory(null)}
            className="flex-shrink-0 min-h-[44px] text-[13px] px-3.5 rounded-full transition-colors"
            style={{
              background: subcategory === null ? "rgba(var(--ep-accent-rgb),0.15)" : "transparent",
              border: "1px solid rgba(var(--ep-line-rgb),0.2)",
              color: subcategory === null ? "var(--ep-accent)" : "var(--ep-muted)",
            }}
          >
            {t("Tous les sous-thèmes")}
          </button>
          {subcategoriesForCurrent.map((sc) => (
            <button
              key={sc}
              onClick={() => setSubcategory(sc === subcategory ? null : sc)}
              className="flex-shrink-0 min-h-[44px] text-[13px] px-3.5 rounded-full transition-colors"
              style={{
                background: subcategory === sc ? "rgba(var(--ep-accent-rgb),0.15)" : "transparent",
                border: "1px solid rgba(var(--ep-line-rgb),0.2)",
                color: subcategory === sc ? "var(--ep-accent)" : "var(--ep-muted)",
              }}
            >
              {sc}
            </button>
          ))}
        </div>
      )}

      {/* Filtre format, replié par défaut */}
      {filtersOpen && (
        <div className="flex items-center gap-1.5 mb-3">
          {(Object.keys(FORMAT_LABELS) as LeadMagnetFormat[]).map((f) => {
            const { label, icon: Icon } = FORMAT_LABELS[f];
            const active = format === f;
            return (
              <button
                key={f}
                onClick={() => setFormat(active ? null : f)}
                className="flex items-center gap-1.5 min-h-[44px] text-[13px] font-semibold px-4 rounded-lg transition-colors"
                style={{
                  background: active ? "rgba(var(--ep-accent-rgb),0.12)" : "var(--ep-s1)",
                  border: `1px solid ${active ? "rgba(var(--ep-accent-rgb),0.4)" : "rgba(var(--ep-line-rgb),0.2)"}`,
                  color: active ? "var(--ep-accent)" : "var(--ep-muted)",
                }}
              >
                <Icon size={12} /> {label}
              </button>
            );
          })}
        </div>
      )}

      {activeFilterCount > 0 && (
        <button
          onClick={() => {
            selectCategory(null);
            setFormat(null);
          }}
          className="text-[11px] text-(--ep-muted) hover:text-(--ep-ink)/60 underline mb-3 inline-block"
        >
          {t("Réinitialiser les filtres")}
        </button>
      )}

      {/* Résultats */}
      {filtered.length === 0 ? (
        <div className="bg-(--ep-s1) border border-dashed border-(--ep-line)/25 rounded-xl py-14 text-center">
          <LayoutGrid size={24} className="text-(--ep-ink)/15 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-(--ep-muted)">
            {normalizeKeyword(search)
              ? `${t("Aucun guide avec le numéro")} ${normalizeKeyword(search)}. ${t("Vérifie le numéro dans la vidéo.")}`
              : t("Aucune ressource ne correspond à ces critères.")}
          </p>
        </div>
      ) : (
        <>
          {keywordMatch && (
            <p className="text-[11px] text-(--ep-muted) mb-2">
              {t("Guide numéro")}{" "}<span className="text-(--ep-accent) font-bold">{keywordMatch.keyword}</span>
            </p>
          )}
          {home && (
            <>
              <h3 style={{ fontSize: 15, fontWeight: 800, color: "var(--ep-ink)", margin: "12px 0 10px" }}>{t("Pour commencer")}</h3>
              <div style={gridStyle}>{home.starters.map(renderCard)}</div>
              {afterStarters}
              <h3 style={{ fontSize: 15, fontWeight: 800, color: "var(--ep-ink)", margin: "28px 0 10px" }}>{t("Tous les guides")}</h3>
            </>
          )}
          <div style={gridStyle}>{visible.map(renderCard)}</div>

          {visibleCount < listed.length && (
            <button
              onClick={() => setVisibleCount((v) => v + PAGE_SIZE)}
              className="w-full mt-4 text-center text-[11px] font-bold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl py-3 transition-colors"
            >
              {t("Voir plus (")}{listed.length - visibleCount}{" "}{t("de plus)")}
            </button>
          )}
        </>
      )}
    </section>
  );
}
