import { getContentFormat } from "@/lib/content-formats";
import { isWrittenPlatform } from "@/lib/written-content";
import { extractCtaKeywords } from "@/lib/cta-keywords";
import { realProblemsFirst } from "@/lib/reel-topics";
import { seasonFirst } from "@/lib/reel-season";

// Session de tournage (18/11) : une seule source de vérité pour « prêt à
// tourner » et pour l'ordre, utilisée par le Studio (bouton « Tourner ») et
// par le connecteur Claude (plan_de_tournage).
//
// Ordre : les scripts du même format s'enchaînent (tous les face caméra,
// puis tous les B-roll…) pour ne régler le téléphone qu'une fois par type de
// plan. Les groupes suivent l'ordre du script le plus ancien de chaque format ;
// dans un groupe, du plus ancien au plus récent (on vide le vieux stock).
// Exception (26/11, 0 lead) : dans un groupe, les scripts qui envoient vers un
// guide (« commente NNN ») passent devant. Une vidéo sans guide ne peut pas
// créer de lead, et environ 80 reels du stock sur 179 n'avaient ni guide ni audit.
// Les reels dont le sujet est un exercice passent à la fin de leur groupe
// (22/12/2026, voir lib/reel-topics.ts). Les reels liés à une date (Noël,
// janvier) passent devant tout le reste tant qu'il est temps (lib/reel-season.ts).

export interface ShootableScript {
  id: string;
  title?: string | null;
  platform?: string | null;
  created_at: string;
  content_format?: string | null;
  cta?: string | null;
  content?: string | null;
}

/**
 * Vrai si la vidéo a un chemin vers un lead ou un appel : un guide
 * (« commente 822 »), un mot géré à la main (« commente COACHING », « APPLI »)
 * ou l'Audit Stratégique. Une simple question en commentaire ne compte pas.
 */
export function hasGuideCta(s: { cta?: string | null; content?: string | null }): boolean {
  const text = `${s.cta ?? ""}\n${s.content ?? ""}`;
  if (extractCtaKeywords(text).length > 0) return true;
  return /\baudit\b/i.test(s.cta ?? "");
}

/** Script vidéo prêt : à tourner, avec un vrai texte, ni post écrit ni format sans vidéo. */
export function isFilmableScript(s: { status: string; platform: string | null; content_format?: string | null; content: string | null }): boolean {
  return s.status === "a_tourner" && !!s.content?.trim() && !isWrittenPlatform(s.platform) && getContentFormat(s.content_format).filmed;
}

export function shootingOrder<T extends ShootableScript>(scripts: T[], now: Date = new Date()): T[] {
  const byAge = scripts.slice().sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  const groups = new Map<string, T[]>();
  for (const s of byAge) {
    // Même clé que l'affichage : un format absent est un face caméra.
    const key = getContentFormat(s.content_format).id;
    const g = groups.get(key);
    if (g) g.push(s);
    else groups.set(key, [s]);
  }
  // Tri stable : l'ordre d'ancienneté est gardé à l'intérieur de chaque moitié.
  const ordered = Array.from(groups.values()).flatMap((g) => realProblemsFirst([...g.filter(hasGuideCta), ...g.filter((x) => !hasGuideCta(x))]));
  return seasonFirst(ordered, now);
}
