import { createAdminClient } from "@/lib/supabase-admin";
import { groupEventsByLead, type LeadEvent, type LeadEventKind } from "@/lib/lead-timeline";

// Clé d'une étape du pipeline configurable (lib/lead-pipeline.ts) : « nouveau »,
// « converti » et « perdu » sont fixes, les étapes du milieu choisies par le coach.
export type LeadStatus = string;

export interface Lead {
  id: string;
  lead_magnet_slug: string;
  email: string | null;
  phone: string | null;
  source: string;
  created_at: string;
  /** Email de qualification envoyé par l'agent Setter (lib/lead-qualification.ts), ou null si pas encore/pas d'email. */
  qualification_sent_at: string | null;
  /** Pipeline de suivi manuel (20260909b_leads_pipeline.sql) — "nouveau" par défaut tant que le coach n'a rien changé. */
  status: LeadStatus;
  coach_note: string | null;
  status_updated_at: string | null;
  /** Origine réelle (20260930i_leads_origin.sql, lib/lead-origin.ts) — null pour les leads plus anciens ou sans signal. */
  origin_platform: string | null;
  origin_script_id: string | null;
  origin_referrer: string | null;
  /** Prochaine action (20261216b_leads_next_action.sql) ; absente tant que la migration n'est pas passée. */
  next_action?: string | null;
  next_action_on?: string | null;
  /** Case newsletter cochée (même migration) : date et point d'entrée du consentement. */
  newsletter_consent_at?: string | null;
  newsletter_consent_source?: string | null;
  /** Vente (20261217a_leads_sale.sql) : montant, échéances, payées. */
  deal_amount?: number | string | null;
  installments_total?: number | null;
  installments_paid?: number | null;
  sale_at?: string | null;
}

// Donnée plateforme (pas des clients d'un coach en particulier) — lue avec
// le client admin, jamais exposée en dehors de l'écran réservé au
// propriétaire de la plateforme (voir app/dashboard/coach/admin/leads).
export async function getAllLeads(): Promise<Lead[]> {
  try {
    const admin = createAdminClient();
    const BASE = "id, lead_magnet_slug, email, phone, source, created_at, qualification_sent_at, status, coach_note, status_updated_at, origin_platform, origin_script_id, origin_referrer";
    const first = await admin
      .from("leads")
      .select(`${BASE}, next_action, next_action_on, newsletter_consent_at, newsletter_consent_source, deal_amount, installments_total, installments_paid, sale_at`)
      .order("created_at", { ascending: false });
    let data: unknown[] | null = first.data;
    let error = first.error;
    // Migration 20261217a (vente) pas encore passée : relecture sans ces colonnes.
    if (error && /deal_amount|installments|sale_at/.test(error.message)) {
      const r = await admin.from("leads").select(`${BASE}, next_action, next_action_on, newsletter_consent_at, newsletter_consent_source`).order("created_at", { ascending: false });
      data = r.data;
      error = r.error;
    }
    // Migration 20261216b pas encore passée : on relit sans les colonnes de
    // prochaine action plutôt que d'afficher « 0 lead » (bug du 2026-08-31).
    if (error && /next_action|newsletter_consent/.test(error.message)) {
      const retry = await admin.from("leads").select(BASE).order("created_at", { ascending: false });
      data = retry.data;
      error = retry.error;
    }
    // Bug réel trouvé le 2026-08-31 : cette erreur n'était jamais vérifiée,
    // donc une colonne manquante (qualification_sent_at, voir migration
    // 20260831_leads_qualification_sent_at) échouait silencieusement et la
    // page Leads affichait "0 lead" en permanence malgré des leads réels en
    // base, sans la moindre trace dans les logs.
    if (error) {
      console.error("getAllLeads:", error.message);
      return [];
    }
    return (data as Lead[]) ?? [];
  } catch (e) {
    console.error("getAllLeads:", e);
    return [];
  }
}

/**
 * Historique des leads (table lead_events, migration 20261216b). Renvoie {}
 * si la table n'existe pas encore : l'historique montre alors seulement
 * l'arrivée et l'e-mail de qualification.
 */
export async function getLeadEvents(): Promise<Record<string, LeadEvent[]>> {
  try {
    const { data, error } = await createAdminClient()
      .from("lead_events")
      .select("lead_id, kind, detail, created_at")
      .order("created_at", { ascending: false })
      .limit(2000);
    if (error) return {};
    return groupEventsByLead((data as LeadEvent[]) ?? []);
  } catch {
    return {};
  }
}

/** Ajoute un événement à l'historique. Ne fait jamais échouer l'action qui l'appelle. */
export async function recordLeadEvent(leadId: string, kind: LeadEventKind, detail: string | null): Promise<void> {
  try {
    await createAdminClient().from("lead_events").insert({ lead_id: leadId, kind, detail: detail ? detail.slice(0, 1000) : null });
  } catch {
    // table absente (migration pas passée) : on n'empêche pas l'action principale
  }
}
