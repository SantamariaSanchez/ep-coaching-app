/**
 * CRM « tout au même endroit » (17/12, tiré d'une transcription business du
 * Dépôt Notion : « on voit l'acquisition par source, le closing par source,
 * la complétion des plans de paiement, et on sait où mettre son énergie »).
 *
 * Fonctions pures : par source (plateforme d'arrivée) et par point d'entrée
 * (guide, newsletter, audit…), combien de leads, d'audits, de clientes et
 * d'argent encaissé ; et l'état des plans de paiement.
 *
 * Ce sont des chiffres de contexte affichés sous le KPI unique (nouveaux
 * leads). Aucun pourcentage : on lit « 2 clientes sur 9 leads ».
 */
import { WON_KEY } from "@/lib/lead-pipeline";
import { leadEntryLabel } from "@/lib/lead-kpi";

export interface SaleFields {
  deal_amount?: number | string | null;
  installments_total?: number | null;
  installments_paid?: number | null;
}

export interface CrmLead extends SaleFields {
  id: string;
  email: string | null;
  status: string | null;
  lead_magnet_slug: string | null;
  origin_platform: string | null;
}

export interface CrmBooking {
  email: string | null;
  status?: string | null;
  prep_answers?: Record<string, unknown> | null;
}

/** Une réponse « la vidéo qui t'a donné envie » d'une préparation d'audit. */
export interface CitedVideo {
  text: string;
  email: string | null;
  client: boolean;
  collected: number;
}

export interface CrmRow {
  key: string;
  label: string;
  leads: number;
  audits: number;
  clients: number;
  /** Total vendu (montants des ventes). */
  sold: number;
  /** Déjà encaissé (échéances payées). */
  collected: number;
}

export interface PaymentPlans {
  /** Ventes avec un montant. */
  sales: number;
  /** Ventes payées en plusieurs fois. */
  plans: number;
  /** Plans dont toutes les échéances sont payées. */
  plansComplete: number;
  installmentsPaid: number;
  installmentsTotal: number;
  sold: number;
  collected: number;
  remaining: number;
  /** Plans en cours (pas fini), pour les relancer. */
  open: { id: string; email: string | null; paid: number; total: number; remaining: number }[];
}

export const SALE_LIMITS = { maxAmount: 100_000, maxInstallments: 24 } as const;

export function amountOf(l: SaleFields): number {
  const n = typeof l.deal_amount === "string" ? Number(l.deal_amount) : l.deal_amount ?? 0;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Nombre d'échéances (1 = paiement comptant). */
export function installmentsOf(l: SaleFields): { total: number; paid: number } {
  const total = Math.max(1, Math.min(SALE_LIMITS.maxInstallments, l.installments_total ?? 1));
  const paid = Math.max(0, Math.min(total, l.installments_paid ?? 0));
  return { total, paid };
}

/** Montant déjà encaissé : montant × échéances payées / échéances, arrondi au centime. */
export function collectedOf(l: SaleFields): number {
  const amount = amountOf(l);
  if (!amount) return 0;
  const { total, paid } = installmentsOf(l);
  return Math.round((amount * paid * 100) / total) / 100;
}

export function isClient(l: { status: string | null }): boolean {
  return (l.status ?? "") === WON_KEY;
}

function normEmail(e: string | null | undefined): string | null {
  const v = (e ?? "").trim().toLowerCase();
  return v.includes("@") ? v : null;
}

/** Un lead a eu un audit : réservation à son e-mail (hors annulée) ou lead entré par la réservation d'audit. */
export function auditEmails(bookings: CrmBooking[]): Set<string> {
  const out = new Set<string>();
  for (const b of bookings) {
    if ((b.status ?? "active") === "canceled") continue;
    const e = normEmail(b.email);
    if (e) out.add(e);
  }
  return out;
}

export function hadAudit(l: CrmLead, audited: Set<string>): boolean {
  const e = normEmail(l.email);
  if (e && audited.has(e)) return true;
  return (l.lead_magnet_slug ?? "").startsWith("audit") || (l.lead_magnet_slug ?? "").startsWith("calendly");
}

function build(leads: CrmLead[], bookings: CrmBooking[], keyOf: (l: CrmLead) => { key: string; label: string }): CrmRow[] {
  const audited = auditEmails(bookings);
  const rows = new Map<string, CrmRow>();
  for (const l of leads) {
    const { key, label } = keyOf(l);
    const r = rows.get(key) ?? { key, label, leads: 0, audits: 0, clients: 0, sold: 0, collected: 0 };
    r.leads += 1;
    if (hadAudit(l, audited)) r.audits += 1;
    if (isClient(l)) {
      r.clients += 1;
      r.sold += amountOf(l);
      r.collected += collectedOf(l);
    }
    rows.set(key, r);
  }
  return [...rows.values()]
    .map((r) => ({ ...r, sold: Math.round(r.sold * 100) / 100, collected: Math.round(r.collected * 100) / 100 }))
    .sort((a, b) => (a.key === "inconnue" ? 1 : b.key === "inconnue" ? -1 : b.collected - a.collected || b.clients - a.clients || b.leads - a.leads));
}

/** Par plateforme d'arrivée (Instagram, TikTok…). */
export function crmBySource(leads: CrmLead[], bookings: CrmBooking[], platformLabels: Record<string, string>): CrmRow[] {
  return build(leads, bookings, (l) => {
    const p = l.origin_platform ?? "inconnue";
    return { key: p, label: p === "inconnue" ? "Origine inconnue" : platformLabels[p] ?? p };
  });
}

/** Par point d'entrée (guide ou quiz, newsletter, inscription, candidature, audit). */
export function crmByEntry(leads: CrmLead[], bookings: CrmBooking[]): CrmRow[] {
  return build(leads, bookings, (l) => {
    const label = leadEntryLabel(l.lead_magnet_slug);
    return { key: label, label };
  });
}

export function paymentPlans(leads: CrmLead[]): PaymentPlans {
  const out: PaymentPlans = { sales: 0, plans: 0, plansComplete: 0, installmentsPaid: 0, installmentsTotal: 0, sold: 0, collected: 0, remaining: 0, open: [] };
  for (const l of leads) {
    if (!isClient(l)) continue;
    const amount = amountOf(l);
    if (!amount) continue;
    const { total, paid } = installmentsOf(l);
    const collected = collectedOf(l);
    out.sales += 1;
    out.sold += amount;
    out.collected += collected;
    if (total > 1) {
      out.plans += 1;
      out.installmentsTotal += total;
      out.installmentsPaid += paid;
      if (paid >= total) out.plansComplete += 1;
      else out.open.push({ id: l.id, email: l.email, paid, total, remaining: Math.round((amount - collected) * 100) / 100 });
    }
  }
  out.sold = Math.round(out.sold * 100) / 100;
  out.collected = Math.round(out.collected * 100) / 100;
  out.remaining = Math.round((out.sold - out.collected) * 100) / 100;
  out.open.sort((a, b) => b.remaining - a.remaining);
  return out;
}

/** Valide une vente saisie sur une fiche lead. */
export function validateSale(amount: number, total: number, paid: number): string | null {
  if (!Number.isFinite(amount) || amount <= 0 || amount > SALE_LIMITS.maxAmount) return "Montant invalide.";
  if (!Number.isInteger(total) || total < 1 || total > SALE_LIMITS.maxInstallments) return `Nombre d'échéances entre 1 et ${SALE_LIMITS.maxInstallments}.`;
  if (!Number.isInteger(paid) || paid < 0 || paid > total) return "Échéances payées invalides.";
  return null;
}

export function formatEuros(n: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
}

/**
 * Les vidéos citées par les prospectes dans « Ton audit » (attribution par la
 * question, Audit Live 100k→300k : « sur quel contenu tu as cliqué »). Les
 * clientes d'abord : c'est le contenu à refaire.
 */
export function citedVideos(bookings: CrmBooking[], leads: CrmLead[]): CitedVideo[] {
  const byEmail = new Map<string, CrmLead>();
  for (const l of leads) {
    const e = l.email?.trim().toLowerCase();
    if (e) byEmail.set(e, l);
  }
  const seen = new Set<string>();
  const out: CitedVideo[] = [];
  for (const b of bookings) {
    if (b.status === "canceled") continue;
    const raw = b.prep_answers?.declic;
    const text = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
    if (!text) continue;
    const email = b.email?.trim().toLowerCase() ?? null;
    const dedupe = `${email ?? ""}|${text.toLowerCase()}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    const lead = email ? byEmail.get(email) : undefined;
    out.push({ text, email, client: !!lead && isClient(lead), collected: lead ? collectedOf(lead) : 0 });
  }
  return out.sort((a, b) => Number(b.client) - Number(a.client) || b.collected - a.collected);
}
