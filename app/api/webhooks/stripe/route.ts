import { NextResponse, after } from "next/server";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase-admin";
import { detachClientsFromCoach } from "@/lib/coach-lifecycle";
import { notifyAdmin } from "@/lib/admin-notify";
import { notifyUser } from "@/lib/notify";
import { rewardReferrerForNewPayment, applyPendingRewardsFor } from "@/lib/referral-rewards";
import { logStripeCoachingPayment, logStripeRenewalPayment } from "@/lib/coach-finance-stripe-import";
import { recordPayment } from "@/lib/staff-automation";
import { isGuideSession } from "@/lib/guide-sale";
import { deliverPaidGuide } from "@/lib/guide-sale-server";
import { STRIPE_PRICE_TO_PRODUCT, type ProductKey } from "@/lib/stripe-products";

// Reconnaît le produit payé à partir de son Price ID (voir
// lib/stripe-products.ts). Best effort : null si Stripe ne répond pas.
async function productForSession(sessionId: string): Promise<ProductKey | null> {
  try {
    const items = await stripe.checkout.sessions.listLineItems(sessionId, { limit: 5 });
    for (const it of items.data) {
      const priceId = typeof it.price === "string" ? it.price : it.price?.id;
      if (priceId && STRIPE_PRICE_TO_PRODUCT[priceId]) return STRIPE_PRICE_TO_PRODUCT[priceId];
    }
  } catch {
    // produit inconnu, l'écriture de trésorerie reste générique
  }
  return null;
}

function productForInvoice(invoice: Stripe.Invoice): ProductKey | null {
  for (const line of invoice.lines?.data ?? []) {
    const l = line as unknown as { price?: string | { id?: string } | null; pricing?: { price_details?: { price?: string } } | null };
    const priceId = l.pricing?.price_details?.price ?? (typeof l.price === "string" ? l.price : l.price?.id);
    if (priceId && STRIPE_PRICE_TO_PRODUCT[priceId]) return STRIPE_PRICE_TO_PRODUCT[priceId];
  }
  return null;
}

// Stripe needs the raw request body to verify the webhook signature.
export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("Stripe webhook signature error:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const admin = createAdminClient();

  switch (event.type) {
    // Prélèvement : Stripe confirme la commande d'abord (« unpaid »), l'argent
    // quelques jours après avec async_payment_succeeded. Même traitement.
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;

      // Un guide à l'unité (lib/guide-sale.ts) : livré ici même si l'onglet a été
      // fermé après le paiement. Ni accès à l'appli, ni suivi de cliente.
      if (isGuideSession(session)) {
        await deliverPaidGuide(session);
        break;
      }

      // Espace équipe (lib/staff-automation.ts) : vente closée chez le
      // closer et le setter, écriture en trésorerie, suivi des 30 premiers
      // jours. Vaut AUSSI pour un paiement fait via un lien envoyé à la main
      // par un closer, sans compte dans l'appli (pas de client_reference_id) :
      // avant, ce cas s'arrêtait juste en dessous sans rien enregistrer.
      const paid = session.payment_status === "paid" || session.payment_status === "no_payment_required";
      if (paid) {
        await recordPayment({
          externalId: session.id,
          email: session.customer_details?.email ?? session.customer_email ?? null,
          name: session.customer_details?.name ?? null,
          amountCents: session.amount_total ?? 0,
          product: await productForSession(session.id),
          firstPayment: true,
        });
      }

      const userId = session.client_reference_id;
      if (!userId) break;

      const stripeCustomerId = typeof session.customer === "string" ? session.customer : null;
      const stripeSubscriptionId =
        typeof session.subscription === "string" ? session.subscription : null;

      // Un même Payment Link mécanisme sert deux abonnements différents :
      // un client qui paie son coaching (subscription_status), ou un coach
      // qui paie son accès à la plateforme EP Coaching (platform_subscription_status).
      // On distingue via le rôle du profil cible, jamais via l'URL utilisée.
      const { data: profile } = await admin
        .from("profiles")
        .select("role, full_name, email, coach_id")
        .eq("id", userId)
        .single();

      // Pas encore payé : on relie le compte Stripe au profil, sans ouvrir
      // l'accès. La confirmation du paiement repasse ici, ou par
      // customer.subscription.updated.
      if (!paid) {
        await admin
          .from("profiles")
          .update(profile?.role === "coach"
            ? { platform_stripe_customer_id: stripeCustomerId, platform_stripe_subscription_id: stripeSubscriptionId }
            : { stripe_customer_id: stripeCustomerId, stripe_subscription_id: stripeSubscriptionId })
          .eq("id", userId);
        break;
      }

      if (profile?.role === "coach") {
        // Formule payée (Standard 20 € ou Premium 200 €), lue sur le Price :
        // elle ouvre ou non les rubriques Premium (voir lib/coach-tier.ts).
        const product = await productForSession(session.id);
        const plan = product === "saas_premium" ? "premium" : product === "saas_standard" ? "standard" : null;
        const { data: before } = await admin.from("profiles").select("platform_plan").eq("id", userId).maybeSingle();
        await admin
          .from("profiles")
          .update({
            platform_subscription_status: "active",
            platform_stripe_customer_id: stripeCustomerId,
            platform_stripe_subscription_id: stripeSubscriptionId,
            ...(plan ? { platform_plan: plan } : {}),
          })
          .eq("id", userId);
        if (plan === "premium" && (before as { platform_plan?: string | null } | null)?.platform_plan === "standard") {
          void notifyAdmin("Coach passé de Standard à Premium", [
            `<strong>${profile.full_name ?? "Coach"}</strong> (${profile.email ?? userId})`,
            "Pense à résilier son ancien abonnement Standard dans Stripe (son accès suit déjà le nouvel abonnement).",
          ]);
        }
        notifyAdmin("Coach tiers : abonnement plateforme activé", [
          `<strong>${profile.full_name ?? "Coach"}</strong> (${profile.email ?? userId})`,
        ]).catch(() => {});
      } else {
        await admin
          .from("profiles")
          .update({
            subscription_status: "active",
            stripe_customer_id: stripeCustomerId,
            stripe_subscription_id: stripeSubscriptionId,
          })
          .eq("id", userId);

        // Parrainage (demande explicite 2026-08-16, "mois offert /
        // réduction") : si ce client a été parrainé, crédite son parrain
        // maintenant qu'il paie réellement. Et si ce client est lui-même
        // un parrain avec une récompense en attente (il a invité un ami
        // avant même de payer son propre abonnement), on peut enfin la
        // créditer puisqu'il a désormais un stripe_customer_id. Best
        // effort : jamais laissé faire échouer l'accusé de réception du
        // webhook à Stripe.
        if (stripeCustomerId) {
          after(() => rewardReferrerForNewPayment(userId).catch(() => {}));
          after(() => applyPendingRewardsFor(userId).catch(() => {}));
        }

        // Compta perso du coach (Axe 4, VISION.md) : le premier paiement
        // d'un client s'importe automatiquement dans le journal de SON
        // coach — voir lib/coach-finance-stripe-import.ts pour le
        // périmètre exact (premier paiement seulement, pas les
        // renouvellements). Best-effort, jamais bloquant.
        if (profile?.coach_id) {
          after(() => logStripeCoachingPayment({
            coachId: profile.coach_id,
            clientName: profile.full_name,
            amountTotalCents: session.amount_total,
            stripeSessionId: session.id,
          }).catch(() => {}));
        }
      }
      break;
    }

    // Renouvellement mensuel d'un abonnement client (voir lib/coach-
    // finance-stripe-import.ts pour le pourquoi et le filtre billing_reason).
    // Uniquement de la LECTURE + une écriture dans coach_finance_entries,
    // best-effort : rien ici ne touche subscription_status ni l'accès du
    // client, cette logique reste exclusivement dans customer.subscription.
    // updated/deleted ci-dessous, inchangée.
    case "invoice.payment_succeeded": {
      const invoice = event.data.object as Stripe.Invoice;
      // "subscription_create" = tout premier paiement, déjà importé par
      // checkout.session.completed (event id différent) : sans ce filtre,
      // le premier paiement serait compté deux fois dans la compta du coach.
      if (invoice.billing_reason !== "subscription_cycle") break;

      // Renouvellement : écriture en trésorerie pour la personne en charge
      // de la finance (jamais une nouvelle vente).
      await recordPayment({
        externalId: invoice.id ?? `invoice-${Date.now()}`,
        email: invoice.customer_email ?? null,
        name: invoice.customer_name ?? null,
        amountCents: invoice.amount_paid ?? 0,
        product: productForInvoice(invoice),
        firstPayment: false,
      });

      const customerId = typeof invoice.customer === "string" ? invoice.customer : null;
      if (!customerId || !invoice.amount_paid) break;

      const { data: clientProfile } = await admin
        .from("profiles")
        .select("role, full_name, coach_id")
        .eq("stripe_customer_id", customerId)
        .maybeSingle();

      // role !== "coach" : un coach tiers qui renouvelle SON abonnement à
      // la plateforme EP Coaching n'est pas un revenu pour lui-même, c'est
      // une dépense — hors périmètre de ce chantier, jamais importé ici.
      if (clientProfile?.coach_id && clientProfile.role !== "coach") {
        after(() => logStripeRenewalPayment({
          coachId: clientProfile.coach_id,
          clientName: clientProfile.full_name,
          amountPaidCents: invoice.amount_paid,
          stripeInvoiceId: invoice.id,
        }).catch(() => {}));
      }
      break;
    }

    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId =
        typeof subscription.customer === "string" ? subscription.customer : null;
      if (!customerId) break;

      const isActive = subscription.status === "active" || subscription.status === "trialing";

      // Le customerId n'apparaît que dans l'une des deux colonnes selon
      // qu'il s'agit d'un client ou d'un coach — l'autre update est un no-op.
      const { data: clientRow } = await admin
        .from("profiles")
        .update({ subscription_status: isActive ? "active" : "canceled" })
        .eq("stripe_customer_id", customerId)
        .select("id, full_name, email, coach_id")
        .maybeSingle();

      if (clientRow?.id && !isActive) {
        notifyAdmin("Client : résiliation de l'abonnement coaching", [
          `<strong>${clientRow.full_name ?? "Client"}</strong> (${clientRow.email ?? clientRow.id})`,
        ]).catch(() => {});

        // Item 46 : avant ce fix, seul le fondateur était prévenu (ligne
        // ci-dessus) — ni le client (accès premium perdu sans explication)
        // ni son coach (aucune relance possible) ne le voyaient nulle part.
        after(() => notifyUser(clientRow.id, {
          type: "subscription_canceled",
          title: "Ton coaching payant s'est arrêté",
          body: "Tu gardes l'accès aux outils gratuits. Contacte ton coach si c'est une erreur, ou réactive quand tu veux.",
          url: "/dashboard/client/abonnement",
        }).catch(() => {}));

        if (clientRow.coach_id) {
          after(() => notifyUser(clientRow.coach_id, {
            type: "client_subscription_canceled",
            title: "⚠️ Abonnement client résilié",
            body: `${clientRow.full_name ?? "Un client"} n'est plus abonné au coaching payant.`,
            url: `/dashboard/coach/clients/${clientRow.id}`,
            senderId: clientRow.id,
          }).catch(() => {}));
        }
      }

      // Un coach qui passe de Standard à Premium a un nouvel abonnement :
      // la fin de l'ancien ne doit ni couper son accès ni détacher ses
      // clients. Seul l'abonnement enregistré sur son profil compte.
      const { data: coachCurrent } = await admin
        .from("profiles")
        .select("id, platform_stripe_subscription_id")
        .eq("platform_stripe_customer_id", customerId)
        .maybeSingle();
      const current = coachCurrent as { id: string; platform_stripe_subscription_id: string | null } | null;
      const isCurrentSub = !current?.platform_stripe_subscription_id || current.platform_stripe_subscription_id === subscription.id;
      const subPriceIds = subscription.items.data.map((it) => it.price?.id).filter((id): id is string => !!id);
      const subPlan = subPriceIds.some((id) => STRIPE_PRICE_TO_PRODUCT[id] === "saas_premium")
        ? "premium"
        : subPriceIds.some((id) => STRIPE_PRICE_TO_PRODUCT[id] === "saas_standard")
          ? "standard"
          : null;

      const { data: coachRow } = current && isCurrentSub
        ? await admin
            .from("profiles")
            .update({ platform_subscription_status: isActive ? "active" : "canceled", ...(subPlan ? { platform_plan: subPlan } : {}) })
            .eq("id", current.id)
            .select("id, full_name, email")
            .maybeSingle()
        : { data: null };

      if (coachRow?.id) {
        if (isActive) {
          notifyAdmin("Coach tiers : abonnement plateforme activé", [
            `<strong>${coachRow.full_name ?? "Coach"}</strong> (${coachRow.email ?? coachRow.id})`,
          ]).catch(() => {});
        } else {
          notifyAdmin("Coach tiers : abonnement plateforme résilié", [
            `<strong>${coachRow.full_name ?? "Coach"}</strong> (${coachRow.email ?? coachRow.id})`,
            "Ses clients repassent automatiquement membres libres.",
          ]).catch(() => {});
        }
      }

      // Un coach qui n'a plus d'abonnement plateforme actif n'entraîne
      // jamais le blocage de ses clients : ils repassent membres libres.
      if (!isActive && coachRow?.id) {
        await detachClientsFromCoach(coachRow.id);
      }
      break;
    }

    default:
      break;
  }

  return NextResponse.json({ received: true });
}
