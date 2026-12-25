// Les pages publiques à faire connaître des moteurs, avec le jour où leur texte
// a vraiment changé. Google ignore une date qui bouge toute seule à chaque
// visite : on la change à la main quand on réécrit la page. Le plan du site
// (app/sitemap.ts) et l'annonce à Bing (lib/indexnow.ts) lisent cette liste.
//
// Les pages « Réponses » s'ajoutent toutes seules, avec leur propre date.
//
// Aucun guide : ils s'ouvrent par le lien envoyé en DM (règle du 25/12/2026).
// Aucune page légale (noindex depuis le 13/10/2026).
import { ANSWER_PAGES } from "@/lib/answer-pages";

export interface PublicPageEntry {
  path: string;
  updated: string;
  changeFrequency: "weekly" | "monthly" | "yearly";
  priority: number;
}

export const PUBLIC_PAGES: PublicPageEntry[] = [
  { path: "/", updated: "2026-12-26", changeFrequency: "weekly", priority: 1 },
  { path: "/a-propos", updated: "2026-12-26", changeFrequency: "monthly", priority: 0.9 },
  { path: "/reponses", updated: ANSWER_PAGES.map((x) => x.updated).sort().at(-1)!, changeFrequency: "weekly", priority: 0.9 },
  ...ANSWER_PAGES.map((x) => ({ path: `/reponses/${x.slug}`, updated: x.updated, changeFrequency: "monthly" as const, priority: 0.8 })),
  { path: "/coach-sportif-annecy", updated: "2026-12-26", changeFrequency: "monthly", priority: 0.9 },
  { path: "/coachs", updated: "2026-12-26", changeFrequency: "monthly", priority: 0.8 },
  { path: "/outils", updated: "2026-12-26", changeFrequency: "monthly", priority: 0.7 },
  { path: "/diagnostic", updated: "2026-12-26", changeFrequency: "monthly", priority: 0.7 },
  { path: "/reussites", updated: "2026-12-26", changeFrequency: "weekly", priority: 0.5 },
  { path: "/bio", updated: "2026-12-26", changeFrequency: "monthly", priority: 0.4 },
  { path: "/support", updated: "2026-12-26", changeFrequency: "yearly", priority: 0.3 },
];
