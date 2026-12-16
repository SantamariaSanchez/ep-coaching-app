import { createAdminClient } from "@/lib/supabase-admin";

// KPI fondateur (Notion) : nouveaux leads uniques dans la base email/CRM,
// dédupliqués par adresse. Les inscriptions newsletter (site vitrine, guides,
// appli) n'allaient que dans Brevo : elles n'étaient pas comptées comme leads.
// Elles entrent maintenant dans `leads` sous ce slug, une seule fois par adresse.
// Pas de séquence « après un guide » pour elles (voir lib/sequences-run.ts) :
// elles reçoivent déjà la newsletter.
import { NEWSLETTER_LEAD_SLUG } from "@/lib/lead-followup";
export { NEWSLETTER_LEAD_SLUG };

/** Enregistre l'inscrit comme lead s'il n'existe pas déjà (toute adresse déjà en base est ignorée). Ne lève jamais. */
export async function recordNewsletterLead(email: string, source: string): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const clean = email.trim().toLowerCase();
    const { data: existing } = await admin.from("leads").select("id").ilike("email", clean.replace(/[%_\\]/g, "\\$&")).limit(1);
    if (existing && existing.length > 0) return false;
    const { error } = await admin.from("leads").insert({ lead_magnet_slug: NEWSLETTER_LEAD_SLUG, email: clean, source: `newsletter_${source}` });
    return !error;
  } catch {
    return false;
  }
}
