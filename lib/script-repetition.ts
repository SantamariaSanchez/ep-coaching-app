// Répétitions et rythme (2026-12-23, Emmanuel : « il y a quasiment tout le
// temps "ton corps", c'est chiant », « tes scripts sont repérables »).
// Mesuré sur 467 transcriptions françaises : « ton corps » est dans 4 d'entre
// elles et dans aucune des 96 de Marvin ; il revenait 59 fois dans nos scripts
// YouTube. « Ce soir tu te couches moins bête » était collé sur 16 reels, et nos
// phrases faisaient 9,5 mots en moyenne contre 14 à 16 chez les créateurs.
// Fichier pur, testé dans lib/__tests__/script-repetition.test.ts.

import { isRitualLine } from "@/lib/reel-series";

const BODY = /(?<!\p{L})(?:ton|le) corps(?!\p{L})/giu;

/** Fois où « ton corps » passe dans un script : une dans un reel ou un post, 2 dans une vidéo longue. */
export const BODY_MAX = { short: 1, youtube: 2 } as const;

/** En dessous, le texte sonne haché. 23/12 : ramené de 10 à 8, de vrais reels de coachs parlent à 9,7 mots par phrase. */
export const MIN_WORDS_PER_SENTENCE = 8;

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
  return `Refusé : ${avg.toFixed(1).replace(".", ",")} mots par phrase, c'est haché. Dans les vraies vidéos c'est autour de 15. Relie les idées à l'intérieur de la phrase (« parce que », « mais », « alors que ») et garde une ou deux phrases très courtes. Rien n'a été enregistré.`;
}

/**
 * La signature de l'IA la plus visible (23/12, mesurée sur 275 vraies
 * transcriptions) : 42 % de nos phrases commençaient par « Et » ou « Donc »,
 * contre 12 % chez les créateurs, et 67 % de nos reels finissaient par « Donc… »
 * contre 13 %. Neuf vrais textes sur dix sont sous 30 % et trois « donc ».
 */
// 23/12 (soir) : ramené de 0,33 à 0,45. À 0,33, l'histoire du plombier de Marvin et
// une réponse de Sabrina Shaitia étaient refusées : quand on raconte, on dit « et ».
export const CONNECTOR_START_MAX = 0.45;
// 24/12 : 5 au lieu de 3, les reels sont passés de 45 s à 1 ou 2 minutes.
export const DONC_MAX = 5;

export function connectorStartShare(text: string): number {
  const starts = text.split(/[.!?…]+\s+|\n+/).map((s) => words(s)).filter((w) => w.length > 1).map((w) => w[0]);
  return starts.length ? starts.filter((w) => w === "et" || w === "donc").length / starts.length : 0;
}

/**
 * 23/12, test à l'aveugle : un lecteur a reconnu 28 textes sur 28. Première
 * cause mesurée ensuite : 47 % de nos reels s'ouvraient par « X, et Y », contre
 * 3 % sur 188 vraies vidéos, et 17 sur 96 disaient « tu te dis », contre 2 sur 188.
 */
function openingMould(content: string, source: string): string | null {
  const text = content.replace(/’/g, "'").trim();
  const first = text.split(/(?<=[.!?…])\s|\n/)[0] ?? "";
  // Une vraie phrase longue peut contenir « et » (« Hier j'ai rencontré un mec…, et… ») :
  // c'est la petite phrase symétrique façon slogan qui trahit.
  if (words(first).length <= 16 && /, et |et pourtant|, alors que /i.test(first)) return "Refusé : la première phrase est en deux morceaux (« …, et … », « …, alors que … »). La moitié de nos reels s'ouvraient comme ça, 3 % des vrais. Mets un point après le titre, puis enchaîne par un fait, une question ou un détail. Rien n'a été enregistré.";
  const youTell = /(?<!\p{L})(?:tu te dis|tu t'es dit)(?!\p{L})/iu;
  // Le créateur le dit dans le passage repris : on garde ses mots.
  if (youTell.test(text) && !youTell.test(source.replace(/’/g, "'"))) return "Refusé : « tu te dis », notre tic le plus visible (17 reels sur 96, 2 vraies vidéos sur 188). Mets la pensée directement entre guillemets, ou montre ce qu'elle fait. Rien n'a été enregistré.";
  return null;
}

export function connectorRefusal(platform: string | null | undefined, content: string | null | undefined, source = ""): string | null {
  if (platform !== "reel" || !content || words(content).length < 60) return null;
  const share = connectorStartShare(content);
  if (share > CONNECTOR_START_MAX) return `Refusé : ${Math.round(share * 100)} % des phrases commencent par « Et » ou « Donc », contre 12 % dans les vraies vidéos. Commence par la personne, l'objet, l'action ou une question. Rien n'a été enregistré.`;
  const donc = words(content).filter((w) => w === "donc").length;
  if (donc > DONC_MAX) return `Refusé : ${donc} « donc », maximum ${DONC_MAX}. La plupart des vraies vidéos n'en ont aucun. Rien n'a été enregistré.`;
  return openingMould(content, source);
}

// 23/12, Emmanuel : « mec c'est Insta ». Aucun créateur ne finit un reel par
// « parles-en à un médecin », ni ne parle de réunions d'équipe à des filles de 16
// à 25 ans. Le conseil santé ne disparaît pas : il passe dans la légende.
const REFERRAL = /(?<!\p{L})(?:(?:parle|parles|parler)[- ]en (?:à|avec|au)|consulte|consulter|va voir|demande(?: (?:son |l')avis)? (?:à|au)) (?:à )?(?:(?:un|une|ton|ta|le|la) )?(?:vrai |bon )?(?:professionnel|médecin|kiné|psy|diététicien|nutritionniste|gynéco|sage-femme|pharmacien)|professionnel(?:le)?s? de santé/iu;
const OFFICE = /(?<!\p{L})(?:cheffe? d'entreprise|tes (?:employés|salariés|collaborateurs)|ton équipe de vente)(?!\p{L})/iu;

export function officialToneRefusal(platform: string | null | undefined, spoken: string | null | undefined): string | null {
  if (platform !== "reel" || !spoken) return null;
  const text = spoken.replace(/’/g, "'");
  const health = text.match(REFERRAL)?.[0];
  if (health) return `Refusé : « ${health} » ne se dit pas dans un reel. Si le sujet touche vraiment à la santé (douleur, règles absentes, alimentation qui fait souffrir), mets une phrase courte d'orientation dans la légende (champ description) et finis le reel sur ta chute. Sinon, enlève-la. Rien n'a été enregistré.`;
  const office = text.match(OFFICE)?.[0];
  if (office) return `Refusé : « ${office} » ne parle pas à quelqu'un qui va à la salle. Prends une scène de sa vie (le travail, la famille, les potes, le téléphone, la salle). Rien n'a été enregistré.`;
  return null;
}

// L'appel à l'action des guides et du coaching est volontairement identique partout.
const ALLOWED = /commente \S+ et (?:je t'envoie|on )|abonne-toi, commente|et je t'envoie le guide|envoie le guide en privé|pendant ton audit stratégique/i;

// Ce que la chaîne redit exprès : la présentation, la phrase santé, les liens et
// le repère protéines (1,6 à 2,2 g/kg).
const ALLOWED_YOUTUBE = /santamaria|moi c'est emmanuel|j'accompagne|j'aide (?:les débutantes|les gens|ceux)|débute[ns]?t? la musculation|professionnel de santé|poser un diagnostic|description|un virgule six|à très vite|à la prochaine/i;

// « parce qu'il y a » est dans toutes les vraies vidéos : une suite faite
// seulement de petits mots de liaison n'est pas un tampon. Pareil pour « tu vas à
// la salle » ou « 2 séances par semaine » : c'est le lieu et le sujet du compte.
// 25/12 : « je pense que c'est le » bloquait un reel sur le gluten.
const LINK_WORDS = new Set("parce quand dans avec pour plus alors mais donc comme cette sont était avait fait faire tout tous même juste veux peux peut dire être avoir vers sans vraiment aussi après avant salle séance séances semaine fois pense crois trouve sais quoi chose truc".split(" "));
const isStampable = (gram: string[]) => gram.some((w) => w.length >= 4 && !w.endsWith("'") && !LINK_WORDS.has(w));

/** Suites de 5 mots de ce texte déjà collées dans plusieurs autres scripts prêts. */
export function findStamps(text: string | null | undefined, others: string[], platform: string | null = "reel"): { found: string; count: number }[] {
  if (!text) return [];
  const youtube = platform === "youtube";
  const size = youtube ? STAMP_WORDS_YOUTUBE : STAMP_WORDS;
  const own = text.split(/[.!?…\n]+/).map((s) => s.replace(/’/g, "'")).filter((s) => !ALLOWED.test(s) && !isRitualLine(s) && !(youtube && ALLOWED_YOUTUBE.test(s)));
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

/**
 * 25/12 : une vidéo écrite par une routine passait tous les contrôles en
 * racontant le podcast d'un autre (« elle dit que », « le coach du podcast
 * répond ») 40 fois en 3 300 mots. Ce qu'Emmanuel dépose, c'est ce qu'il pense :
 * il le dit lui-même. Une histoire vraie garde quelques « elle raconte » : nos
 * vidéos bien écrites en ont 5 au plus pour 1 000 mots.
 */
const REPORTED = /(?<!\p{L})(?:elle|il) (?:le |te |en |l')?(?:dit|explique|raconte|répond|ajoute|donne)(?!\p{L})/giu;
const NAMED_SOURCE = /(?<!\p{L})(?:coach|fille|mec|gars|invitée?|créatrice|créateur|animateur|animatrice) (?:du podcast|de la vidéo|de l'interview)(?!\p{L})/giu;
export const REPORTED_MIN = 8;
export const REPORTED_PER_1000 = 7;

// 29/12/2026, Emmanuel : « je ne veux pas que tu racontes des anecdotes d'autres
// personnes, vu que c'est pas moi ». On repère la phrase qui présente l'inconnu
// (« Y'a un gars, il dit », « c'est l'histoire d'une maman »), pas les gens qu'on
// croise dans sa propre scène (« y'a un mec à côté qui vient t'expliquer »).
const PERSON = "(?:mec|gars|fille|meuf|nana|femme|homme|maman|coachs?|entrepreneure?|entrepreneuse|patronn?e?|créateur|créatrice|influenceuse|podcast)";
const STRANGER = new RegExp(
  [
    `y'?a une? (?:autre )?${PERSON},? (?:dans un [a-zéè]+, )?(?:elle|il)(?= )`,
    `y'?a une? (?:autre )?${PERSON}[^.!?\\n]{0,40},? (?:à qui on a|qui (?:raconte|dit|fait un jeu))`,
    `c'est l'histoire d'une? ${PERSON}`,
    `c'est (?:une? |son |sa )[a-zéè]+(?: [a-zéè]+)? qui (?:raconte|dit) ça`,
    `ce qui est arrivé à une? ${PERSON}`,
    `je vais laisser parler`,
    `à une? ${PERSON} dans un (?:podcast|vlog)`,
    `je l'ai vue? (?:en|dans une) vidéo`,
  ].join("|"),
  "i",
);

/** Un inconnu dont on raconte la vie : à passer à « tu » ou en avis. */
export function strangerRefusal(platform: string | null | undefined, content: string | null | undefined): string | null {
  if (!content || (platform !== "youtube" && platform !== "reel")) return null;
  const found = content.replace(/’/g, "'").match(STRANGER);
  if (!found) return null;
  return `Refusé : « ${found[0].trim()} » présente un inconnu, et ce n'est pas la vie d'Emmanuel. Garde les mots de la transcription et dis-les à « tu » (la scène t'arrive), en avis (« moi je pense que ») ou avec « imagine, t'es… ». Une histoire connue de tous (une marque, un sportif) se raconte en donnant son nom. Rien n'a été enregistré.`;
}

export function reportedSourceRefusal(platform: string | null | undefined, content: string | null | undefined): string | null {
  if (!content || (platform !== "youtube" && platform !== "reel")) return null;
  const text = content.replace(/’/g, "'");
  const named = text.match(NAMED_SOURCE) ?? [];
  if (named.length > 1) return `Refusé : « ${named[0]} » revient ${named.length} fois. Personne ne vient écouter le résumé du podcast d'un autre. Un avis de la transcription est aussi celui d'Emmanuel : dis-le à la première personne (« moi je pense que »), sans parler de la source. Rien n'a été enregistré.`;
  const said = (text.match(REPORTED) ?? []).length;
  if (platform !== "youtube" || said < REPORTED_MIN || (said * 1000) / Math.max(1, words(text).length) < REPORTED_PER_1000) return null;
  return `Refusé : ${said} fois « elle dit », « il explique », « elle raconte ». La vidéo raconte quelqu'un d'autre au lieu de parler à celle qui regarde. Garde les mots de la source et dis-les directement (« moi je pense que », « tu »). Seule une histoire vraie se raconte à la troisième personne, une fois, et pas toute la vidéo. Rien n'a été enregistré.`;
}
