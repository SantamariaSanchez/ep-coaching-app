import { createHmac, timingSafeEqual } from "node:crypto";
import { checklistPreview } from "@/lib/checklist-preview";
import type { LeadMagnet, GuideSection, QuizQuestion, LeadMagnetFormat } from "@/lib/lead-magnets";

// Règle d'Emmanuel (08/09 puis 23/12/2026) : être inscrit n'ouvre aucun guide.
// On arrive par le lien d'UN guide (envoyé après un commentaire sous un reel),
// on laisse son email, et on lit CE guide. Jamais les autres.
// La clé est signée par guide : celle du 131 n'ouvre pas le 798.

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
