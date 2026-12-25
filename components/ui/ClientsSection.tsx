"use client";

import { awayUntil } from "@/lib/away";
import { todayInParis } from "@/lib/dates";
import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { syncSearchParams } from "@/lib/nav-trail";
import { Search, X } from "lucide-react";
import type { Profile } from "@/utils/auth";
// Import "type" uniquement : purement effacé à la compilation, donc sans
// risque même si lib/coaching-phase.ts importe du code serveur ailleurs
// dans le fichier (même précédent que les imports de type déjà présents
// dans ClientProfileTabs.tsx depuis des modules serveur comme utils/nutrition).
import type { CoachingPhaseSummary } from "@/lib/coaching-phase";
// Module pur (aucun import serveur) : sûr depuis un Client Component.
import { PHASE_LABELS } from "@/lib/coaching-phase-helpers";
import type { ClientActivity } from "@/lib/client-activity";
import { weekNumber } from "@/lib/dates";
import { clientLine, SILENT_THRESHOLD_DAYS } from "@/lib/client-line";
import { ClientCard } from "./ClientCard";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";

function isSilent(days: number | null | undefined): boolean {
  return days == null || days >= SILENT_THRESHOLD_DAYS;
}

// Recherche insensible à la casse ET aux accents : taper "jerome" doit
// trouver "Jérôme".
function normalize(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

type FilterKey = "all" | "alerts" | "paused" | "new" | "silent" | "incomplete" | "recent_activity";
type SortKey = "name" | "recent" | "alerts" | "seniority";

// Idée #12 (2026-09-09, retour direct "au moins 20 idées") : miroir positif
// du filtre "Inactifs" — actif depuis moins de 2 jours, pour retrouver
// rapidement qui avance bien, pas seulement qui a besoin d'attention.
const RECENT_ACTIVITY_THRESHOLD_DAYS = 2;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Tous" },
  { key: "alerts", label: "À traiter" },
  { key: "silent", label: "Inactifs" },
  { key: "recent_activity", label: "Actifs récemment" },
  { key: "incomplete", label: "Fiche à finir" },
  { key: "new", label: "Nouveaux" },
  { key: "paused", label: "En pause" },
];

const SORTS: { key: SortKey; label: string }[] = [
  { key: "alerts", label: "À voir en premier" },
  { key: "name", label: "Ordre alphabétique" },
  { key: "recent", label: "Arrivés récemment" },
  { key: "seniority", label: "Les plus anciens" },
];

export default function ClientsSection({
  clients,
  ouraEligibleIds = [],
  phaseOverview = {},
  activity = {},
  intakeComplete = {},
  relaunchMember,
  hideTitle = false,
}: {
  /** Page Clients : le titre de la page suffit, pas de « Mes clients » en double. */
  hideTitle?: boolean;
  clients: Profile[];
  ouraEligibleIds?: string[];
  phaseOverview?: Record<string, CoachingPhaseSummary>;
  activity?: Record<string, ClientActivity>;
  /** Item 14 : qui n'a jamais terminé sa fiche client (goal_3_months rempli). */
  intakeComplete?: Record<string, boolean>;
  /** Relance manuelle en un clic — même action que la page Communauté > Membres. */
  relaunchMember?: (memberId: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  // Recherche, filtre et tri inscrits dans l'adresse (?q=&filtre=&tri=) :
  // en revenant d'une fiche client, la liste est retrouvée telle qu'on l'a
  // laissée (retour direct 2026-10-20, « ça nous enlève de l'endroit où on
  // était »).
  const searchParams = useSearchParams();
  const [query, setQueryState] = useState(() => searchParams.get("q") ?? "");
  const [filter, setFilterState] = useState<FilterKey>(() => {
    const f = searchParams.get("filtre");
    return FILTERS.some((x) => x.key === f) ? (f as FilterKey) : "all";
  });
  const [sort, setSortState] = useState<SortKey>(() => {
    const v = searchParams.get("tri");
    return SORTS.some((x) => x.key === v) ? (v as SortKey) : "alerts";
  });
  const setQuery = (v: string) => {
    setQueryState(v);
    syncSearchParams({ q: v.trim() ? v : null });
  };
  const setFilter = (v: FilterKey) => {
    setFilterState(v);
    syncSearchParams({ filtre: v === "all" ? null : v });
  };
  const setSort = (v: SortKey) => {
    setSortState(v);
    syncSearchParams({ tri: v === "alerts" ? null : v });
  };

  const alertCount = (id: string) => phaseOverview[id]?.suggestionCount ?? 0;
  const away = (c: Profile) => awayUntil(c.notification_preferences, todayInParis());
  const lineOf = (c: Profile) =>
    clientLine({
      status: c.status,
      awayUntil: away(c),
      weekNum: weekNumber(c.start_date),
      alerts: alertCount(c.id),
      daysSinceActivity: activity[c.id]?.daysSinceActivity ?? null,
      intakeIncomplete: !intakeComplete[c.id],
      phaseLabel: phaseOverview[c.id] ? PHASE_LABELS[phaseOverview[c.id].phase.phase] : null,
    });

  // Un client "nouveau" = moins de 4 semaines de coaching : c'est la période
  // où il a le plus besoin d'attention, et celle où le coach veut pouvoir
  // isoler sa liste d'un geste.
  const isNew = (c: Profile) => {
    const w = weekNumber(c.start_date);
    return w != null && w <= 4;
  };

  // Idée #12 : miroir positif de isSilent — voir aussi qui avance bien, pas
  // seulement qui a besoin d'attention.
  const isRecentlyActive = (c: Profile) => {
    const days = activity[c.id]?.daysSinceActivity;
    return days != null && days < RECENT_ACTIVITY_THRESHOLD_DAYS && (c.status == null || c.status === "active");
  };

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    const filtered = clients.filter((c) => {
      if (q && !fuzzyMatchAny([c.full_name], q)) return false;
      if (filter === "alerts") return alertCount(c.id) > 0;
      if (filter === "silent") return !away(c) && isSilent(activity[c.id]?.daysSinceActivity);
      if (filter === "recent_activity") return isRecentlyActive(c);
      if (filter === "incomplete") return !intakeComplete[c.id];
      if (filter === "paused") return c.status === "paused" || c.status === "ended";
      if (filter === "new") return isNew(c);
      return true;
    });

    const byName = (a: Profile, b: Profile) =>
      (a.full_name ?? "").localeCompare(b.full_name ?? "", "fr");
    const startTime = (c: Profile) =>
      c.start_date ? new Date(c.start_date + "T12:00:00").getTime() : 0;

    return [...filtered].sort((a, b) => {
      if (sort === "alerts") {
        const diff = Number(lineOf(b).urgent) - Number(lineOf(a).urgent) || alertCount(b.id) - alertCount(a.id);
        return diff !== 0 ? diff : byName(a, b);
      }
      if (sort === "recent") return startTime(b) - startTime(a) || byName(a, b);
      if (sort === "seniority") {
        // Les clients sans date de départ passent en dernier plutôt que de
        // remonter en tête avec un timestamp à 0.
        const at = startTime(a) || Infinity;
        const bt = startTime(b) || Infinity;
        return at - bt || byName(a, b);
      }
      return byName(a, b);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients, phaseOverview, activity, intakeComplete, query, filter, sort]);

  // La barre d'outils n'a de sens qu'à partir de quelques clients.
  const showToolbar = clients.length > 3;
  const countOf = (key: FilterKey) =>
    key === "all" ? clients.length
    : key === "alerts" ? clients.filter((c) => alertCount(c.id) > 0).length
    : key === "silent" ? clients.filter((c) => !away(c) && isSilent(activity[c.id]?.daysSinceActivity)).length
    : key === "recent_activity" ? clients.filter(isRecentlyActive).length
    : key === "incomplete" ? clients.filter((c) => !intakeComplete[c.id]).length
    : key === "paused" ? clients.filter((c) => c.status === "paused" || c.status === "ended").length
    : clients.filter(isNew).length;
  // Un filtre vide ne mène nulle part : il n'apparaît que s'il a quelqu'un.
  const filters = FILTERS.filter((f) => f.key === "all" || f.key === filter || countOf(f.key) > 0);

  if (clients.length === 0) {
    return (
      <div className="ep-group">
        <p className="ep-group-empty">
          <strong style={{ display: "block", color: "var(--ep-strong)", marginBottom: 4 }}>{t("Aucun client pour l'instant")}</strong>
          {t("Envoie ton lien d'invitation : chaque inscrit apparaît ici.")}
        </p>
      </div>
    );
  }

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {!hideTitle && <h2 className="ep-h2">{t("Mes clients")}</h2>}
      {showToolbar && (
        <>
          <label className="ep-searchbar">
            <Search size={20} strokeWidth={1.8} aria-hidden style={{ flexShrink: 0 }} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Chercher un client")}
              aria-label={t("Chercher un client")}
              style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "none", font: "inherit", color: "var(--ep-strong)" }}
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label={t("Effacer la recherche")} style={{ width: 44, height: 44, marginRight: -12, display: "grid", placeItems: "center", background: "none", border: 0, color: "inherit", cursor: "pointer" }}>
                <X size={18} />
              </button>
            )}
          </label>
          <div className="ep-chips">
            {filters.map((f) => (
              <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)} className="ep-chip">
                {t(f.label)} {countOf(f.key) > 0 && <span style={{ opacity: 0.6 }}>{countOf(f.key)}</span>}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="ep-sec-head" style={{ marginBottom: -4 }}>
        <span style={{ fontSize: 15, color: "var(--ep-muted)" }}>
          {visible.length === clients.length
            ? `${clients.length} ${clients.length > 1 ? t("clients") : t("client")}`
            : `${visible.length} ${t("sur")} ${clients.length}`}
        </span>
        {showToolbar && (
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label={t("Trier les clients")} style={{ background: "none", border: 0, padding: "8px 0", fontSize: 15, color: "var(--ep-ink)" }}>
            {SORTS.map((s) => <option key={s.key} value={s.key}>{t(s.label)}</option>)}
          </Select>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="ep-group"><p className="ep-group-empty">{t("Aucun client ne correspond")}</p></div>
      ) : (
        <ul className="ep-group" style={{ listStyle: "none" }}>
          {visible.map((client) => (
            <ClientCard
              key={client.id}
              name={client.full_name ?? t("Sans nom")}
              href={`/dashboard/coach/clients/${client.id}`}
              line={lineOf(client)}
              ouraEligible={ouraEligibleIds.includes(client.id)}
              onRelaunch={relaunchMember && !intakeComplete[client.id] && (client.status == null || client.status === "active") ? () => relaunchMember(client.id) : undefined}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
