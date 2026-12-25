import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo-entity";

// Sitemap des pages publiques (audit SEO 2026-09-16, repris le 2026-10-14) :
// toutes les pages lisibles sans compte. Aucun guide : ils s'ouvrent par le
// lien envoyé en DM (règle du 25/12/2026). Pages légales exclues (noindex
// depuis le 2026-10-13), comme tout ce qui est derrière la connexion.
export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/a-propos`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/coach-sportif-annecy`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/outils`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/diagnostic`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/coachs`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/reussites`, lastModified: now, changeFrequency: "weekly", priority: 0.5 },
    { url: `${SITE_URL}/bio`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE_URL}/support`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];
}
