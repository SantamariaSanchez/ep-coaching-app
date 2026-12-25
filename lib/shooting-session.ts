import { getContentFormat } from "@/lib/content-formats";
import { isWrittenPlatform } from "@/lib/written-content";
import { realProblemsFirst } from "@/lib/reel-topics";
import { seasonFirst } from "@/lib/reel-season";
import { mixScripts, type MixRow } from "@/lib/reel-mix";

// Session de tournage (18/11) : une seule source de vérité pour « prêt à
// tourner » et pour l'ordre, utilisée par la liste du Studio et par le
// connecteur Claude (plan_de_tournage).
//
// Ordre : les scripts du même format s'enchaînent pour ne régler le téléphone
// qu'une fois par type de plan. Dans un format, le mélange du compte
// (lib/reel-mix.ts, 25/12/2026) : le plus récent d'abord, jamais 2 de suite du
// même créateur, du même sujet ou sans guide quand on peut l'éviter. Avant, le
// plus ancien passait devant : c'est celui qu'Emmanuel n'avait pas voulu tourner.
// Les reels dont le sujet est un exercice passent à la fin de leur groupe
// (22/12/2026, voir lib/reel-topics.ts). Les reels liés à une date (Noël,
// janvier) passent devant tout le reste tant qu'il est temps (lib/reel-season.ts).

export interface ShootableScript extends MixRow {
  content_format?: string | null;
  status?: string | null;
}

/** Script vidéo prêt : à tourner, avec un vrai texte, ni post écrit ni format sans vidéo. */
export function isFilmableScript(s: { status: string; platform: string | null; content_format?: string | null; content: string | null }): boolean {
  return s.status === "a_tourner" && !!s.content?.trim() && !isWrittenPlatform(s.platform) && getContentFormat(s.content_format).filmed;
}

/** Tout dans un seul ordre (la liste du Studio) : la saison, puis le mélange. */
export const studioOrder = <T extends ShootableScript>(scripts: T[], now: Date = new Date()): T[] =>
  seasonFirst(scripts, now, (rows, before) => realProblemsFirst(mixScripts(rows, now, before)));

export function shootingOrder<T extends ShootableScript>(scripts: T[], now: Date = new Date()): T[] {
  const groups = new Map<string, T[]>();
  // Même clé que l'affichage : un format absent est un face caméra.
  for (const s of studioOrder(scripts, now)) {
    const key = getContentFormat(s.content_format).id;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  // Le plus gros groupe d'abord : un seul réglage pour le plus de vidéos.
  const ordered = [...groups.values()].sort((a, b) => b.length - a.length).flat();
  return seasonFirst(ordered, now);
}
