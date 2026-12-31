import { extractCtaKeywords } from "@/lib/cta-keywords";
import { groupOf } from "@/lib/content-themes";
import { seasonOpen } from "@/lib/reel-season";

/**
 * L'ordre du Studio (25/12/2026). Le dernier écrit en premier donnait 3 reels de
 * suite tirés du même créateur, 2 reels de suite sur le ventre, 5 avis d'affilée :
 * à l'écran, le même compte qui se répète. Un compte se reconnaît à un mélange
 * régulier, donc chaque reel est choisi en regardant ceux juste avant.
 *
 * Le plus récent part devant (c'est le mieux écrit), sauf s'il vient du même
 * créateur, parle du même sujet, a le même format ou envoie vers le même guide
 * que les précédents. Fichier pur, testé.
 */
export interface MixRow {
  id: string;
  title?: string | null;
  platform?: string | null;
  pillar?: string | null;
  content?: string | null;
  cta?: string | null;
  source_reference?: string | null;
  created_at: string;
  updated_at?: string | null;
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** De quoi parle le titre. 2 reels voisins ne partagent aucun de ces sujets quand c'est possible. */
const TOPICS: [string, RegExp][] = [
  ["plaisir", /resto|cookie|pizza|burger|cheat|chocolat|gateau|dessert|apero|les fetes|\bnoel\b|fade|assiette/],
  ["ventre", /ventre|taille|sablier|abdos/],
  ["autres", /copine|copain|\bmec\b|ennuyeuse|juges|rigole|\bregards?\b|seule|les autres/],
  ["debuter", /peur|commenc|premiere|debut|janvier|choisir|choisis/],
  ["tenir", /temps|envie|annule|demain|tete|tenir|moitie|motivation|semaine sans/],
  ["faim", /proteine|\bfaim\b|dalle|manger plus|manges|mange tout/],
  ["vente", /\bpubs?\b|vend|promis|expert|coach|poudre|conseils|strict|jeune|sans sucre|bloque/],
  ["poids", /kilos?\b|poids|maigri|grossi|se voit pas|trop lentement|metabolisme/],
  ["seance", /haltere|progress|programme|cours collectifs|cardio|marche|course|fessiers|seance|series?\b|muscu expliquee/],
  ["miroir", /miroir|moche|photo|heureuse|physique/],
];
export const reelTopics = (title: string | null | undefined): string[] => {
  const t = plain(title ?? "");
  return TOPICS.filter(([, re]) => re.test(t)).map(([id]) => id);
};

/** Le créateur d'origine, écrit de plusieurs façons (« Ange-Marie (YouTube) », « @angemarie_hdd »). */
export function sourceCreator(ref: string | null | undefined): string | null {
  const first = (ref ?? "").split("\n")[0];
  if (!first.includes(" · http")) return null;
  const name = plain(first.split(" · ")[0].replace(/\([^)]*\)/g, "")).replace(/[^a-z0-9]/g, "");
  return name || null;
}
const sameCreator = (a: string | null, b: string | null) => !!a && !!b && (a.startsWith(b) || b.startsWith(a));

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

/** Ce que coûte de mettre `row` juste après `before` (le plus proche en premier). */
function cost(row: Facts, before: Facts[]): number {
  let c = row.season ? -4 : 0;
  before.slice(0, 6).forEach((b, i) => {
    if (sameCreator(row.creator, b.creator)) c += [9, 6, 3, 2][i] ?? 0;
    if (i < 2 && row.topics.some((t) => b.topics.includes(t))) c += i === 0 ? 5 : 2;
    if (row.series && row.series === b.series) c += [4, 1.5][i] ?? 0;
    if (row.guide && row.guide === b.guide) c += 4;
  });
  if (before[0]) {
    if (!row.lead && !before[0].lead) c += 2;
    if (row.platform !== "reel" && row.platform === before[0].platform) c += 4;
  }
  return c;
}

type Facts = { creator: string | null; topics: string[]; series: string | null; guide: string | null; lead: boolean; platform: string; season: boolean };
const facts = (r: MixRow, now: Date): Facts => ({
  creator: sourceCreator(r.source_reference),
  topics: reelTopics(r.title),
  series: groupOf(r.pillar),
  guide: extractCtaKeywords(`${r.cta ?? ""}\n${r.content ?? ""}`)[0] ?? null,
  lead: hasGuideCta(r),
  platform: r.platform ?? "reel",
  season: seasonOpen(r.content, now),
});

const RECENCY = 0.15; // Une place gagnée pour un meilleur mélange, pas un script qui remonte de tout en bas.
const last = (r: MixRow) => r.updated_at ?? r.created_at;

/** `before` : ce qui vient juste avant dans la liste, dans l'ordre où ça passe. */
export function mixScripts<T extends MixRow>(rows: T[], now: Date = new Date(), before: MixRow[] = []): T[] {
  const left = rows.slice().sort((a, b) => last(b).localeCompare(last(a))).map((row, i) => ({ row, i, f: facts(row, now) }));
  const trail = before.slice(-6).reverse().map((r) => facts(r, now));
  const out: T[] = [];
  while (left.length) {
    let best = 0;
    let bestCost = Infinity;
    left.forEach((x, k) => {
      const c = cost(x.f, trail) + (x.i - out.length) * RECENCY;
      if (c < bestCost) { best = k; bestCost = c; }
    });
    const [pick] = left.splice(best, 1);
    out.push(pick.row);
    trail.unshift(pick.f);
    trail.length = Math.min(trail.length, 6);
  }
  return out;
}
