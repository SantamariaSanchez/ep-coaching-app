"use server";

import { requirePlatformOwner } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { recordLeadEvent, type LeadStatus } from "@/utils/leads";
import { revalidatePath } from "next/cache";
import { isPrequalStatus } from "@/lib/prequal-inbox";
import { validNextActionDate } from "@/lib/lead-next-action";
import { ENTRY_KEY, isValidStage, removedStageKeys, sanitizePipeline, type PipelineStage } from "@/lib/lead-pipeline";
import { getLeadPipeline } from "@/lib/lead-pipeline-store";
import { formatEuros, validateSale } from "@/lib/crm-report";

// Pipeline de suivi manuel des leads (20260909b_leads_pipeline.sql) — voir
// components/coach/LeadsPipeline.tsx. Réservé au propriétaire de la
// plateforme, même garde que la page (les leads sont une donnée
// plateforme, pas rattachée à un coach en particulier).

export async function updateLeadStatus(leadId: string, status: LeadStatus): Promise<{ error?: string }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };

  // Étapes valides = celles du pipeline configuré (lib/lead-pipeline.ts).
  const pipeline = await getLeadPipeline(guard.userId);
  if (!isValidStage(pipeline, status)) return { error: "Statut invalide." };

  try {
    const admin = createAdminClient();
    const { error } = await admin
      .from("leads")
      .update({ status, status_updated_at: new Date().toISOString() })
      .eq("id", leadId);
    if (error) {
      console.error("updateLeadStatus:", error.message);
      if (error.code === "23514") return { error: "La base refuse encore les étapes personnalisées : lance la migration 20261222_leads_dm_et_etapes.sql dans Supabase." };
      return { error: "Erreur lors de la mise à jour." };
    }
    await recordLeadEvent(leadId, "status", status);

    revalidatePath("/dashboard/coach/admin/leads");
    return {};
  } catch (e) {
    console.error("updateLeadStatus error:", e);
    return { error: "Erreur inattendue." };
  }
}

export async function updateLeadNote(leadId: string, note: string): Promise<{ error?: string }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };

  const trimmed = note.trim();
  if (trimmed.length > 1000) return { error: "Note trop longue (1000 caractères max)." };

  try {
    const admin = createAdminClient();
    const { error } = await admin
      .from("leads")
      .update({ coach_note: trimmed || null })
      .eq("id", leadId);
    if (error) return { error: "Erreur lors de l'enregistrement." };
    await recordLeadEvent(leadId, "note", trimmed || null);

    revalidatePath("/dashboard/coach/admin/leads");
    return {};
  } catch (e) {
    console.error("updateLeadNote error:", e);
    return { error: "Erreur inattendue." };
  }
}

// Supprimer un lead (doublon, test, spam). Définitif, demandé sur l'écran.
export async function deleteLead(leadId: string): Promise<{ error?: string }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };
  try {
    const { error } = await createAdminClient().from("leads").delete().eq("id", leadId);
    if (error) return { error: "Suppression impossible." };
    revalidatePath("/dashboard/coach/admin/leads");
    return {};
  } catch (e) {
    console.error("deleteLead error:", e);
    return { error: "Erreur inattendue." };
  }
}

// Candidatures (formulaires de préqualification) : le fondateur les traite
// lui-même tant qu'aucun setter n'est en poste (voir lib/prequal-inbox.ts).
export async function updatePrequalStatus(id: string, status: string): Promise<{ error?: string }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };
  if (!isPrequalStatus(status)) return { error: "Statut invalide." };
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("prequalification_responses").update({ status }).eq("id", id);
    if (error) return { error: "Erreur lors de la mise à jour." };
    revalidatePath("/dashboard/coach/admin/leads");
    return {};
  } catch (e) {
    console.error("updatePrequalStatus error:", e);
    return { error: "Erreur inattendue." };
  }
}

// Prochaine action datée d'un lead (chantier Notion 48, migration 20261216b).
export async function updateLeadNextAction(leadId: string, action: string, on: string | null): Promise<{ error?: string }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };

  const trimmed = action.trim();
  if (trimmed.length > 200) return { error: "Action trop longue (200 caractères max)." };
  if (on && !validNextActionDate(on)) return { error: "Date invalide." };

  try {
    const { error } = await createAdminClient()
      .from("leads")
      .update({ next_action: trimmed || null, next_action_on: trimmed ? on : null })
      .eq("id", leadId);
    if (error) {
      if (/next_action/.test(error.message)) return { error: "Migration 20261216b_leads_next_action.sql à exécuter dans Supabase." };
      return { error: "Erreur lors de l'enregistrement." };
    }
    await recordLeadEvent(leadId, "action_planned", trimmed ? (on ? `${trimmed} (${on})` : trimmed) : null);
    revalidatePath("/dashboard/coach/admin/leads");
    return {};
  } catch (e) {
    console.error("updateLeadNextAction error:", e);
    return { error: "Erreur inattendue." };
  }
}

// « Fait » : l'action prévue entre dans l'historique et la place se libère
// pour la suivante (le coach planifie la prochaine juste après).
export async function completeLeadNextAction(leadId: string, action: string): Promise<{ error?: string }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };
  const done = action.trim().slice(0, 200);
  if (!done) return { error: "Aucune action à marquer comme faite." };
  try {
    const { error } = await createAdminClient()
      .from("leads")
      .update({ next_action: null, next_action_on: null })
      .eq("id", leadId);
    if (error) {
      if (/next_action/.test(error.message)) return { error: "Migration 20261216b_leads_next_action.sql à exécuter dans Supabase." };
      return { error: "Erreur lors de l'enregistrement." };
    }
    await recordLeadEvent(leadId, "action_done", done);
    revalidatePath("/dashboard/coach/admin/leads");
    return {};
  } catch (e) {
    console.error("completeLeadNextAction error:", e);
    return { error: "Erreur inattendue." };
  }
}

/**
 * Enregistre les étapes du pipeline (nom, ordre, action suggérée). Les leads
 * d'une étape retirée repartent à « nouveau », jamais perdus en silence.
 */
export async function saveLeadPipeline(raw: unknown): Promise<{ error?: string; pipeline?: PipelineStage[] }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };

  const next = sanitizePipeline(raw);
  try {
    const before = await getLeadPipeline(guard.userId);
    const admin = createAdminClient();
    const { error } = await admin
      .from("user_settings")
      .upsert({ user_id: guard.userId, lead_pipeline: next, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) return { error: "Erreur lors de l'enregistrement." };

    const removed = removedStageKeys(before, next);
    if (removed.length > 0) {
      const { data: moved } = await admin
        .from("leads")
        .update({ status: ENTRY_KEY, status_updated_at: new Date().toISOString() })
        .in("status", removed)
        .select("id");
      for (const m of (moved ?? []) as { id: string }[]) await recordLeadEvent(m.id, "status", ENTRY_KEY);
    }

    revalidatePath("/dashboard/coach/admin/leads");
    return { pipeline: next };
  } catch (e) {
    console.error("saveLeadPipeline error:", e);
    return { error: "Erreur inattendue." };
  }
}

// Vente d'un lead converti (migration 20261217a) : montant, paiement en
// plusieurs fois et échéances déjà payées. Alimente « Ce qui rapporte » et
// le suivi des plans de paiement (lib/crm-report.ts).
export async function updateLeadSale(leadId: string, amount: number, total: number, paid: number): Promise<{ error?: string }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };
  const invalid = validateSale(amount, total, paid);
  if (invalid) return { error: invalid };
  try {
    const admin = createAdminClient();
    const { data: before } = await admin.from("leads").select("deal_amount, installments_paid, sale_at").eq("id", leadId).maybeSingle();
    const { error } = await admin
      .from("leads")
      .update({ deal_amount: amount, installments_total: total, installments_paid: paid, sale_at: before?.sale_at ?? new Date().toISOString() })
      .eq("id", leadId);
    if (error) {
      if (/deal_amount|installments/.test(error.message)) return { error: "Migration 20261217a_leads_sale.sql à exécuter dans Supabase." };
      return { error: "Erreur lors de l'enregistrement." };
    }
    const prevPaid = (before?.installments_paid as number | null) ?? 0;
    const sameDeal = before?.deal_amount != null && Number(before.deal_amount) === amount;
    if (sameDeal && paid > prevPaid) await recordLeadEvent(leadId, "payment", `échéance ${paid}/${total} payée`);
    else await recordLeadEvent(leadId, "sale", `${formatEuros(amount)}${total > 1 ? ` en ${total} fois, ${paid} payée${paid > 1 ? "s" : ""}` : paid ? ", payé" : ", à encaisser"}`);
    revalidatePath("/dashboard/coach/admin/leads");
    return {};
  } catch (e) {
    console.error("updateLeadSale error:", e);
    return { error: "Erreur inattendue." };
  }
}
