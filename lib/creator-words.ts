// Les mots que disent les créateurs, mesurés dans leurs transcriptions.
//
// Mesure du 25/12 : 704 transcriptions en français, 1 238 285 mots dits
// (510 reels, 194 vidéos longues et podcasts). Emmanuel : « si tu utilises des
// mots que dans les transcriptions ils n'emploient quasiment jamais, ça marche
// pas ». Ce fichier ne refuse rien : il dit quel mot ils emploient à la place,
// avec le compte. À remesurer quand le dépôt de transcriptions grossit.

import { frNumber } from "@/lib/fr-number";

export const CREATOR_WORDS_MEASURE = { transcriptions: 704, words: 1_238_285, date: "2026-12-25" } as const;

type Swap = { rare: RegExp; label: string; said: number; instead: string };

/** Ce qu'on écrivait, combien de fois ils le disent, et ce qu'ils disent à la place (avec leur compte). */
export const CREATOR_SWAPS: Swap[] = [
  { rare: /(?<!\p{L})(maigri\w*|minci\w*)(?!\p{L})/giu, label: "maigrir", said: 3, instead: "« perdre du gras » (71), « perte de gras » (68), « perdre du poids » (46), « sèche » (100)" },
  { rare: /(?<!\p{L})régimes?(?!\p{L})/giu, label: "régime", said: 23, instead: "« diète » (203), « alimentation » (178), « déficit » (279)" },
  { rare: /(?<!\p{L})débutant(e|es|s)?(?!\p{L})/giu, label: "débutante", said: 28, instead: "« quand tu commences » (« commencer » 285), « reprendre » (136)" },
  { rare: /(?<!\p{L})progrès(?!\p{L})/giu, label: "progrès", said: 15, instead: "« progresser » (215), « progression » (154), « résultats » (281)" },
  { rare: /(?<!\p{L})astuces?(?!\p{L})/giu, label: "astuce", said: 15, instead: "« conseil » (250)" },
  { rare: /(?<!\p{L})féculents?(?!\p{L})/giu, label: "féculents", said: 1, instead: "« glucides » (73)" },
  { rare: /(?<!\p{L})graisses?(?!\p{L})/giu, label: "graisse", said: 10, instead: "« gras » (281)" },
  { rare: /(?<!\p{L})(se|te|me) muscl\w+(?!\p{L})/giu, label: "se muscler", said: 2, instead: "« prendre du muscle » (56), « prise de muscle » (63)" },
  { rare: /(?<!\p{L})(tonifi\w+|rafferm\w+|sculpt\w+|silhouettes?|cellulite|booty)(?!\p{L})/giu, label: "tonifier, raffermir, sculpter, silhouette, cellulite", said: 2, instead: "« ton physique » (734), « prendre du muscle », « perdre du gras »" },
  { rare: /(?<!\p{L})kcal(?!\p{L})/giu, label: "kcal", said: 11, instead: "« calories » (460)" },
  { rare: /(?<!\p{L})constance(?!\p{L})/giu, label: "constance", said: 6, instead: "« habitude » (175), « tenir » (148), « discipline » (87)" },
  { rare: /(?<!\p{L})craqu(er|é|ée|es|e|age)(?!\p{L})/giu, label: "craquer", said: 19, instead: "« un écart » (41), ou dire ce qui s'est passé : « t'as mangé un burger »" },
  { rare: /(?<!\p{L})(pas|plus) de jus(?!\p{L}| de | d')/giu, label: "pas de jus", said: 0, instead: "« t'as pas d'énergie », « t'es fatigué »" },
];

/** Mots d'oral : fois pour 1 000 mots dans les reels des créateurs (95 010 mots). */
export const SPOKEN_MARKERS: { marker: RegExp; label: string; per1000: number }[] = [
  { marker: /(?<!\p{L})en fait(?!\p{L})/giu, label: "en fait", per1000: 3.5 },
  { marker: /(?<!\p{L})les gens(?!\p{L})/giu, label: "les gens", per1000: 2.0 },
  { marker: /(?<!\p{L})vraiment(?!\p{L})/giu, label: "vraiment", per1000: 1.9 },
  { marker: /(?<!\p{L})tu vois(?!\p{L})/giu, label: "tu vois", per1000: 1.4 },
  { marker: /(?<!\p{L})du coup(?!\p{L})/giu, label: "du coup", per1000: 0.9 },
  { marker: /(?<!\p{L})est-ce que(?!\p{L})/giu, label: "est-ce que", per1000: 0.8 },
];

/** Une ligne pour les prompts : le mot qu'on écrivait, et ce qu'ils disent à la place. */
export const CREATOR_WORDS_PROMPT_LINE =
  `Leurs mots, comptés sur ${frNumber(CREATOR_WORDS_MEASURE.transcriptions)} transcriptions : ` +
  CREATOR_SWAPS.map((s) => `« ${s.label} » (${frNumber(s.said)} fois) se dit ${s.instead}`).join(" ; ") +
  ". Un mot que la transcription suivie emploie se garde.";

const count = (text: string, re: RegExp) => (text.match(re) ?? []).length;
const wordsOf = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/**
 * Remarques sur les mots d'un script : celui qu'on a écrit, et celui que les créateurs disent.
 * `source` : les passages cités. Un mot que la transcription d'origine emploie n'est pas signalé.
 */
export function creatorWordNotes(text: string | null | undefined, source?: string | null): string[] {
  const spoken = (text ?? "").replace(/’/g, "'");
  if (!spoken.trim()) return [];
  const from = (source ?? "").replace(/’/g, "'");
  const notes: string[] = [];
  for (const swap of CREATOR_SWAPS) {
    const hits = spoken.match(swap.rare) ?? [];
    if (!hits.length) continue;
    if (from && swap.rare.test(from)) { swap.rare.lastIndex = 0; continue; }
    swap.rare.lastIndex = 0;
    notes.push(`« ${hits[0]} » (${hits.length} fois ici) : les créateurs le disent ${swap.said} fois sur ${frNumber(CREATOR_WORDS_MEASURE.words)} mots. Ils disent ${swap.instead}.`);
  }
  const n = wordsOf(spoken);
  if (n >= 200) {
    const none = SPOKEN_MARKERS.every((m) => count(spoken, m.marker) === 0);
    if (none) notes.push(`Aucun mot d'oral en ${n} mots (« en fait », « tu vois », « vraiment », « du coup », « les gens »). Dans leurs reels, « en fait » revient 1 fois tous les 280 mots et « tu vois » 1 fois tous les 700.`);
  }
  return notes;
}
