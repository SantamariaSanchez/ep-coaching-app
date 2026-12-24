// D'où vient un script (24/12/2026). Constat : 68 scripts à tourner sur 121 avaient
// pour source « Claude », parce que le connecteur l'écrivait lui-même à chaque ajout.
// Les transcriptions étaient lues, transformées en règles, puis oubliées au moment
// d'écrire. Un reel ou une vidéo donne maintenant la fiche Notion et les phrases
// exactes dont il part, et on vérifie que son texte s'en sert vraiment.
// Le serveur ne lit pas Notion : que les phrases existent dans la fiche se contrôle
// avant, avec scripts/check-reel.mts. Fichier pur, testé.

import { digitsIn } from "./digits";

export type ScriptSource = { url: string; creator: string; passages: string[] };

export const SOURCE_MIN_PASSAGES = 2;
export const SOURCE_MAX_PASSAGES = 8;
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
/** Au-delà, la situation de la débutante n'est plus dedans : c'est sa vidéo recopiée. */
export const SOURCE_MAX_RUN = 40;

export const SCRIPT_SOURCE_RULE =
  `Champ source obligatoire (reel, YouTube et LinkedIn) : lien de la fiche Notion lue en entier, créateur, et ${SOURCE_MIN_PASSAGES} à ${SOURCE_MAX_PASSAGES} passages recopiés mot pour mot (${SOURCE_MIN_WORDS} mots au moins en tout). Garde ses mots EXACTS et leur ordre, jamais un synonyme : « complications » reste « complications ». Change seulement ce qui parle de son monde à lui (son métier, son argent) et passe au féminin. Ne cite que ce que tu reprends vraiment, sans recopier plus de ${SOURCE_MAX_RUN} mots d'affilée. Le créateur n'est jamais nommé dans le script.`;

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
  return { url: s(r.lien, 300), creator: s(r.createur, 80), passages };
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

export function sourceRefusal(platform: string | null | undefined, source: ScriptSource | null, content: string | null | undefined): string | null {
  if (!PLATFORMS.includes(platform ?? "") || !content) return null;
  const no = (why: string) => `Refusé : ${why} Rien n'a été enregistré.`;
  if (!source) return no(`ce script ne dit pas d'où il vient. ${SCRIPT_SOURCE_RULE}`);
  if (!isNotionPage(source.url)) return no("source.lien doit être le lien de la fiche Notion lue en entier (https://app.notion.com/p/…).");
  if (!source.creator || /^(claude|ia|emmanuel)/i.test(source.creator.replace(/^@/, ""))) return no("source.createur doit être la personne qui parle dans la transcription, jamais Claude ni Emmanuel.");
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
  return null;
}

/** Texte rangé dans source_reference. Les renvois « lead_magnets:… » servent au suivi des leads : ils restent. */
export function sourceReference(source: ScriptSource, before?: string | null): string {
  const kept = (before ?? "").match(/lead_magnets:\S+/g) ?? [];
  return [`${source.creator} · ${source.url}`, ...source.passages.map((p) => `« ${p} »`), ...kept].join("\n");
}

/** Un script a une source quand elle mène à une fiche Notion. */
export const hasRealSource = (ref: string | null | undefined): boolean => (ref ?? "").split(/\s+/).some(isNotionPage);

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
    createur: { type: "string", description: "La personne qui parle dans la transcription" },
    passages: { type: "array", items: { type: "string" }, description: "Les passages dont le texte part, recopiés mot pour mot, dans l'ordre" },
  },
} as const;
