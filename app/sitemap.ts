import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo-entity";
import { PUBLIC_PAGES } from "@/lib/public-pages";

// Plan du site : les pages lisibles sans compte, voir lib/public-pages.ts.
export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PAGES.map(({ path, updated, changeFrequency, priority }) => ({
    url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
    lastModified: updated,
    changeFrequency,
    priority,
  }));
}
