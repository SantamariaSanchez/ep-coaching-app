// Répétitions et rythme (2026-12-23, Emmanuel : « il y a quasiment tout le
// temps "ton corps", c'est chiant », « tes scripts sont repérables »).
// Mesuré sur 467 transcriptions françaises : « ton corps » est dans 4 d'entre
// elles et dans aucune des 96 de Marvin ; il revenait 59 fois dans nos scripts
// YouTube. « Ce soir tu te couches moins bête » était collé sur 16 reels, et nos
// phrases faisaient 9,5 mots en moyenne contre 14 à 16 chez les créateurs.
// Fichier pur, testé dans lib/__tests__/script-repetition.test.ts.

const BODY = /(?<!\p{L})(?:ton|le) corps(?!\p{L})/giu;

/** Fois où « ton corps » passe dans un script : une dans un reel ou un post, deux dans une vidéo longue. */
export const BODY_MAX = { short: 1, youtube: 2 } as const;

/** En dessous, le texte sonne haché (9 vraies transcriptions sur 10 sont au-dessus). */
export const MIN_WORDS_PER_SENTENCE = 10;

/** Une suite de 5 mots déjà présente dans ce nombre d'autres scripts prêts est un tampon. */
export const STAMP_WORDS = 5;
export const STAMP_MAX_OTHERS = 3;
/** Une vidéo longue répète forcément des bouts de phrase : il en faut 7 à la suite. */
export const STAMP_WORDS_YOUTUBE = 7;

function words(text: string): string[] {
  return (text.toLowerCase().replace(/’/g, "'").match(/[\p{L}\p{N}]+'?/gu) ?? []) as string[];
}

export function wordsPerSentence(text: string): number {
  const lengths = text.split(/[.!?…\n]+/).map((s) => words(s).length).filter((n) => n > 0);
  return lengths.length ? lengths.reduce((a, b) => a + b, 0) / lengths.length : 0;
}

export function bodyRefusal(platform: string | null | undefined, content: string | null | undefined): string | null {
  if (!content) return null;
  const n = (content.match(BODY) ?? []).length;
  const max = platform === "youtube" ? BODY_MAX.youtube : BODY_MAX.short;
  if (n <= max) return null;
  return `Refusé : « ton corps » (ou « le corps ») revient ${n} fois, maximum ${max}. Les créateurs ne le disent presque jamais. Nomme ce dont tu parles : « tu », tes muscles, tes fessiers, ton poids, ta dépense, ton gras. Rien n'a été enregistré.`;
}

export function rhythmRefusal(platform: string | null | undefined, content: string | null | undefined): string | null {
  if (platform !== "reel" || !content || words(content).length < 60) return null;
  const avg = wordsPerSentence(content);
  if (avg >= MIN_WORDS_PER_SENTENCE) return null;
  return `Refusé : ${avg.toFixed(1).replace(".", ",")} mots par phrase, c'est haché. Dans les vraies vidéos c'est autour de 15. Relie tes phrases comme à l'oral, avec « parce que », « mais », « donc », « et si », « alors que ». Rien n'a été enregistré.`;
}

// L'appel à l'action des guides et du coaching est volontairement identique partout.
const ALLOWED = /commente \S+ et (?:je t'envoie|on )|abonne-toi, commente|et je t'envoie le guide|envoie le guide en privé|pendant ton audit stratégique/i;

// Ce que la chaîne redit exprès : la présentation, la phrase santé, les liens et
// le repère protéines (1,6 à 2,2 g/kg).
const ALLOWED_YOUTUBE = /santamaria|j'accompagne|j'aide les débutantes|débute[ns]?t? la musculation|professionnel de santé|poser un diagnostic|description|un virgule six|à très vite|à la prochaine/i;

// « parce qu'il y a » est dans toutes les vraies vidéos : une suite faite
// seulement de petits mots de liaison n'est pas un tampon.
const LINK_WORDS = new Set("parce quand dans avec pour plus alors mais donc comme cette sont était avait fait faire tout tous même juste veux peux peut dire être avoir vers sans vraiment aussi après avant".split(" "));
const isStampable = (gram: string[]) => gram.some((w) => w.length >= 4 && !w.endsWith("'") && !LINK_WORDS.has(w));

/** Suites de 5 mots de ce texte déjà collées dans plusieurs autres scripts prêts. */
export function findStamps(text: string | null | undefined, others: string[], platform: string | null = "reel"): { found: string; count: number }[] {
  if (!text) return [];
  const youtube = platform === "youtube";
  const size = youtube ? STAMP_WORDS_YOUTUBE : STAMP_WORDS;
  const own = text.split(/[.!?…\n]+/).map((s) => s.replace(/’/g, "'")).filter((s) => !ALLOWED.test(s) && !(youtube && ALLOWED_YOUTUBE.test(s)));
  const sets = others.map((o) => ` ${words(o).join(" ")} `);
  const out: { found: string; count: number }[] = [];
  for (const sentence of own) {
    const w = words(sentence);
    for (let i = 0; i + size <= w.length; i++) {
      const gram = w.slice(i, i + size);
      if (!isStampable(gram)) continue;
      const g = gram.join(" ");
      const count = sets.filter((s) => s.includes(` ${g} `)).length;
      if (count >= STAMP_MAX_OTHERS) {
        out.push({ found: sentence.trim(), count });
        break;
      }
    }
  }
  return out;
}

export function stampRefusal(text: string | null | undefined, others: string[], platform: string | null = "reel"): string | null {
  const stamps = findStamps(text, others, platform);
  if (!stamps.length) return null;
  return [
    "Refusé : phrase déjà collée dans plusieurs autres scripts prêts, elle rend les vidéos repérables.",
    ...stamps.slice(0, 5).map((s) => `- « ${s.found} » : déjà dans ${s.count} autres`),
    "Écris une phrase qui n'existe que pour ce sujet, ou enlève-la. Rien n'a été enregistré.",
  ].join("\n");
}
