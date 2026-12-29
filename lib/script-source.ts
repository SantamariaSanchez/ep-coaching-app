// Ce qu'un script a appris, et de qui.
// 24/12/2026 : 68 scripts sur 121 n'avaient aucune source, les transcriptions étaient
// lues puis oubliées. 29/12/2026, Emmanuel : « c'est pas les transcriptions qui donnent
// des scripts, faut pas reprendre exactement les mêmes phrases ». Un script donne donc
// les fiches lues et la leçon qu'il en tire. Ses phrases sont à lui : lib/copy-check.ts
// refuse un texte recopié. Fichier pur, testé.

export type ScriptSource = { url: string; url2?: string; url3?: string; creator: string; lesson: string };

/** Moins, c'est « bonne idée », pas une leçon. */
export const LESSON_MIN_WORDS = 12;

export const SCRIPT_SOURCE_RULE =
  `Champ source obligatoire (reel, YouTube et LinkedIn) : lien de la fiche Notion lue en entier (lien_2 et lien_3 pour les autres, de créateurs différents quand c'est possible), createur, et lecon : ${LESSON_MIN_WORDS} mots au moins pour dire ce que ces fiches t'ont appris et ce que tu en fais ici (« il casse la solution miracle avant qu'on la lui reproche : je fais pareil avec les compléments »). Le texte, lui, est entièrement à toi : le Studio compare chaque phrase à toutes les transcriptions et refuse un texte recopié, même en passant de « je » à « tu » ou en changeant 3 mots. Un contenu « Argent et travail » suit la même règle, et on n'y met ni ses montants, ni ses clients, ni son histoire.`;

const PLATFORMS = ["reel", "youtube", "linkedin"];
const words = (t: string): string[] => t.toLowerCase().normalize("NFC").replace(/[’']/g, " ").match(/[\p{L}\p{N}]+/gu) ?? [];

const flatWords = (t: string): string => ` ${words(t).join(" ")} `;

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
  const url2 = s(r.lien_2, 300);
  const url3 = s(r.lien_3, 300);
  return { url: s(r.lien, 300), ...(url2 ? { url2 } : {}), ...(url3 ? { url3 } : {}), creator: s(r.createur, 160), lesson: s(r.lecon, 900) };
}

export function isNotionPage(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && /(^|\.)notion\.(so|com|site)$/.test(u.hostname) && /[0-9a-f]{32}/i.test(u.pathname.replace(/-/g, ""));
  } catch {
    return false;
  }
}

export function sourceRefusal(platform: string | null | undefined, source: ScriptSource | null, content: string | null | undefined): string | null {
  if (!PLATFORMS.includes(platform ?? "") || !content) return null;
  const no = (why: string) => `Refusé : ${why} Rien n'a été enregistré.`;
  if (!source) return no(`ce script ne dit pas ce qu'il a appris, ni de qui. ${SCRIPT_SOURCE_RULE}`);
  if (!isNotionPage(source.url)) return no("source.lien doit être le lien de la fiche Notion lue en entier (https://app.notion.com/p/…).");
  if (!source.creator || /^(claude|ia|emmanuel)/i.test(source.creator.replace(/^@/, ""))) return no("source.createur doit être la personne qui parle dans la transcription, jamais Claude ni Emmanuel.");
  for (const [field, url] of [["lien_2", source.url2], ["lien_3", source.url3]] as const) if (url && !isNotionPage(url)) return no(`source.${field} doit être le lien d'une fiche Notion lue en entier.`);
  if (words(source.lesson).length < LESSON_MIN_WORDS) return no(`source.lecon est vide ou trop courte : en ${LESSON_MIN_WORDS} mots au moins, dis ce que ces fiches t'ont appris et ce que tu en fais dans ce script.`);
  return null;
}

/** Texte rangé dans source_reference. Les renvois « lead_magnets:… » servent au suivi des leads : ils restent. */
export function sourceReference(source: ScriptSource, before?: string | null): string {
  const kept = (before ?? "").match(/lead_magnets:\S+/g) ?? [];
  return [...[source.url, source.url2, source.url3].filter(Boolean).map((url) => `${source.creator} · ${url}`), `Appris : ${source.lesson}`, ...kept].join("\n");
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
    lien_2: { type: "string", description: "Une 2e fiche lue en entier sur le même sujet, d'un autre créateur quand c'est possible" },
    lien_3: { type: "string", description: "Une 3e fiche lue en entier" },
    createur: { type: "string", description: "La ou les personnes qui parlent dans ces transcriptions" },
    lecon: { type: "string", description: "Ce que ces fiches t'ont appris (pourquoi ça marche), et ce que tu en fais ici. Jamais une citation." },
  },
} as const;
