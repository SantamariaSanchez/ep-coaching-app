"use server";

import { captureLead } from "@/lib/lead-capture";
import { checkRateLimit, PRESETS } from "@/lib/rate-limit";
import { cookies, headers } from "next/headers";
import { getLeadMagnet, type LeadMagnet } from "@/lib/lead-magnets";
import { GUIDE_COOKIE, guideCookiePath, guideKey, verifyGuideKey, verifyInvite } from "@/lib/guide-access";
import { getProfile, getUser } from "@/utils/auth";
import { UUID_RE, type LeadOriginInput } from "@/lib/lead-origin";
import { canWriteAnswer, guideAnswer } from "@/lib/guide-answer";
import { createAdminClient } from "@/lib/supabase-admin";
import { stripe } from "@/lib/stripe";
import { GUIDE_BOUGHT_SOURCE, GUIDE_PENDING_SOURCE, GUIDE_PRICE_CENTS, saleMetadata } from "@/lib/guide-sale";
import { APP_URL } from "@/lib/app-url";

// La logique de capture (base, setter, mail de livraison, newsletter) vit
// dans lib/lead-capture.ts, partagée avec la route publique du site vitrine.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "");
  return digits.length >= 6 ? digits : null;
}

// Adresse IP de l'appelant — même pattern que callerIp() dans
// app/auth/client/actions.ts, dupliqué ici plutôt que partagé pour éviter un
// import croisé entre deux dossiers publics sans lien fonctionnel.
async function callerIp(): Promise<string> {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for");
    return forwarded?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "inconnu";
  } catch {
    return "inconnu";
  }
}

// Capture email/téléphone avant de débloquer un lead magnet (voir
// lib/lead-magnets.ts et components/ressources/LeadMagnetLanding.tsx) —
// écrit directement en base avec le client admin puisqu'il n'y a aucune
// session (page publique, personne n'est connecté à ce stade).
export async function submitLead(
  slug: string,
  email: string,
  phone: string,
  origin?: LeadOriginInput | null,
  newsletterOptIn?: boolean,
  invite?: string | null
): Promise<{ error?: string; magnet?: LeadMagnet; leadId?: string; toPay?: boolean }> {
  // Le code du lien reçu en DM, donné par la page une fois l'accès vérifié :
  // sans lui, personne n'ouvre un guide en appelant cette action à la main.
  if (!verifyInvite(slug, invite)) {
    return { error: "Ce guide s'ouvre avec le lien que je t'envoie en message." };
  }
  // Masterclass Axe P : action publique, sans authentification, qui insère
  // en base via le client admin (RLS contournée) ET déclenche un envoi
  // d'email — strictement aucune limite avant ce fix. Même preset que les
  // autres envois d'email déclenchés par un utilisateur (5/h), par IP.
  // Guide d'Emmanuel : aucun email ne part à cette étape, et 2 téléphones du même
  // opérateur partagent souvent la même adresse. La limite est donc plus large.
  const wanted = await getLeadMagnet(slug);
  if (!wanted) return { error: "Contenu introuvable." };
  const cap = wanted.isOfficial ? PRESETS.publish : PRESETS.email;
  const limited = await checkRateLimit(`lead-submit:${await callerIp()}`, cap.limit, cap.windowSeconds);
  if (!limited.allowed) {
    return { error: "Trop de tentatives, réessaie dans un instant." };
  }

  const trimmedEmail = email.trim().toLowerCase();
  const trimmedPhone = phone.trim();

  if (!trimmedEmail) {
    return { error: "Mets ton email pour continuer." };
  }
  if (!EMAIL_RE.test(trimmedEmail)) {
    return { error: "Cet email ne semble pas valide." };
  }
  const normalizedPhone = trimmedPhone ? normalizePhone(trimmedPhone) : null;
  if (trimmedPhone && !normalizedPhone) {
    return { error: "Ce numéro ne semble pas valide." };
  }

  // Guide d'Emmanuel : l'email d'abord, gardé même sans paiement (29/12/2026).
  // Rien n'est livré ici, le paiement est l'étape d'après (payGuide).
  if (wanted.isOfficial) {
    // Déjà acheté avec cet email : on ne fait jamais payer 2 fois.
    const { data: owned } = await createAdminClient().from("leads").select("id").eq("email", trimmedEmail).eq("lead_magnet_slug", slug).eq("source", GUIDE_BOUGHT_SOURCE).limit(1).maybeSingle();
    if (owned) return { error: "Tu as déjà payé ce guide. Le lien est dans tes emails." };
    const kept = await captureLead({ slug, email: trimmedEmail, phone: normalizedPhone, origin, source: GUIDE_PENDING_SOURCE, newsletterOptIn: newsletterOptIn === true });
    return kept.error ? { error: kept.error } : { leadId: kept.leadId, toPay: true };
  }

  const res = await captureLead({ slug, email: trimmedEmail, phone: normalizedPhone, origin, source: "ressources_public", newsletterOptIn: newsletterOptIn === true });
  if (res.error) return res;
  await rememberGuide(slug);
  return { magnet: await getLeadMagnet(slug), leadId: res.leadId };
}

/**
 * Étape 2 : le paiement. L'email vient de la fiche créée juste avant, jamais du
 * navigateur. C'est le paiement relu chez Stripe qui ouvre le guide
 * (app/api/guide-paye et le webhook).
 */
export async function payGuide(slug: string, leadId: string, invite?: string | null): Promise<{ error?: string; payUrl?: string; lost?: boolean }> {
  if (!verifyInvite(slug, invite)) return { error: "Ce guide s'ouvre avec le lien que je t'envoie en message." };
  if (!UUID_RE.test(leadId)) return { error: "Remets ton email, je l'ai perdu en route.", lost: true };
  const limited = await checkRateLimit(`guide-pay:${await callerIp()}`, PRESETS.publish.limit, PRESETS.publish.windowSeconds);
  if (!limited.allowed) return { error: "Trop de tentatives, réessaie dans un instant." };
  try {
    const { data: lead } = await createAdminClient()
      .from("leads").select("id, email, source, newsletter_consent_at, origin_platform, origin_script_id, origin_referrer")
      .eq("id", leadId).eq("lead_magnet_slug", slug).maybeSingle();
    if (!lead?.email) return { error: "Remets ton email, je l'ai perdu en route.", lost: true };
    if (lead.source !== GUIDE_PENDING_SOURCE) return { error: "Tu as déjà payé ce guide. Le lien est dans tes emails." };
    const wanted = await getLeadMagnet(slug);
    if (!wanted?.isOfficial) return { error: "Contenu introuvable." };
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      locale: "fr",
      customer_email: lead.email as string,
      line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: GUIDE_PRICE_CENTS, product_data: { name: wanted.title } } }],
      metadata: saleMetadata({
        slug, newsletter: !!lead.newsletter_consent_at, leadId,
        platform: (lead.origin_platform as string | null) ?? null, scriptId: (lead.origin_script_id as string | null) ?? null, referrer: (lead.origin_referrer as string | null) ?? null,
      }),
      success_url: `${APP_URL}/api/guide-paye?session={CHECKOUT_SESSION_ID}`,
      cancel_url: `${APP_URL}/ressources/${encodeURIComponent(slug)}?lien=${encodeURIComponent(invite ?? "")}`,
    });
    return session.url ? { payUrl: session.url } : { error: "Le paiement ne s'ouvre pas, réessaie dans un instant." };
  } catch (e) {
    console.error("guide checkout:", e);
    return { error: "Le paiement ne s'ouvre pas, réessaie dans un instant." };
  }
}

/**
 * Sa réponse à « T'en es où avec la muscu ? » (lib/guide-answer.ts), rangée dans
 * la note du lead qu'elle vient de créer. L'identifiant n'est connu que d'elle,
 * la réponse vient d'une liste fermée, et une note du coach n'est jamais écrasée.
 */
export async function answerGuide(leadId: string, key: string): Promise<{ error?: string }> {
  const answer = guideAnswer(key);
  if (!answer || !UUID_RE.test(leadId)) return { error: "Réponse inconnue." };
  const limited = await checkRateLimit(`guide-answer:${await callerIp()}`, PRESETS.publish.limit, PRESETS.publish.windowSeconds);
  if (!limited.allowed) return { error: "Trop de tentatives, réessaie dans un instant." };
  try {
    const supabase = createAdminClient();
    const { data: lead } = await supabase.from("leads").select("id, coach_note").eq("id", leadId).gte("created_at", new Date(Date.now() - 86_400_000).toISOString()).maybeSingle();
    if (!lead || !canWriteAnswer(lead.coach_note as string | null)) return {};
    const { error } = await supabase.from("leads").update({ coach_note: answer.note }).eq("id", leadId);
    return error ? { error: "Erreur inattendue, réessaie." } : {};
  } catch {
    return { error: "Erreur inattendue, réessaie." };
  }
}

async function rememberGuide(slug: string) {
  const key = guideKey(slug);
  if (!key) return;
  (await cookies()).set(GUIDE_COOKIE, key, {
    path: guideCookiePath(slug),
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 365 * 86_400,
  });
}

/**
 * Rouvre un guide déjà demandé : clé du navigateur, ou clé du lien reçu par
 * email. Être connecté ne suffit pas (règle du 23/12/2026). Seul un coach lit
 * sans email : il doit relire ce qu'il envoie.
 */
export async function openGuide(slug: string, linkKey?: string | null): Promise<{ magnet: LeadMagnet | null; isCoach: boolean }> {
  const fromLink = verifyGuideKey(slug, linkKey);
  const known = fromLink || verifyGuideKey(slug, (await cookies()).get(GUIDE_COOKIE)?.value);
  const user = await getUser();
  const isCoach = user ? (await getProfile(user.id))?.role === "coach" : false;
  if (!known && !isCoach) return { magnet: null, isCoach };
  if (fromLink) await rememberGuide(slug);
  return { magnet: (await getLeadMagnet(slug)) ?? null, isCoach };
}
