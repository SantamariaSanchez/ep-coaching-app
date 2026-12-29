"use client";

import dynamic from "next/dynamic";
import { findSurprise } from "@/lib/find-surprise";
import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import type { QuickAnswer } from "@/lib/quick-answers";
import { fuzzyMatch } from "@/lib/fuzzy-search";

const RestGames = dynamic(() => import("@/components/games/RestGames"), { ssr: false });

export interface NavShortcut {
  label: string;
  href: string;
}

interface ClientResult {
  id: string;
  full_name: string | null;
}

interface LibraryResult {
  key: string;
  label: string;
  category: "Aliment" | "Exercice" | "Question" | "Étude" | "Recette";
}

interface Result {
  key: string;
  label: string;
  sub: string;
  href: string;
}

// Item 38 : où renvoyer chaque type de contenu trouvé par /api/library-search
// — mêmes chemins que la nav (voir DashboardNav), pas de page dédiée par
// résultat individuel pour la plupart des bibliothèques (elles ont leur
// propre recherche interne une fois sur place).
function libraryHref(result: LibraryResult, isCoach: boolean): string {
  const base = isCoach ? "/dashboard/coach" : "/dashboard/client";
  switch (result.category) {
    case "Exercice":
      return `${base}/exercises`;
    case "Aliment":
      return isCoach ? "/dashboard/coach/moi/nutrition" : "/dashboard/client/nutrition";
    case "Question":
    case "Étude":
      return `${base}/science?q=${encodeURIComponent(result.label)}`;
    // Les recettes n'ont pas de page dédiée par id (voir components/recipes/
    // RecipesClient.tsx) : ?q= pré-remplit sa propre barre de recherche
    // interne, qui filtre par nom exact et ouvre directement la fiche.
    case "Recette":
      return `${base}/recettes?q=${encodeURIComponent(result.label)}`;
  }
}

// Palette de commande (Cmd/Ctrl+K) : sauter directement à un client ou à
// une page de la nav sans repasser par sidebar > client > onglet à chaque
// fois — idée #5 du chantier. Rendue une seule fois dans DashboardNav
// (montée globalement), ouverte/fermée au clavier plutôt que par un
// déclencheur visible pour rester discrète tant qu'on ne s'en sert pas.
export default function CommandPalette({
  navItems,
  isCoach,
}: {
  navItems: NavShortcut[];
  isCoach: boolean;
}) {
  const tr = useT();
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [clients, setClients] = useState<ClientResult[] | null>(null);
  const [loadingClients, setLoadingClients] = useState(false);
  const [libraryResults, setLibraryResults] = useState<LibraryResult[]>([]);
  const [answers, setAnswers] = useState<QuickAnswer[] | null>(null);
  const [noteResults, setNoteResults] = useState<{ id: string; title: string; excerpt: string }[]>([]);
  const [contentResults, setContentResults] = useState<{ id: string; label: string; kind: "script" | "idee" }[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Ouvre la palette et réinitialise son état — centralisé ici plutôt que
  // répété dans chaque déclencheur (raccourci clavier, bouton visible
  // desktop, bouton flottant mobile) et plutôt que dans un effet réagissant
  // à `open` : la remise à zéro est une conséquence directe du clic/de la
  // touche qui ouvre, pas une synchronisation avec un système externe.
  function openPalette() {
    setOpen(true);
    setQuery("");
    setActiveIndex(0);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => {
          if (v) return false;
          openPalette();
          return true;
        });
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    // Déclenchement externe (bouton "Rechercher" desktop, bouton flottant
    // mobile — voir DashboardNav) : Ctrl/Cmd+K n'existe pas au toucher, donc
    // sans ce second point d'entrée toute la recherche restait invisible et
    // inutilisable sur téléphone, le seul raccourci clavier ne suffisant que
    // sur desktop.
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("ep:open-search", openPalette);
    // Raccourci d'icône « Rechercher » (/go/recherche → ?recherche=1).
    const fromShortcut = new URLSearchParams(window.location.search).get("recherche") === "1";
    const t = fromShortcut ? setTimeout(() => window.dispatchEvent(new Event("ep:open-search")), 300) : null;
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("ep:open-search", openPalette);
      if (t) clearTimeout(t);
    };
  }, []);

  // Les clients ne sont chargés qu'une fois, à la première ouverture (pas à
  // chaque montage de la nav) : pas besoin d'alourdir chaque page pour une
  // fonctionnalité qu'on n'utilise pas forcément à chaque visite. Le
  // chargement lui-même reste dans un effet (legitime : c'est une
  // synchronisation avec l'API externe /api/coach/clients-search), la remise
  // à zéro de l'input est passée à openPalette() ci-dessus.
  useEffect(() => {
    if (!open) return;
    if (isCoach && clients === null && !loadingClients) {
      // Le flag doit passer à true avant l'appel réseau, pas dans son .then :
      // c'est justement lui qui empêche un second fetch de partir si l'effet
      // se rejoue (StrictMode, changement d'une autre dépendance) avant que
      // la première réponse n'arrive.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoadingClients(true);
      fetch("/api/coach/clients-search")
        .then((r) => r.json())
        .then((d) => setClients(d.clients ?? []))
        .catch(() => setClients([]))
        .finally(() => setLoadingClients(false));
    }
  }, [open, isCoach, clients, loadingClients]);

  // Réponses rapides (2026-09-30) : chargées une fois à la première
  // ouverture, filtrées ensuite au clavier sans réseau.
  useEffect(() => {
    if (!open || answers !== null) return;
    fetch("/api/quick-answers")
      .then((r) => r.json())
      .then((d) => setAnswers(d.answers ?? []))
      .catch(() => setAnswers([]));
  }, [open, answers]);

  // Item 38 : recherche dans les bibliothèques de contenu (aliments,
  // exercices, salles, science) — débattue à 250ms pour ne pas taper
  // l'API à chaque frappe, coupée en dessous de 2 caractères comme côté
  // serveur (voir /api/library-search).
  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    // En dessous de 2 caractères, aucun fetch : le rendu ignore de toute
    // façon libraryResults dans ce cas (voir plus bas), pas besoin de le
    // vider ici via un setState synchrone dans l'effet.
    if (q.length < 2) return;
    const t = setTimeout(() => {
      fetch(`/api/library-search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => setLibraryResults(d.results ?? []))
        .catch(() => setLibraryResults([]));
      fetch(`/api/notes/search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => setNoteResults(d.results ?? []))
        .catch(() => setNoteResults([]));
      // Scripts du Studio (coach uniquement).
      if (isCoach) {
        fetch(`/api/coach/content-search?q=${encodeURIComponent(q)}`)
          .then((r) => r.json())
          .then((d) => setContentResults(d.results ?? []))
          .catch(() => setContentResults([]));
      }
    }, 250);
    return () => clearTimeout(t);
  }, [open, query, isCoach]);

  if (playing) return <RestGames onClose={() => setPlaying(false)} />;
  if (!open) return null;

  const q = query.trim().toLowerCase();
  // Retour direct 2026-09-16 : tolère une faute de frappe/lettre manquante
  // (voir lib/fuzzy-search.ts), pas seulement une sous-chaîne exacte.
  const matchedClients: ClientResult[] =
    q && clients ? clients.filter((c) => c.full_name && fuzzyMatch(c.full_name, q)).slice(0, 6) : [];
  const matchedNav = q
    ? navItems.filter((n) => fuzzyMatch(n.label, q)).slice(0, 6)
    : navItems.slice(0, 8);
  // En dessous de 2 caractères, on ignore ce qui reste éventuellement de la
  // dernière recherche (voir l'effet ci-dessus) plutôt que de le vider via
  // un setState synchrone dans l'effet.
  const shownLibraryResults = q.length >= 2 ? libraryResults : [];

  // Réponse rapide : un mot-clé qui commence par ce qui est tapé (poids,
  // calories, leads...). Sans saisie, les 2 premières (poids, calories).
  const shownAnswers = (answers ?? []).filter((a) =>
    q ? a.keywords.some((k) => k.startsWith(q) || q.split(/\s+/).some((w) => w.length >= 3 && k.startsWith(w))) : false
  ).slice(0, 3);

  // « jeu » tapé en entier : la salle de jeux s'ouvre (lib/surprises.ts).
  const wantsGame = /^(jeux?|games?|play)$/.test(q);
  const results: Result[] = [
    ...(wantsGame ? [{ key: "salle-de-jeux", label: tr("La salle de jeux"), sub: "???", href: "" }] : []),
    ...matchedClients.map((c) => ({
      key: `c-${c.id}`,
      label: c.full_name ?? tr("Sans nom"),
      sub: "Client",
      href: `/dashboard/coach/clients/${c.id}`,
    })),
    ...(q.length >= 2 ? noteResults : []).map((n) => ({
      key: `note-${n.id}`,
      label: n.title,
      sub: "Note",
      href: `${isCoach ? "/dashboard/coach" : "/dashboard/client"}/notes?note=${n.id}`,
    })),
    // Ouvre Studio directement sur le bon onglet, le contenu mis en avant.
    ...(isCoach && q.length >= 2 ? contentResults : []).map((c) => ({
      key: `content-${c.id}`,
      label: c.label,
      sub: "Script",
      href: `/dashboard/coach/studio?onglet=scripts&script=${c.id}`,
    })),
    ...shownLibraryResults.map((r) => ({
      key: r.key,
      label: r.label,
      sub: r.category,
      href: libraryHref(r, isCoach),
    })),
    ...matchedNav.map((n) => ({ key: `n-${n.href}`, label: n.label, sub: "", href: n.href })),
  ];

  function go(href: string) {
    setOpen(false);
    if (!href) { setPlaying(true); findSurprise("salle_de_jeux"); return; }
    router.push(href);
  }

  function onKeyDownInput(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const r = results[activeIndex];
      if (r) go(r.href);
    }
  }

  return (
    <div
      onClick={() => setOpen(false)}
      style={{
        position: "fixed", inset: 0, zIndex: 300,
        background: "rgba(var(--ep-bg-rgb),0.7)", backdropFilter: "blur(2px)",
        display: "flex", alignItems: "flex-start", justifyContent: "center",
        paddingTop: "12vh",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(560px, 92vw)", background: "var(--ep-s1)",
          border: "1px solid rgba(var(--ep-line-rgb),0.35)", borderRadius: 14,
          boxShadow: "0 20px 60px rgba(var(--ep-shade-rgb),0.5)", overflow: "hidden",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 16px", borderBottom: "1px solid rgba(var(--ep-line-rgb),0.2)" }}>
          <Search size={16} style={{ color: "var(--ep-muted)", flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActiveIndex(0); }}
            onKeyDown={onKeyDownInput}
            placeholder={isCoach ? tr("Un client, une page, « poids », « leads »...") : tr("Une page, un aliment, « poids », « calories »...")}
            aria-label={tr("Rechercher")}
            style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "var(--ep-ink)", fontSize: 14 }}
          />
          <button
            onClick={() => setOpen(false)}
            aria-label={tr("Fermer")}
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ep-muted)", padding: 2, display: "flex" }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ maxHeight: "50vh", overflowY: "auto", padding: 6 }}>
          {shownAnswers.map((a) => (
            <button
              key={`qa-${a.key}`}
              onClick={() => go(a.href)}
              style={{ display: "block", width: "100%", textAlign: "left", padding: "12px 14px", marginBottom: 6, borderRadius: 10, border: "1px solid rgba(var(--ep-accent-rgb),0.35)", background: "var(--ep-s1)", cursor: "pointer", color: "var(--ep-ink)" }}
            >
              <span style={{ display: "block", fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ep-muted)" }}>{a.title}</span>
              <span style={{ display: "block", fontSize: 17, fontWeight: 600, marginTop: 2 }}>{a.value}</span>
              {a.detail && <span style={{ display: "block", fontSize: 12, color: "var(--ep-muted)", marginTop: 2 }}>{a.detail}</span>}
            </button>
          ))}
          {results.length === 0 && shownAnswers.length === 0 && (
            <p style={{ padding: "20px 14px", fontSize: 12.5, color: "var(--ep-muted)", textAlign: "center", margin: 0 }}>
              {loadingClients ? tr("Chargement des clients...") : tr("Aucun résultat")}
            </p>
          )}
          {results.map((r, i) => (
            <button
              key={r.key}
              onClick={() => go(r.href)}
              onMouseEnter={() => setActiveIndex(i)}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%",
                textAlign: "left", padding: "10px 12px", borderRadius: 8, border: "none", cursor: "pointer",
                background: i === activeIndex ? "rgba(var(--ep-accent-rgb),0.14)" : "transparent",
                color: i === activeIndex ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.75)",
                fontSize: 13.5, fontWeight: 600,
              }}
            >
              <span>{r.label}</span>
              <span style={{ fontSize: 11, color: "var(--ep-muted)", textTransform: "uppercase", letterSpacing: "0.04em", flexShrink: 0, marginLeft: 10 }}>
                {r.sub}
              </span>
            </button>
          ))}
        </div>

        <div className="ep-kbd-help" style={{ gap: 14, padding: "8px 14px", borderTop: "1px solid rgba(var(--ep-line-rgb),0.2)", fontSize: 11, color: "var(--ep-muted)" }}>
          <span>{tr("↑↓ naviguer")}</span>
          <span>{tr("↵ ouvrir")}</span>
          <span>{tr("esc fermer")}</span>
        </div>
      </div>
    </div>
  );
}
