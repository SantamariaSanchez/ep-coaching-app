import { createHmac, timingSafeEqual } from "node:crypto";
import { checklistPreview } from "@/lib/checklist-preview";
import type { LeadMagnet, GuideSection, QuizQuestion, LeadMagnetFormat } from "@/lib/lead-magnets";

// Règle d'Emmanuel (08/09, 23/12 puis 25/12/2026) : un guide s'ouvre SEULEMENT
// avec le lien qu'il envoie en DM à quelqu'un qui a commenté le numéro. Ni le
// site, ni l'appli, ni une recherche, ni un post ne l'ouvrent, et le numéro tapé
// à la main non plus : le lien porte un code signé pour ce guide.
// Ensuite elle laisse son email et lit CE guide. Jamais les autres.

function secret(): string | null {
  return process.env.UNSUBSCRIBE_SECRET || process.env.CRON_SECRET || null;
}

export function guideKey(slug: string, key: string | null = secret()): string | null {
  if (!key) return null;
  return createHmac("sha256", key).update(`guide:${slug}`).digest("base64url").slice(0, 32);
}

export function verifyGuideKey(slug: string, given: unknown, key: string | null = secret()): boolean {
  const expected = guideKey(slug, key);
  if (!expected || typeof given !== "string") return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Lien personnel (email de livraison, relances) : rouvre le guide déjà demandé. */
export function guideUrlWithKey(appUrl: string, slug: string, src?: string): string {
  const params = new URLSearchParams();
  if (src) params.set("src", src);
  const k = guideKey(slug);
  if (k) params.set("cle", k);
  const query = params.toString();
  return `${appUrl}/ressources/${encodeURIComponent(slug)}${query ? `?${query}` : ""}`;
}

/** Le code du lien envoyé en DM : 8 lettres ou chiffres, différents pour chaque guide. */
export function inviteCode(slug: string, key: string | null = secret()): string | null {
  if (!key) return null;
  const bytes = createHmac("sha256", key).update(`invitation:${slug}`).digest();
  return Array.from(bytes.subarray(0, 8), (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
}

export function verifyInvite(slug: string, given: unknown, key: string | null = secret()): boolean {
  const expected = inviteCode(slug, key);
  if (!expected || typeof given !== "string") return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given.trim().toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

/** La page du guide avec le début et le prix : ce que voit quelqu'un qui n'a pas payé. */
export function guideInviteUrl(appUrl: string, slug: string, src?: string): string {
  const params = new URLSearchParams();
  if (src) params.set("src", src);
  const code = inviteCode(slug);
  if (code) params.set("lien", code);
  const query = params.toString();
  return `${appUrl}/ressources/${encodeURIComponent(slug)}${query ? `?${query}` : ""}`;
}

/** Le lien à envoyer en DM : ep-coaching.vercel.app/g/577-k3f9x2ab. Réservé aux écrans du coach. */
export function guideDmLink(appUrl: string, slug: string, keyword: string): string {
  const code = inviteCode(slug);
  return `${appUrl.replace(/\/$/, "")}/g/${encodeURIComponent(keyword)}${code ? `-${code}` : ""}`;
}

/** « 577-k3f9x2ab » : le numéro et son code. Sans code, `code` est null. */
export function parseGuideCode(raw: string): { keyword: string; code: string | null } {
  const m = raw.trim().match(/^(.+)-([a-z0-9]{8})$/i);
  return m ? { keyword: m[1], code: m[2].toLowerCase() } : { keyword: raw.trim(), code: null };
}

/**
 * Le navigateur intégré d'Instagram n'a pas de barre d'adresse : on n'y arrive
 * sur un guide que par un lien reçu là. Les liens sans code envoyés en DM avant
 * le 25/12/2026 continuent donc de s'ouvrir, et seulement là.
 */
export function openedFromInstagram(userAgent: string | null | undefined): boolean {
  return /\bInstagram\b/.test(userAgent ?? "");
}

export const GUIDE_COOKIE = "ep-guide";
/** Envoyé seulement sur la page de ce guide. */
export const guideCookiePath = (slug: string) => `/ressources/${slug}`;

interface TeaserBase {
  slug: string;
  title: string;
  hook: string;
  category: string;
  readTime: string;
  icon: string;
  format: LeadMagnetFormat;
  intro: string;
}
export type GuideTeaser =
  | (TeaserBase & { format: "guide"; firstSection: GuideSection | null; nextHeadings: string[] })
  | (TeaserBase & { format: "checklist"; previewItems: string[]; remaining: number })
  | (TeaserBase & { format: "quiz"; questions: QuizQuestion[] });

/** Ce que la page publique reçoit avant l'email. Le reste ne quitte pas le serveur. */
export function toTeaser(m: LeadMagnet): GuideTeaser {
  const base = { slug: m.slug, title: m.title, hook: m.hook, category: m.category, readTime: m.readTime, icon: m.icon, intro: m.intro ?? "" };
  if (m.format === "guide") {
    return { ...base, format: "guide", firstSection: m.sections[0] ?? null, nextHeadings: m.sections.slice(1).map((s) => s.heading) };
  }
  if (m.format === "checklist") {
    const { items, remaining } = checklistPreview(m.groups);
    return { ...base, format: "checklist", previewItems: items, remaining };
  }
  return { ...base, format: "quiz", questions: m.questions };
}
