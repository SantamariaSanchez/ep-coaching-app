import type Stripe from "stripe";
import { captureLead } from "@/lib/lead-capture";
import { paidSale, saleLeadId, type GuideSale } from "@/lib/guide-sale";
import { recordPayment } from "@/lib/staff-automation";

/** Livre un guide payé : contact, email avec le guide, écriture en trésorerie. Rejouable sans doublon. */
export async function deliverPaidGuide(session: Stripe.Checkout.Session): Promise<{ sale: GuideSale; leadId: string } | null> {
  const sale = paidSale(session);
  if (!sale) return null;
  const leadId = saleLeadId(session.id);
  const res = await captureLead({
    slug: sale.slug,
    email: sale.email,
    phone: null,
    origin: { platform: sale.platform, scriptId: sale.scriptId, referrer: sale.referrer },
    source: "guide_achete",
    newsletterOptIn: sale.newsletter,
    leadId,
  });
  if (res.error) throw new Error(res.error);
  if (!res.already) {
    await recordPayment({ externalId: session.id, email: sale.email, name: null, amountCents: session.amount_total ?? 0, product: null, firstPayment: false, label: "Guide", category: "guide", note: "Guide acheté (Stripe)." });
  }
  return { sale, leadId };
}
