import { createAdminClient } from "@/lib/supabase-admin";

// KPI fondateur (Notion) : nouveaux leads uniques dans la base email/CRM,
// dédupliqués par adresse. Les inscriptions newsletter (site vitrine, guides,
// appli) n'allaient que dans Brevo : elles n'étaient pas comptées comme leads.
// Elles entrent maintenant dans `leads` sous ce slug, une seule fois par adresse.
// Pas de séquence « après un guide » pour elles (voir lib/sequences-run.ts) :
// elles reçoivent déjà la newsletter.
import { APP_SIGNUP_LEAD_SLUG, NEWSLETTER_LEAD_SLUG } from "@/lib/lead-followup";
export { NEWSLETTER_LEAD_SLUG };

/** Enregistre l'inscrit comme lead s'il n'existe pas déjà (toute adresse déjà en base est ignorée). Ne lève jamais. */
export async function recordNewsletterLead(email: string, source: string): Promise<boolean> {
  return recordUniqueLead(email, NEWSLETTER_LEAD_SLUG, `newsletter_${source}`);
}

// Inscription gratuite à l'appli (16/12/2026) : la définition Notion du KPI
// compte toute nouvelle adresse récupérée, « quel que soit le point d'entrée »,
// application comprise. Une inscription n'entrait que dans le CRM des setters
// (staff_records), pas dans `leads` : le total de la page Leads la ratait.
export async function recordAppSignupLead(email: string): Promise<boolean> {
  // Comptes internes et de test : jamais un lead (même filtre que la page Leads).
  if (email.trim().toLowerCase().endsWith("@epcoaching.app")) return false;
  return recordUniqueLead(email, APP_SIGNUP_LEAD_SLUG, "app_signup");
}

/** Une adresse = un seul lead, quel que soit le point d'entrée. Ne lève jamais. */
async function recordUniqueLead(email: string, slug: string, source: string): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const clean = email.trim().toLowerCase();
    const { data: existing } = await admin.from("leads").select("id").ilike("email", clean.replace(/[%_\\]/g, "\\$&")).limit(1);
    if (existing && existing.length > 0) return false;
    const { error } = await admin.from("leads").insert({ lead_magnet_slug: slug, email: clean, source });
    return !error;
  } catch {
    return false;
  }
}
