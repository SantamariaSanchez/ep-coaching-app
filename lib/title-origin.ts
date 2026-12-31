// D'où vient un titre (25/12/2026). Emmanuel : « y'a aucune vidéo qui a des
// résultats dans les transcriptions qui s'appelle comme ça, tu dois pas inventer,
// tout doit partir des transcriptions ». Le texte des reels partait bien d'une
// fiche, mais 66 titres sur 72 étaient de Claude. Un titre donne maintenant le vrai
// titre dont il part, et on vérifie qu'il en garde des mots.
// Fichier pur, testé.

import { digitsIn } from "./digits";
import { isNotionPage } from "./script-source";

export type TitleOrigin = { text: string; url: string };

/** Mots du titre qu'on doit retrouver dans le vrai titre. Mesuré sur 87 titres refaits à la main : le moins fidèle en garde 2 sur 7. */
export const TITLE_MIN_SHARED = 2;
export const TITLE_MIN_SHARE = 0.25;

export const TITLE_ORIGIN_RULE =
  "Un titre ne s'invente jamais. Pars d'un vrai titre d'une transcription Notion qui a marché (texte à l'écran, titre de la vidéo, première phrase de la légende, ou à défaut première phrase dite), de préférence celui de la fiche du reel, sinon un autre du même créateur ou de la page « Vrais titres et débuts des créatrices ». Garde ses mots et sa forme, change seulement ce qui parle de son monde à lui : « Ton plan 2027 en 12 semaines » devient « Ton physique 2027 en 12 semaines ». Recopie le vrai titre dans titre_origine, avec le lien de sa fiche.";

export const TITLE_ORIGIN_SCHEMA = {
  type: "object",
  description: `Obligatoire avec un nouveau titre de reel ou de vidéo YouTube. ${TITLE_ORIGIN_RULE}`,
  properties: {
    texte: { type: "string", description: "Le vrai titre, recopié mot pour mot. Langue étrangère : sa traduction mot à mot, suivie de « (traduit de l'anglais) »" },
    lien: { type: "string", description: "Lien de la fiche Notion où ce titre est écrit" },
  },
} as const;

export function cleanTitleOrigin(input: unknown): TitleOrigin | null {
  let raw = input;
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw); } catch { return null; }
  }
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const text = s(r.texte, 300);
  return text ? { text, url: s(r.lien, 300) } : null;
}

const flat = (t: string): string[] =>
  digitsIn(t).toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ").match(/[a-z0-9]+/g) ?? [];
/** « progresses » et « progresse », « chère » et « cher », « veux » et « veut », « musculation » et « muscu » : le même mot. */
function root(w: string): string {
  if (w.startsWith("muscu")) return "muscu";
  let r = w;
  while (r.length > 4 && /(e|s|x|r|nt)$/.test(r)) r = r.replace(/(nt|e|s|x|r)$/, "");
  return /^...[xts]$/.test(r) ? r.slice(0, 3) : r;
}
const LINK_WORDS = new Set("a de du des la le les un une et ou en l d c s t j m n y qu que qui ce ca au aux est es pas tu te ta ton tes je ne".split(" "));

/** Mots du titre déjà dans le vrai titre, et la part qu'ils font. */
export function sharedTitleWords(title: string, origin: string): { shared: string[]; share: number } {
  const from = new Set(flat(origin).map(root));
  const mine = flat(title);
  const shared = mine.filter((w) => from.has(root(w)));
  return { shared, share: mine.length ? shared.length / mine.length : 0 };
}

export function titleOriginRefusal(platform: string | null | undefined, title: string, origin: TitleOrigin | null): string | null {
  if (platform !== "reel" && platform !== "youtube") return null;
  const no = (why: string) => `Titre refusé, rien n'est enregistré : ${why}`;
  if (!origin) return no(`« ${title} » ne dit pas de quel vrai titre il part (titre_origine). ${TITLE_ORIGIN_RULE}`);
  if (!isNotionPage(origin.url)) return no("titre_origine.lien doit être le lien de la fiche Notion où ce titre est écrit (https://app.notion.com/p/…).");
  const { shared, share } = sharedTitleWords(title, origin.text);
  if (shared.length < TITLE_MIN_SHARED || share < TITLE_MIN_SHARE || !shared.some((w) => !LINK_WORDS.has(w))) {
    return no(`« ${title} » ne garde presque rien du vrai titre « ${origin.text} » (${shared.length} mot(s) en commun). Reprends sa forme et ses mots, et change seulement son monde à lui.`);
  }
  return null;
}

const LINE = /^Titre : .*$/m;

/** Ajoute ou remplace la ligne « Titre : » de source_reference. Elle reste en dernier : la première fiche est celle du texte. */
export function withTitleOrigin(reference: string | null | undefined, origin: TitleOrigin | null, before?: string | null): string | null {
  const line = origin ? `Titre : « ${origin.text} » · ${origin.url}` : (before ?? "").match(LINE)?.[0] ?? null;
  const rest = (reference ?? "").split("\n").filter((l) => l.trim() && !LINE.test(l));
  return [...rest, ...(line ? [line] : [])].join("\n") || null;
}
