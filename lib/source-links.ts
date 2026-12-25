// Liens de bio et de mail qui disent d'où vient la visite (C64, point 3) :
// ep-coaching.vercel.app/s/instagram, /s/linkedin/ressources, /s/mail/auth/client.
// Redirige vers la page publique demandée avec ?src=<réseau>, lu par
// VisitBeacon (tunnel de la page Leads) et par les guides (origine du lead).
// Fichier pur, testé.

export const SOURCES: Record<string, string> = {
  instagram: "instagram",
  insta: "instagram",
  ig: "instagram",
  tiktok: "tiktok",
  tt: "tiktok",
  linkedin: "linkedin",
  li: "linkedin",
  youtube: "youtube",
  yt: "youtube",
  threads: "threads",
  mail: "brevo",
  email: "brevo",
  brevo: "brevo",
  whatsapp: "whatsapp",
  // Site vitrine (GitHub Pages) : ses boutons d'audit passent par /s/site/audit
  // pour que les clics venus du site soient comptés (16/12/2026).
  site: "site",
  // Page d'accueil publique de l'appli : ses boutons d'audit passaient tout
  // droit sur Calendly (non comptés) ; ils passent par /s/app/audit.
  app: "app",
  // Invitation envoyée depuis les contacts, dans l'appli Android.
  ami: "ami",
};

// Le lien de bio d'un réseau de vidéos courtes arrive sur /bio (25/12/2026) :
// elle vient d'un reel qui a donné un numéro de guide, la case est là. Ailleurs,
// c'est la page d'accueil qui vend l'appli.
const LANDING: Record<string, string> = { instagram: "/bio", tiktok: "/bio" };

/** Cible interne sûre (jamais un autre site), avec la source ajoutée ; null si la source est inconnue. */
export function sourceRedirect(source: string, segments: string[] = []): string | null {
  const src = SOURCES[source.toLowerCase()];
  if (!src) return null;
  const clean = segments
    .map((s) => decodeURIComponent(s))
    .filter((s) => /^[a-z0-9_-]{1,80}$/i.test(s));
  if (clean.length !== segments.length) return `/?src=${src}`;
  const path = clean.length ? `/${clean.join("/")}` : LANDING[src] ?? "/";
  if (path.startsWith("/dashboard") || path.startsWith("/api") || path.startsWith("/equipe")) return `/?src=${src}`;
  return `${path}?src=${src}`;
}

// Lien de bio vers l'audit (24/11) : la bio Instagram envoyait tout droit sur
// Calendly, donc aucun clic n'était compté. /s/instagram/audit compte le clic
// (page « /s/audit » dans page_visits, avec la source) puis renvoie vers la
// page de réservation, avec utm_source pour que Calendly garde l'origine.
export const AUDIT_BOOKING_URL = "https://calendly.com/peccoux-manu/audit-strategique";
export const AUDIT_CLICK_PATH = "/s/audit";

/** Vrai si le lien suivi demande la réservation de l'audit (/s/<réseau>/audit). */
export function isAuditLink(segments: string[] = []): boolean {
  return segments.length === 1 && segments[0].toLowerCase() === "audit";
}

// Canal vu dans Calendly : un lien de bio par défaut, sinon le vrai support.
const UTM_MEDIUM: Record<string, string> = { site: "site", app: "app", brevo: "email", whatsapp: "message" };

/** Adresse Calendly avec la source ; null si la source est inconnue. */
export function auditRedirect(source: string): string | null {
  const src = SOURCES[source.toLowerCase()];
  if (!src) return null;
  const url = new URL(AUDIT_BOOKING_URL);
  url.searchParams.set("utm_source", src);
  url.searchParams.set("utm_medium", UTM_MEDIUM[src] ?? "bio");
  return url.toString();
}

/** Calendly avec le prénom, le nom et l'email déjà donnés à l'inscription dans l'appli. */
export function auditPrefilled(fullName: string, email: string): string {
  const url = new URL(auditRedirect("app")!);
  const name = fullName.trim().replace(/\s+/g, " ").slice(0, 120);
  if (name) url.searchParams.set("name", name);
  if (email.trim()) url.searchParams.set("email", email.trim().slice(0, 200));
  return url.toString();
}

/** Lien d'audit suivi, absolu, à coller hors de l'appli (mail, description) : le clic est compté. */
export function trackedAuditUrl(source: string, origin = "https://ep-coaching.vercel.app"): string {
  const key = SOURCES[source.toLowerCase()] ? source.toLowerCase() : "site";
  return `${origin}/s/${key}/audit`;
}

// Clics des autres liens suivis (22/12/2026) : ils n'étaient comptés que par la
// page d'arrivée, dans le navigateur. Un clic perdu avant l'affichage était
// invisible : impossible de savoir si un post ne fait pas cliquer ou si la page
// perd les gens. Chemin « /s/ressources/<guide> » (jamais une visite : /s est exclu).
export function trackedClickPath(segments: string[] = [], source = "app"): string {
  const target = (sourceRedirect(source, segments) ?? "/").split("?")[0];
  return (target === "/" ? "/s/accueil" : `/s${target}`).slice(0, 200);
}

export interface TrackedClickRow {
  path: string;
  utm_source: string | null;
}

/** Clics groupés par réseau et page, les plus cliqués d'abord (page Leads). */
export function groupTrackedClicks(rows: TrackedClickRow[]): { source: string; path: string; clicks: number }[] {
  const m = new Map<string, { source: string; path: string; clicks: number }>();
  for (const r of rows) {
    const source = r.utm_source ?? "autre";
    const path = r.path.replace(/^\/s\//, "");
    const e = m.get(`${source} ${path}`) ?? { source, path, clicks: 0 };
    e.clicks += 1;
    m.set(`${source} ${path}`, e);
  }
  return [...m.values()].sort((a, b) => b.clicks - a.clicks || a.path.localeCompare(b.path));
}

// LinkedIn = canal n°1 pour amener des leads sur l'appli (décision d'Emmanuel,
// 16/12/2026). Du 11/11 au 18/12, environ 290 posts marqués publiés et 0 lead :
// l'inscription avec mot de passe, demandée à quelqu'un qui découvre, ne
// convertissait pas. Depuis le 22/12, un post = un problème = le guide gratuit
// qui le résout (l'email laissé devient un lead avec l'origine LinkedIn, et le
// guide dit quel post l'a amené). L'inscription directe reste permise.
export const LINKEDIN_APP_URL = "https://ep-coaching.vercel.app/s/linkedin/auth/client";
export const LINKEDIN_GUIDE_URL = "https://ep-coaching.vercel.app/s/linkedin/ressources/";
