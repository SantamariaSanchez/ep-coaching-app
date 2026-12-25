"use server";

import { captureLead } from "@/lib/lead-capture";
import { checkRateLimit, PRESETS } from "@/lib/rate-limit";
import { cookies, headers } from "next/headers";
import { getLeadMagnet, type LeadMagnet } from "@/lib/lead-magnets";
import { GUIDE_COOKIE, guideCookiePath, guideKey, verifyGuideKey, verifyInvite } from "@/lib/guide-access";
import { getProfile, getUser } from "@/utils/auth";
import type { LeadOriginInput } from "@/lib/lead-origin";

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
): Promise<{ error?: string; magnet?: LeadMagnet }> {
  // Le code du lien reçu en DM, donné par la page une fois l'accès vérifié :
  // sans lui, personne n'ouvre un guide en appelant cette action à la main.
  if (!verifyInvite(slug, invite)) {
    return { error: "Ce guide s'ouvre avec le lien que je t'envoie en message." };
  }
  // Masterclass Axe P : action publique, sans authentification, qui insère
  // en base via le client admin (RLS contournée) ET déclenche un envoi
  // d'email — strictement aucune limite avant ce fix. Même preset que les
  // autres envois d'email déclenchés par un utilisateur (5/h), par IP.
  const ip = await callerIp();
  const limited = await checkRateLimit(`lead-submit:${ip}`, PRESETS.email.limit, PRESETS.email.windowSeconds);
  if (!limited.allowed) {
    return { error: "Trop de tentatives, réessaie dans un instant." };
  }

  const trimmedEmail = email.trim();
  const trimmedPhone = phone.trim();

  if (!trimmedEmail) {
    return { error: "Mets ton email pour ouvrir le guide." };
  }
  if (!EMAIL_RE.test(trimmedEmail)) {
    return { error: "Cet email ne semble pas valide." };
  }
  const normalizedPhone = trimmedPhone ? normalizePhone(trimmedPhone) : null;
  if (trimmedPhone && !normalizedPhone) {
    return { error: "Ce numéro ne semble pas valide." };
  }

  const res = await captureLead({ slug, email: trimmedEmail, phone: normalizedPhone, origin, source: "ressources_public", newsletterOptIn: newsletterOptIn === true });
  if (res.error) return res;
  await rememberGuide(slug);
  return { magnet: await getLeadMagnet(slug) };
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
