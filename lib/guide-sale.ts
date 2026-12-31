import { createHash } from "node:crypto";

// Un guide coûte 10 € (Emmanuel, 29/12/2026 : « on prend l'email et ensuite c'est
// payant »). Le lien reçu en DM montre le début et le prix. Étape 1 : l'email, gardé
// tout de suite dans `leads`, payé ou pas. Étape 2 : Stripe encaisse, le guide
// s'ouvre et part par email. Un guide déjà obtenu reste ouvert.
// Le prix se change ici, et nulle part ailleurs.
export { GUIDE_BOUGHT_SOURCE, GUIDE_PENDING_SOURCE, GUIDE_PRICE_CENTS, GUIDE_PRICE_LABEL, GUIDE_PRICE_LINE } from "./guide-price";
import { GUIDE_PRICE_CENTS } from "./guide-price";

export const GUIDE_SALE_KIND = "guide";

const LEAD_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface GuideSale {
  slug: string;
  email: string;
  newsletter: boolean;
  platform: string | null;
  scriptId: string | null;
  referrer: string | null;
  /** Le contact créé à l'étape de l'email. */
  leadId: string | null;
}

/** Ce que Stripe garde avec le paiement : de quoi livrer sans rien d'autre. */
export function saleMetadata(s: Omit<GuideSale, "email">): Record<string, string> {
  return {
    kind: GUIDE_SALE_KIND,
    slug: s.slug,
    newsletter: s.newsletter ? "1" : "0",
    ...(s.platform ? { platform: s.platform.slice(0, 40) } : {}),
    ...(s.scriptId ? { script: s.scriptId.slice(0, 40) } : {}),
    ...(s.referrer ? { referrer: s.referrer.slice(0, 120) } : {}),
    ...(s.leadId ? { lead: s.leadId } : {}),
  };
}

interface PaidSession {
  id: string;
  payment_status: string;
  amount_total: number | null;
  currency: string | null;
  metadata: Record<string, string> | null;
  customer_details?: { email?: string | null } | null;
  customer_email?: string | null;
}

export const isGuideSession = (s: Pick<PaidSession, "metadata">): boolean => s.metadata?.kind === GUIDE_SALE_KIND;

/** La vente, seulement si elle est payée, entière et pour un guide. */
export function paidSale(s: PaidSession): GuideSale | null {
  const m = s.metadata;
  if (!m || !isGuideSession(s) || !m.slug) return null;
  if (s.payment_status !== "paid" || s.currency !== "eur" || (s.amount_total ?? 0) < GUIDE_PRICE_CENTS) return null;
  const email = (s.customer_details?.email ?? s.customer_email ?? "").trim();
  if (!email) return null;
  return { slug: m.slug, email, newsletter: m.newsletter === "1", platform: m.platform ?? null, scriptId: m.script ?? null, referrer: m.referrer ?? null, leadId: m.lead && LEAD_ID_RE.test(m.lead) ? m.lead : null };
}

/**
 * Le même paiement donne toujours le même identifiant de contact. Stripe peut
 * prévenir 2 fois, et la page de retour arrive en même temps : la base refuse
 * le doublon, donc un seul contact et un seul email.
 */
export function saleLeadId(sessionId: string): string {
  const h = createHash("sha256").update(`guide-sale:${sessionId}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
