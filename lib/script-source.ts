// D'où vient un script (24/12/2026). Constat : 68 scripts à tourner sur 121 avaient
// pour source « Claude », parce que le connecteur l'écrivait lui-même à chaque ajout.
// Les transcriptions étaient lues, transformées en règles, puis oubliées au moment
// d'écrire. Un reel ou une vidéo donne maintenant la fiche Notion et les phrases
// exactes dont il part, et on vérifie que son texte s'en sert vraiment.
// Le serveur ne lit pas Notion : que les phrases existent dans la fiche se contrôle
// avant, avec scripts/check-reel.mts. Fichier pur, testé.

import { digitsIn } from "./digits";
import { isRitualLine } from "./reel-series";

export type ScriptSource = { url: string; url2?: string; creator: string; passages: string[] };

export const SOURCE_MIN_PASSAGES = 2;
export const SOURCE_MAX_PASSAGES = 12;
/** Mots cités au total : moins, c'est une idée, pas un passage. */
export const SOURCE_MIN_WORDS = 40;
/**
 * Suites de 3 mots de la source qu'on doit retrouver dans le texte dit. Mesuré le
 * 24/12 : un reel parti de son passage en partage plus de 10, deux textes sans
 * rapport presque jamais plus de 2.
 */
export const SOURCE_MIN_SHARED = 5;
/**
 * Part des tournures citées qui restent telles quelles. Mesuré le 24/12 sur le même
 * passage : 20 % dans le reel plein de synonymes qu'Emmanuel a refusé, 76 % dans
 * celui qui garde les mots et change seulement le monde autour.
 */
export const SOURCE_MIN_KEPT = 0.4;
/** Au-delà, la situation de la personne qui regarde n'est plus dedans : c'est sa vidéo recopiée. */
export const SOURCE_MAX_RUN = 40;
/**
 * Part des mots dits qui ne viennent pas des passages cités. Mesuré le 25/12 sur 68
 * reels : 54 % au milieu du stock, plus de 75 % dans 7 reels, qui sonnaient presque
 * tous faux. C'est un repère, pas une preuve (un passage oublié dans la citation le
 * fait monter), donc le Studio ne refuse que les cas extrêmes. scripts/check-reel.mts
 * compare à la transcription entière et montre les phrases une par une.
 */
export const SOURCE_MAX_OWN = 0.75;

export const SCRIPT_SOURCE_RULE =
  `Champ source obligatoire (reel, YouTube et LinkedIn) : lien de la fiche Notion lue en entier, créateur, et ${SOURCE_MIN_PASSAGES} à ${SOURCE_MAX_PASSAGES} passages recopiés mot pour mot (${SOURCE_MIN_WORDS} mots au moins en tout). Garde ses mots EXACTS et leur ordre, jamais un synonyme : « complications » reste « complications ». Change seulement ce qui parle de son monde à lui (son métier, son argent), et parle à « tu » sans féminin ni masculin quand la phrase le permet. Un contenu « Argent et travail » garde le sujet tel quel : on enlève ses montants, ses clients et son histoire, on parle à tout le monde. Cite tout ce que tu reprends vraiment, sans recopier plus de ${SOURCE_MAX_RUN} mots d'affilée. La transcription ne fait pas une minute ? Complète avec une 2e fiche du même créateur sur le même sujet (lien_2), jamais avec tes phrases. Le créateur n'est jamais nommé dans le script.`;

const PLATFORMS = ["reel", "youtube", "linkedin"];
const words = (t: string): string[] => t.toLowerCase().normalize("NFC").replace(/[’']/g, " ").match(/[\p{L}\p{N}]+/gu) ?? [];

/** Texte ramené à ses mots : retrouve une citation malgré la ponctuation et les guillemets. */
export const flatWords = (t: string): string => ` ${words(t).join(" ")} `;

/** Un connecteur ouvert avant l'ajout du champ l'envoie en texte : on lit le JSON dedans. */
function fromText(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function cleanSource(input: unknown): ScriptSource | null {
  const raw = fromText(input);
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const passages = Array.isArray(r.passages) ? r.passages.map((p) => s(p, 1200)).filter(Boolean).slice(0, SOURCE_MAX_PASSAGES) : [];
  const url2 = s(r.lien_2, 300);
  return { url: s(r.lien, 300), ...(url2 ? { url2 } : {}), creator: s(r.createur, 80), passages };
}

export function isNotionPage(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && /(^|\.)notion\.(so|com|site)$/.test(u.hostname) && /[0-9a-f]{32}/i.test(u.pathname.replace(/-/g, ""));
  } catch {
    return false;
  }
}

// « il y a », « et c est » sont partout : une tournure a au moins un vrai mot.
const EMPTY = new Set("avec sans pour dans plus moins mais donc alors comme quand cette ceux elle elles nous vous leur leurs même tout tous toute toutes très bien fait faire être avoir était sont suis parce".split(" "));
const isReal = (w: string) => w.length >= 4 && !EMPTY.has(w);

/** Suites de 3 mots communes à la source et au texte, chacune comptée une fois. */
export function sharedPhrases(passages: string[], content: string): string[] {
  const text = flatWords(content);
  const found = new Set<string>();
  for (const p of passages) {
    const w = words(p);
    for (let i = 0; i + 3 <= w.length; i++) {
      const three = w.slice(i, i + 3);
      const g = three.join(" ");
      if (three.some(isReal) && text.includes(` ${g} `)) found.add(g);
    }
  }
  return [...found];
}

/** Part des suites de 3 mots de la source gardées telles quelles, de 0 à 1. */
export function keptShare(passages: string[], content: string): number {
  const text = flatWords(content);
  const grams = passages.flatMap((p) => { const w = words(p); return w.slice(0, -2).map((_, i) => ` ${w.slice(i, i + 3).join(" ")} `); });
  return grams.length ? grams.filter((g) => text.includes(g)).length / grams.length : 0;
}

/** La plus longue suite de mots recopiée telle quelle. */
export function longestCopy(passages: string[], content: string): string {
  const text = flatWords(content);
  let best: string[] = [];
  for (const p of passages) {
    const w = words(p);
    for (let i = 0; i < w.length; i++) {
      while (i + best.length < w.length && text.includes(` ${w.slice(i, i + best.length + 1).join(" ")} `)) best = w.slice(i, i + best.length + 1);
    }
  }
  return best.join(" ");
}

const pairs = (t: string): string[] => { const w = words(t); return w.slice(0, -1).map((x, i) => `${x} ${w[i + 1]}`); };

/** Les phrases où presque rien ne vient de la source (moins de 3 suites de 2 mots sur 10), et la part des mots dits qu'elles font. */
export function ownSentences(source: string[], content: string): { sentences: string[]; share: number } {
  const known = new Set(digitsIn(source).flatMap(pairs));
  const said = digitsIn(content).split(/(?<=[.!?…»])\s+|\n+/).map((x) => x.trim()).filter((x) => words(x).length >= 4);
  const sentences = said.filter((x) => { const p = pairs(x); return p.filter((g) => known.has(g)).length / p.length < 0.3; });
  const count = (list: string[]) => list.reduce((n, x) => n + words(x).length, 0);
  return { sentences, share: said.length ? count(sentences) / count(said) : 0 };
}

/** Où une citation tombe dans la transcription : son mot le plus rare, avec au moins un de ses voisins. */
function quoteSpots(whole: string[], quote: string): number[] {
  const q = words(quote);
  let best: number[] = [];
  q.forEach((w, i) => {
    if (!isReal(w)) return;
    const spots = whole.flatMap((x, at) => (x === w && ((i > 0 && whole[at - 1] === q[i - 1]) || (i + 1 < q.length && whole[at + 1] === q[i + 1])) ? [at] : []));
    if (spots.length && (!best.length || spots.length < best.length)) best = spots;
  });
  return best;
}

/** Au-delà, les 2 phrases ne font pas partie du même échange. */
const EXCHANGE_WORDS = 40;

/** 2 citations qui se suivent dans le script alors que la deuxième vient juste avant la première dans la transcription : une réponse que personne n'a faite (vu 2 fois le 26/12). */
export function swappedQuotes(transcript: string, content: string): [string, string][] {
  const whole = words(transcript);
  // La phrase forte mise en ouverture n'est pas une réplique : on regarde après la première ligne.
  const quotes = [...content.trim().replace(/^.*\n?/, "").matchAll(/«\s*([^»]+?)\s*»/g)].map((m) => ({ text: m[1], spots: quoteSpots(whole, m[1]) }));
  return quotes.slice(1).flatMap((b, i): [string, string][] => {
    const a = quotes[i];
    const gaps = a.spots.flatMap((x) => b.spots.map((y) => y - x));
    const nearest = (list: number[]) => Math.min(Infinity, ...list.map(Math.abs));
    const before = nearest(gaps.filter((g) => g < 0));
    return before <= EXCHANGE_WORDS && before < nearest(gaps.filter((g) => g > 0)) ? [[a.text, b.text]] : [];
  });
}

/** `story` : une histoire racontée à la 3e personne change presque tous les verbes, la part des mots à nous ne veut plus rien dire. Un rendez-vous du compte (« Je te traduis… ») reprend une forme, pas des phrases : pareil. */
export function sourceRefusal(platform: string | null | undefined, source: ScriptSource | null, content: string | null | undefined, story = false): string | null {
  if (!PLATFORMS.includes(platform ?? "") || !content) return null;
  const no = (why: string) => `Refusé : ${why} Rien n'a été enregistré.`;
  if (!source) return no(`ce script ne dit pas d'où il vient. ${SCRIPT_SOURCE_RULE}`);
  if (!isNotionPage(source.url)) return no("source.lien doit être le lien de la fiche Notion lue en entier (https://app.notion.com/p/…).");
  if (!source.creator || /^(claude|ia|emmanuel)/i.test(source.creator.replace(/^@/, ""))) return no("source.createur doit être la personne qui parle dans la transcription, jamais Claude ni Emmanuel.");
  if (source.url2 && !isNotionPage(source.url2)) return no("source.lien_2 doit être le lien d'une fiche Notion du même créateur, lue en entier.");
  const total = source.passages.reduce((n, p) => n + words(p).length, 0);
  if (source.passages.length < SOURCE_MIN_PASSAGES || total < SOURCE_MIN_WORDS) return no(`recopie ${SOURCE_MIN_PASSAGES} passages au moins et ${SOURCE_MIN_WORDS} mots en tout (ici ${source.passages.length} passage(s), ${total} mots).`);
  // Le script passe en chiffres tout seul (« deux » devient « 2 ») : la source aussi, le temps de comparer.
  const passages = digitsIn(source.passages);
  const spoken = digitsIn(content);
  const shared = sharedPhrases(passages, spoken);
  if (shared.length < SOURCE_MIN_SHARED) return no(`le texte ne se sert presque pas de sa source (${shared.length} tournure(s) en commun, ${SOURCE_MIN_SHARED} au moins). Repars des phrases du passage et change seulement le monde autour.`);
  const kept = keptShare(passages, spoken);
  if (kept < SOURCE_MIN_KEPT) return no(`seulement ${Math.round(kept * 100)} % des tournures du passage sont restées, ${SOURCE_MIN_KEPT * 100} % au moins. Tu as pris des synonymes : remets ses mots exacts, et change seulement ce qui parle de son monde à lui.`);
  const copy = longestCopy([passages.join(" ")], spoken);
  if (words(copy).length > SOURCE_MAX_RUN) return no(`${words(copy).length} mots recopiés d'affilée (« ${copy.slice(0, 120)}… »). Garde ses mots, sans synonyme, et mets la situation de la débutante au milieu.`);
  const own = ownSentences(source.passages, content);
  if (platform === "reel" && !story && !isRitualLine(content) && own.share > SOURCE_MAX_OWN) return no(`${Math.round(own.share * 100)} % des mots viennent de toi, ${SOURCE_MAX_OWN * 100} % au plus. C'est presque toujours là que ça sonne faux. Tes phrases : ${own.sentences.slice(0, 5).map((x) => `« ${x} »`).join(" ")} Coupe-les, remplace-les par celles de la transcription (cite tout ce que tu reprends), ou complète avec une 2e fiche du même créateur (lien_2).`);
  return null;
}

/** Texte rangé dans source_reference. Les renvois « lead_magnets:… » servent au suivi des leads : ils restent. */
export function sourceReference(source: ScriptSource, before?: string | null): string {
  const kept = (before ?? "").match(/lead_magnets:\S+/g) ?? [];
  return [`${source.creator} · ${source.url}`, ...(source.url2 ? [`${source.creator} · ${source.url2}`] : []), ...source.passages.map((p) => `« ${p} »`), ...kept].join("\n");
}

/** Un script a une source quand elle mène à une fiche Notion. La fiche du titre (lib/title-origin.ts) ne compte pas. */
export const hasRealSource = (ref: string | null | undefined): boolean => (ref ?? "").replace(/^Titre : .*$/gm, "").split(/\s+/).some(isNotionPage);

/** Une faute corrigée ou une phrase changée ne redemande pas la source : au moins 7 suites de 3 mots sur 10 sont restées. */
export function isSmallEdit(before: string | null | undefined, after: string): boolean {
  const w = words(before ?? "");
  if (w.length < 3) return false;
  const text = flatWords(after);
  const grams = w.slice(0, -2).map((_, i) => ` ${w.slice(i, i + 3).join(" ")} `);
  return grams.filter((g) => text.includes(g)).length / grams.length >= 0.7;
}

/** Schéma du champ « source », le même dans ajouter_script et modifier_script. */
export const SOURCE_SCHEMA = {
  type: "object",
  description: SCRIPT_SOURCE_RULE,
  properties: {
    lien: { type: "string", description: "Lien de la fiche Notion lue en entier" },
    lien_2: { type: "string", description: "Une 2e fiche du même créateur sur le même sujet, lue en entier, quand la première ne fait pas une minute" },
    createur: { type: "string", description: "La personne qui parle dans la transcription" },
    passages: { type: "array", items: { type: "string" }, description: "Les passages dont le texte part, recopiés mot pour mot, dans l'ordre" },
  },
} as const;
