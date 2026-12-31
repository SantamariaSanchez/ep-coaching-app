import { PUBLIC_PAGES } from "@/lib/public-pages";
import { SHOWCASE_URL, SITE_URL } from "@/lib/seo-entity";

// IndexNow : une seule adresse prévient Bing, et donc les IA qui cherchent avec
// Bing, qu'une page a changé. Google n'y participe pas, il lit le plan du site.
// La clé est publique par principe : le fichier <clé>.txt à la racine de chaque
// site prouve qu'il est à nous.
export const INDEXNOW_KEY = "3f9c1a7e5b2d4c86a0e1f7d95b3c2a48";
const ENDPOINT = "https://api.indexnow.org/indexnow";
/** On annonce une page pendant la semaine qui suit son changement, pas après. */
const FRESH_DAYS = 7;

export interface IndexNowPayload {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
}

function isFresh(updated: string, today: string): boolean {
  const days = (Date.parse(today) - Date.parse(updated)) / 86_400_000;
  return days >= 0 && days <= FRESH_DAYS;
}

/** Les pages de l'appli changées depuis moins d'une semaine, ou rien. */
export function appPayload(today: string, pages = PUBLIC_PAGES): IndexNowPayload | null {
  const urlList = pages.filter((p) => isFresh(p.updated, today)).map((p) => (p.path === "/" ? SITE_URL : `${SITE_URL}${p.path}`));
  return urlList.length ? { host: new URL(SITE_URL).host, key: INDEXNOW_KEY, keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`, urlList } : null;
}

/** Les pages du site vitrine, lues dans son propre plan. */
export function showcasePayload(sitemapXml: string, today: string): IndexNowPayload | null {
  const urlList = [...sitemapXml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)]
    .filter(([, loc, lastmod]) => loc.startsWith(SHOWCASE_URL) && isFresh(lastmod.slice(0, 10), today))
    .map(([, loc]) => loc);
  return urlList.length ? { host: new URL(SHOWCASE_URL).host, key: INDEXNOW_KEY, keyLocation: `${SHOWCASE_URL}${INDEXNOW_KEY}.txt`, urlList } : null;
}

async function send(payload: IndexNowPayload | null): Promise<number> {
  if (!payload) return 0;
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`IndexNow ${res.status} pour ${payload.host}`);
  return payload.urlList.length;
}

/** Une fois par jour (app/api/cron/sync-pubmed). Ne lève jamais : ce n'est
 * qu'une annonce, elle ne doit pas arrêter le reste de la tâche. */
export async function announceFreshPages(today: string): Promise<{ sent: number; errors: string[] }> {
  const jobs = [
    async () => send(appPayload(today)),
    async () => {
      const res = await fetch(`${SHOWCASE_URL}sitemap.xml`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(`plan du site vitrine : ${res.status}`);
      return send(showcasePayload(await res.text(), today));
    },
  ];
  const results = await Promise.allSettled(jobs.map((job) => job()));
  return {
    sent: results.reduce((n, r) => n + (r.status === "fulfilled" ? r.value : 0), 0),
    errors: results.flatMap((r) => (r.status === "rejected" ? [r.reason instanceof Error ? r.reason.message : "erreur inconnue"] : [])),
  };
}
