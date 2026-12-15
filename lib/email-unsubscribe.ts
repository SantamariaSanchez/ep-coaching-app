import { createHmac, timingSafeEqual } from "node:crypto";

// Lien de désinscription personnel des emails non essentiels (relances,
// suggestions, newsletter). Signé : seul le lien reçu par la personne peut
// la désinscrire. La page /desinscription demande une confirmation par bouton,
// pour qu'un antivirus qui « visite » les liens d'un email ne désinscrive pas
// la personne à sa place.

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://ep-coaching.vercel.app";

function secret(): string | null {
  return process.env.UNSUBSCRIBE_SECRET || process.env.CRON_SECRET || null;
}

export function unsubscribeToken(userId: string, key: string | null = secret()): string | null {
  if (!key) return null;
  return createHmac("sha256", key).update(`unsubscribe:${userId}`).digest("base64url").slice(0, 32);
}

export function verifyUnsubscribeToken(userId: string, token: string, key: string | null = secret()): boolean {
  const expected = unsubscribeToken(userId, key);
  if (!expected || typeof token !== "string" || token.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(token));
}

/** Sans secret configuré, renvoie vers les paramètres de l'appli (connexion requise). */
export function unsubscribeUrl(userId: string): string {
  const t = unsubscribeToken(userId);
  if (!t) return `${APP_URL}/dashboard/client/parametres`;
  return `${APP_URL}/desinscription?u=${encodeURIComponent(userId)}&t=${t}`;
}

export function isMarketingOptedOut(profile: { marketing_emails_opt_out_at?: string | null } | null | undefined): boolean {
  return !!profile?.marketing_emails_opt_out_at;
}
