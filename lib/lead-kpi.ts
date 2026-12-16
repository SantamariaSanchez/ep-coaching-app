import { NON_GUIDE_LEAD_LABELS } from "@/lib/lead-followup";

/**
 * KPI fondateur (Notion « Pilotage central », règle validée par Emmanuel) :
 * un seul chiffre, les nouveaux leads entrants uniques sur une période.
 * Pas de taux ni de ratio à côté ; le détail par point d'entrée sert de
 * contexte, pas de deuxième KPI.
 */
export type LeadPeriod = "7" | "30" | "all";

export const LEAD_PERIODS: { id: LeadPeriod; label: string }[] = [
  { id: "7", label: "7 jours" },
  { id: "30", label: "30 jours" },
  { id: "all", label: "Depuis le début" },
];

export function parseLeadPeriod(v: string | string[] | undefined): LeadPeriod {
  const s = Array.isArray(v) ? v[0] : v;
  return s === "7" || s === "all" ? s : "30";
}

const DAY_MS = 86_400_000;

/** Début de la période (ms), ou null pour « depuis le début ». */
export function periodStartMs(period: LeadPeriod, nowMs: number): number | null {
  return period === "all" ? null : nowMs - Number(period) * DAY_MS;
}

export const GUIDE_ENTRY_LABEL = "Guide ou quiz";

export function leadEntryLabel(slug: string | null | undefined): string {
  return (slug && NON_GUIDE_LEAD_LABELS[slug]) || GUIDE_ENTRY_LABEL;
}

export interface LeadKpi {
  total: number;
  /** Même durée juste avant (null pour « depuis le début »). */
  previous: number | null;
  byEntry: { label: string; n: number }[];
}

export function leadKpi(leads: { created_at: string; lead_magnet_slug: string | null; email?: string | null }[], period: LeadPeriod, nowMs: number): LeadKpi {
  // Une adresse = un lead, même si la table contenait un doublon.
  const seen = new Set<string>();
  const unique = [...leads]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .filter((l) => {
      const key = (l.email ?? "").trim().toLowerCase();
      if (!key) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const start = periodStartMs(period, nowMs);
  const inPeriod = unique.filter((l) => start === null || new Date(l.created_at).getTime() >= start);
  const previous = start === null
    ? null
    : unique.filter((l) => {
        const t = new Date(l.created_at).getTime();
        return t >= start - (nowMs - start) && t < start;
      }).length;
  const counts = new Map<string, number>();
  for (const l of inPeriod) counts.set(leadEntryLabel(l.lead_magnet_slug), (counts.get(leadEntryLabel(l.lead_magnet_slug)) ?? 0) + 1);
  const byEntry = [...counts.entries()].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n);
  return { total: inPeriod.length, previous, byEntry };
}

/** Variantes qui lisent l'horloge (appelées hors rendu pur, côté serveur). */
export function leadKpiNow(leads: Parameters<typeof leadKpi>[0], period: LeadPeriod): LeadKpi {
  return leadKpi(leads, period, Date.now());
}

export function periodStartIso(period: LeadPeriod): string | null {
  const ms = periodStartMs(period, Date.now());
  return ms === null ? null : new Date(ms).toISOString();
}
