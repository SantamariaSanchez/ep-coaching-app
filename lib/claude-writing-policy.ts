import { ACCOUNT_PHRASE } from "./account-phrase";
import { REEL_TITLE_RULE } from "./reel-title";
import { TITLE_ORIGIN_RULE } from "./title-origin";
import { CREATOR_WORDS_MEASURE } from "./creator-words";

// Ce que Claude a le droit d'écrire par le connecteur (décision d'Emmanuel,
// 25/11) : uniquement du face caméra pour les reels et YouTube, plus aucun
// carrousel, plus rien pour les posts et stories Instagram ni Threads.
// LinkedIn reste en post texte. Les autres formats restent dans l'appli pour
// le coach : la règle ne s'applique qu'aux écritures faites par Claude.
// Fichier pur, testé.

// Le but et la méthode (25/12/2026, Emmanuel : « les mots interdits ça sert à rien »,
// « ton but c'est les résultats », « un bon créateur c'est de toujours se répéter »).
// On n'écrit plus contre une liste d'interdits : le comment vient des transcriptions
// qui enseignent, rangées par résultat dans Notion, et ce qui revient d'un reel à
// l'autre est voulu.
export const REEL_RESULTS_RULE =
  "Un reel sert à 5 choses, dans cet ordre : qu'on reconnaisse Emmanuel tout de suite, qu'on commente, qu'on demande le guide (puis l'appli, puis l'audit), que ça aide pour de vrai, que ça raconte quelque chose. Avant d'écrire, choisis le résultat visé et 2 ou 3 mécanismes de ce résultat dans la page Notion « Ce qu'on m'a appris et que je n'ai pas encore essayé » : ils sortent des transcriptions qui enseignent (marque, stratégie de contenu, conférences, podcasts), rien ne s'invente. Un bon créateur se répète, c'est à ça qu'on le reconnaît : la demande de guide est toujours la même phrase (« Commente », le numéro de CE guide, « et je t'envoie… », ce qu'il y a dedans) et chaque reel a son guide, un sujet, un début ou une formule qui a marché revient tel quel, et l'avis peut être redit à la fin avec les mêmes mots (1 vrai reel sur 5 le fait). On ne change pas de sujet, d'angle ou de mots pour changer. Finis sur ta phrase la plus forte et arrête-toi là : 7 vrais reels sur 10 finissent comme ça. Seule une demande de guide ou COACHING se dit ; une question pour faire commenter va dans le champ cta, elle ouvre la légende et n'est pas dite.";

// Ce que lit un Claude qui écrit depuis Notion (30/12/2026, Emmanuel : « tu me crées des
// scripts avec des règles », « de la mémoire, comme dans un vrai cerveau »). Les 8 blocs
// de règles collés à chaque enregistrement faisaient écrire contre une liste. Celui qui
// peut ouvrir Notion y lit sa mémoire ; l'IA de l'appli, qui ne peut pas, garde les blocs.
export const WRITE_FROM_MEMORY_RULE =
  "Avant d'écrire, lis dans Notion « CERVEAU CLAUDE », puis les pages de « Mémoire » qu'il donne pour ta tâche : pour qui on écrit, comment Emmanuel parle, ce qu'il a refusé, ce qui arrête et garde quelqu'un. Lis ensuite 2 ou 3 vraies vidéos en entier sur ton sujet, ferme-les, prends 1 conseil jamais essayé dans « Ce qu'on m'a appris et que je n'ai pas encore essayé », celui que ton sujet appelle, écris ce que tu en as compris à 1 seule personne, puis rouvre-les et reprends l'endroit où ton texte est plus plat. Les idées, les situations et la structure viennent des vidéos, les phrases sont à toi, la vie du créateur reste chez lui. Aucun client, vécu ni chiffre inventé. Une info d'entraînement, de nutrition ou de santé vient du Mastermind.";

// D'où vient un script (22/12) : un passage réel d'un autre créateur, qui a déjà
// fait des vues. Les reels d'Emmanuel ne servent pas de modèle (peu de vues), et
// un script sorti de nulle part (calcul de calories du resto) a été rejeté.
export const REAL_SOURCE_RULE =
  "La matière d'un texte vient des transcriptions de Notion, les phrases sont à Emmanuel. Choisis UNE fiche forte sur ton sujet, lis-la en entier et suis-la : comment elle ouvre, dans quel ordre elle avance, comment elle relance, sur quoi elle finit. Une 2e fiche (3 au plus) complète ce qui manque. Jamais un squelette à toi, jamais le même plan que les 2 derniers textes. Jamais « oui mais » ni une objection inventée suivie de sa réponse : dis l'argument directement (Emmanuel, 30/12/2026 ; 66 de nos 146 reels le faisaient, 7 vrais sur 407). Redis chaque temps comme il parle, avec une info vérifiée dans le Mastermind. Une scène, un exemple ou une comparaison que personne ne dit dans les fiches ne s'écrit pas, même jolie (« il pleut le mardi, tu refais pas ta valise » : refusé) : il manque un morceau, tu lis une fiche de plus. Dis la chose directement, une comparaison n'est jamais obligatoire. Jamais une phrase reprise, ni telle quelle, ni avec 3 mots changés, jamais le nom d'un créateur. Les reels d'Emmanuel ne servent pas de modèle. Emmanuel dépose ce qu'il aime et ce qu'il pense : un avis ou une valeur de ces transcriptions est aussi le sien, dis-le comme un avis, tout simplement (« moi je pense » reste rare : 3 vrais reels sur 407), jamais une scène vécue. Aucun calcul de calories, aucune anecdote inventée ou attribuée à Emmanuel. Refais toi-même chaque calcul et vérifie chaque chiffre ou étude du créateur avant de le reprendre. Garde une seule idée par reel, et ouvre sur le problème de celle qui regarde, jamais sur une scène dont elle ne comprend pas le rapport avec elle.";

// Répartition du stock de reels. Élargie le 22/12 (Emmanuel : pas uniquement la
// muscu). Resserrée le 23/12 (« les scripts convertissent pas, faut ma brand ») :
// un reel sur quatre était une anecdote d'encyclopédie que n'importe qui peut poster.
// Le même soir, l'aide passe de trois à six : celles qui viennent pour l'histoire
// ne deviennent pas des clientes, celles qu'on a aidées si. Le 24/12, un tiers du
// stock était encore hors sujet : plus aucun reel hors de la vie de la personne qui regarde.
// 24/12 au soir (« y'a toujours des reels méprisables », « Marvin parle de ce qu'il
// pense, de ses valeurs, je veux ça ») : les avis passent de deux à quatre.
// 29/12/2026 : « le client d'un autre créateur, c'est pas du bon contenu pour moi, coach
// sportif ». L'argent passe à un reel sur dix, toujours vu depuis la salle ou ses débuts.
// 29/12/2026 (Emmanuel) : « mon marché c'est toutes les personnes qui vont à la salle »,
// « je ne veux pas que tu racontes des anecdotes d'autres personnes, vu que c'est pas moi »,
// « y'a encore des scripts qui ont des infos fausses », la vérité est dans le Mastermind.
export const REEL_TRUTH_RULE =
  "Toute info d'entraînement, de nutrition ou de santé vient du Mastermind (Notion « Base de connaissances Mastermind », résumé dans lib/coaching-knowledge.ts), jamais de ce que tu crois savoir ni de ce qu'un créateur affirme. Pas dans le Mastermind : on ne le dit pas. Emmanuel ne raconte pas la vie d'un inconnu : pas de « Y'a une fille, elle… » ni « Y'a un gars, il… » pris dans la vie d'un créateur. Changer « il » en « tu » ne suffit pas : « Imagine, ta boîte a 3 mois à vivre », c'est encore le client d'un autre. Garde l'idée, jette l'histoire. Elle se dit comme un avis, avec une scène de salle ou de cuisine que tout le monde a vécue, dite à « tu », ou avec une histoire connue de tous (une marque, un sportif, un fait d'actualité vérifié).";

export const REEL_MIX_RULE =
  REEL_TRUTH_RULE + " " +
  "Un reel sert à faire connaître Emmanuel Santamaria Sanchéz, coach en ligne et entrepreneur. Son public : une personne de 18 ans ou plus, femme ou homme, qui débute ou recommence, qui doute de son corps et qui veut vraiment changer ; quelqu'un qui s'entraîne déjà est le bienvenu. Le marché est large, la vidéo ne l'est jamais : un seul problème (je sais pas quoi faire, rien ne change, je tiens pas, je mange mal ou je me prive pour rien, je stagne, on m'a dit tout et son contraire) et une situation exacte dès la première phrase (« T'es devant les machines et tu sais pas laquelle prendre »). Sans cette situation, si le texte marche pour n'importe quel compte, il est générique : recommence. Huit reels sur dix se passent dans cette vie-là : perdre du gras, prendre du muscle, la salle, manger sans se priver, le regard des autres, le sommeil, la motivation. « Tu » sans féminin ni masculin quand la phrase le permet ; un reel pour une femme qui commence reste un sujet parmi d'autres. Sur dix reels : quatre où il dit ce qu'il pense (une valeur, un avis avec lequel on peut être en désaccord), quatre où il aide pour de vrai (un problème précis, son avis, des étapes qu'elle peut faire ce soir, puis un guide ou COACHING), un où il raconte (ce qui t'arrive à la salle, ou une histoire connue de tous), un où il parle de travail ou d'argent depuis sa place de coach sportif (format « Argent et travail »). Un sujet qui pourrait être posté par n'importe quel compte de culture générale (un jeu, un objet, une anecdote d'encyclopédie) n'est pas un reel, même bien raconté.";

// Ses valeurs, celles qui reviennent dans les transcriptions qu'il dépose (page
// Notion « 8 valeurs »). Un reel en défend une, sans jamais la nommer.
export const REEL_VALUES_RULE =
  `La phrase du compte, mot pour mot, dès que l'idée du texte est de s'y mettre ou d'arrêter d'attendre (reel, vidéo, post, mail, salle ou argent) : « ${ACCOUNT_PHRASE} » ` +
  "Ce qu'Emmanuel pense, et qu'un reel défend sans le réciter : commencer mal vaut mieux que préparer longtemps ; on y va parce que c'est l'heure, pas parce qu'on en a envie ; on se juge soi-même plus durement que les autres nous jugent ; les gens qui comptent dans ta tête sont cinq ou six, et ils pensent à eux ; regarde ce que tu fais, pas ce que tu dis vouloir ; un but plus petit que tu tiens vaut mieux qu'un grand qui te ronge ; un conseil peut être bon et pas fait pour toi ; on ne se punit pas pour un repas ; dire la vérité, même quand elle vend moins ; le plan s'adapte à ta vie ; ça prend du temps, et personne ne te le dit au moment de payer ; on tient mieux à deux que seule.";

// La voix (24/12/2026, « c'est trop IA comme c'est écrit »). Refaite le 25/12 : plus
// de liste d'interdits, les mots viennent du compte fait dans lib/creator-words.ts.
export const REEL_VOICE_RULE =
  "Regarde une scène et la personne en face, jamais ta phrase : c'est la différence entre quelqu'un qui parle et quelqu'un qui récite. Montre la chose d'abord, dis ce que tu en penses après ; rejoue ce qui se passe au lieu de nommer l'émotion. Récité : « N'aie pas peur de demander, chacun est concentré sur son entraînement. » Dit : « La machine est prise. Et toi t'attends. Enfin, t'attends… tu vas remplir ta gourde. Elle est déjà pleine, ta gourde. Demande juste combien de séries il reste. » " +
  `Écris avec les mots que les créateurs disent vraiment, mesurés sur ${CREATOR_WORDS_MEASURE.transcriptions} transcriptions (page Notion « Les mots qu'ils disent ») : « perdre du gras », « diète », « quand tu commences », « ton physique », « la salle », « ta séance ». Ça parle, sans s'être relu : « en fait », « du coup », « tu vois », « franchement », « les gens », « est-ce que », « je supporte pas », « et c'est tout ». Une image, une expression ou un mot que personne ne dit dans les transcriptions ne s'écrit pas (« pas de jus à la salle » : jamais dit, « t'as pas d'énergie » : souvent) ; l'outil verifier_tournures le dit, à passer sur tout ce que tu ajoutes toi-même. Les phrases sont longues et tiennent d'un souffle, parfois une très courte. L'idée forte est redite, avec les mêmes mots. Un détail reste seulement s'il prouve quelque chose. On garde leur langue, jamais leurs phrases. Relis à voix haute : une phrase que personne ne dirait à un pote part.`;

// 23/12 au soir : trois masterclass lues dans Notion disent la même chose, et le
// stock faisait l'inverse (premières phrases de 25 mots). Enseignement de créateurs,
// pas une preuve : à garder ou à jeter selon les reels postés.
export const REEL_OPENING_RULE =
  REEL_TITLE_RULE + " " +
  TITLE_ORIGIN_RULE + " " +
  "La première phrase est ton avis, contre ce que tout le monde croit, dit d'un souffle : 5 à 18 mots simples qui disent de quoi ça parle (« Je supporte pas les vidéos qui te promettent un ventre plat en 2 semaines »), ou pour qui c'est et quelle difficulté ça enlève. Pas une copie du titre. Dans les cinq premières phrases, une relance : un problème, une question ou une surprise qui donne envie de la suite. Aucune mise en place : commence là où ça devient intéressant. Chaque affirmation a son détail précis (« trois séances en deux semaines », jamais « pas assez »). Dans une liste, annonce ce qui arrive en dernier. Un début qui a marché se reprend.";

// 23/12, en plein tournage (« affreux », « ça ne convertit pas ») : les scripts
// étaient des remarques justes sur la vie, sans personnage ni suspense. Méthode
// tirée de la conférence « 120 jours » et des podcasts lus en entier.
export const REEL_STAKES_RULE =
  "Une histoire se raconte à « tu » ou avec quelqu'un de connu, à un moment précis, qui veut quelque chose et peut le perdre. Il lui arrive au moins deux choses qui changent la situation, avec des sauts de temps (« la semaine d'après », « un an après ») et ce que les gens se disent vraiment, entre guillemets. L'information la plus forte (le chiffre, le nom, ce qui s'est passé) arrive dans le dernier quart. Aucune leçon avant la fin, et une seule phrase après, ou rien. Tout détail est une chose que tout le monde vit, ou un fait vérifié. Le test : est-ce qu'elle la raconterait ce soir à table ?";

export const CLAUDE_STOPPED_PLATFORMS = ["post_insta", "story_insta", "threads"] as const;

/** Message de refus, ou null si Claude peut écrire ce contenu. */
export function claudeFormatRefusal(platform: string, format: string | null | undefined): string | null {
  if ((CLAUDE_STOPPED_PLATFORMS as readonly string[]).includes(platform)) {
    return "Refusé : les posts Instagram, les stories et Threads sont arrêtés (décision d'Emmanuel du 25/11). Écris un reel face caméra à la place. Rien n'a été enregistré.";
  }
  if (format === "carrousel" || format === "image_unique") {
    return "Refusé : plus aucun carrousel ni image (décision d'Emmanuel du 25/11). Reel ou YouTube = face_cam ; LinkedIn = post_texte. Rien n'a été enregistré.";
  }
  if ((platform === "reel" || platform === "youtube") && format && format !== "face_cam") {
    return `Refusé : Claude n'écrit que du face caméra (face_cam) pour les reels et YouTube, pas ${format}. ${REAL_SOURCE_RULE} Rien n'a été enregistré.`;
  }
  if (platform === "linkedin" && format && format !== "post_texte") {
    return "Refusé : sur LinkedIn, uniquement post_texte. Rien n'a été enregistré.";
  }
  return null;
}

export const MISSING_POINTS_REFUSAL =
  "Refusé : un reel a aussi sa version « Points clés » (champ points_cles : idee, points, cta). L'idée principale (ou la question, ou le cas à résoudre), 4 à 8 points courts, puis le CTA. Rien n'a été enregistré.";

// Longueur d'un reel (24/12/2026, Emmanuel : « un reel ça doit faire entre 1 et
// 2 min, actuellement ils sont tous autour de 45 s »). Le stock faisait 166 mots
// en moyenne pour 45 s à son débit : 220 mots par minute. Donc 220 à 440 mots.
export const REEL_WORDS_PER_MINUTE = 220;
export const REEL_MIN_WORDS = 220;
export const REEL_MAX_WORDS = 440;

/** Durée dite face caméra, en secondes. */
export const spokenSeconds = (words: number): number => Math.round((words / REEL_WORDS_PER_MINUTE) * 60);

export const REEL_LENGTH_RULE =
  `Un reel dure entre 1 et 2 minutes à l'oral : ${REEL_MIN_WORDS} à ${REEL_MAX_WORDS} mots, le plus souvent 220 à 270. Chaque phrase apporte quelque chose, on ne remplit jamais pour atteindre 300 mots. Il faut assez de matière pour que quelque chose change toutes les 60 à 80 mots (un nouveau fait, un retournement, un exemple différent, un moment précis). Pas assez de matière ? Va lire une autre transcription ou le Mastermind, ou change de sujet. Une liste a 3 à 5 points qui valent chacun leur place, le meilleur à la fin. Une étude au plus par reel, et dans un reel sur trois au plus : seulement si c'est elle qui surprend, jamais pour donner du poids à une phrase qui tient toute seule. Les nombres s'écrivent en chiffres (2, 100), « un » reste « un ».`;

export function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

/**
 * Mots prononcés. B-roll : seules les lignes « Voix off : » comptent (Plan et Écran ne se disent pas).
 * Clone : les lignes de distribution (« A = moi, le coach ») et les étiquettes « A : » / « B : » ne se disent pas.
 */
export function spokenWordCount(text: string): number {
  const lines = text.split("\n");
  const voice = lines.filter((l) => /^\s*voix off\s*:/i.test(l));
  if (voice.length > 0) {
    return voice.reduce((sum, l) => sum + wordCount(l.replace(/^\s*voix off\s*:/i, "")), 0);
  }
  return lines
    .filter((l) => !/^\s*[A-Z]\s*=/.test(l))
    .reduce((sum, l) => sum + wordCount(l.replace(/^\s*[A-Z]\s*:\s*/, "")), 0);
}

/**
 * Accroche déduite du texte : la première ligne dite, quand elle n'est pas une
 * étiquette de format (Plan, Écran, Voix off, Exercice, Question, S :, A = …).
 * Sert à garder l'accroche alignée quand le contenu est raccourci sans que
 * l'accroche soit repassée (02/12 : 68 accroches restées sur l'ancienne version).
 * Premier paragraphe long : ses premières phrases, 25 mots au plus (24/12 : 14 reels
 * réécrits gardaient l'accroche d'un autre sujet, leur paragraphe dépassait 25 mots).
 */
export function hookFromContent(content: string | null | undefined): string | null {
  if (!content) return null;
  const first = content.split("\n").map((l) => l.trim()).find((l) => l.length > 0);
  if (!first) return null;
  if (/^(plan|écran|ecran|voix off|exercice|erreur fréquente|bonne exécution|consigne clé|question|réponse|mythe|réalité|commentaire|slide \d+|story \d+|visuel|[A-Z])\s*[:=]/i.test(first)) return null;
  if (wordCount(first) <= 25) return wordCount(first) >= 5 ? first : null;
  let out = "";
  for (const part of first.split(/(?<=[.!?…»])\s+(?=[\p{Lu}«0-9])/u)) {
    const next = out ? `${out} ${part}` : part;
    if (out && wordCount(next) > 25) break;
    out = next;
    if (wordCount(out) >= 8) break;
  }
  const words = out.split(/\s+/);
  return words.length <= 25 ? out : `${words.slice(0, 25).join(" ").replace(/[,;:]$/, "")}…`;
}

/** L'accroche enregistrée est-elle toujours ce qu'on dit en premier ? */
function opensWith(content: string | null | undefined, hook: string | null | undefined): boolean {
  const flat = (t: string) => t.replace(/[’]/g, "'").replace(/[«»"]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  return !!hook?.trim() && !!content && flat(content).startsWith(flat(hook));
}

/**
 * L'accroche d'un script : celle qui est enregistrée tant que le texte commence
 * par elle (29/12 : un mot corrigé dans le texte la coupait à 25 mots), sinon ce
 * qu'il dit en premier.
 */
export function currentHook(content: string | null | undefined, hook: string | null | undefined): string | null {
  if (opensWith(content, hook)) return hook!.trim();
  return hookFromContent(content) ?? (hook?.trim() || null);
}

export function reelLengthRefusal(platform: string | null | undefined, content: string | null | undefined): string | null {
  if (platform !== "reel" || !content) return null;
  const n = spokenWordCount(content);
  if (n < REEL_MIN_WORDS) return `Refusé : ${n} mots, environ ${spokenSeconds(n)} s. Un reel dure entre 1 et 2 minutes (${REEL_MIN_WORDS} à ${REEL_MAX_WORDS} mots). Ajoute de la matière : un fait, un exemple ou un retournement de plus, jamais une phrase qui redit. Rien n'a été enregistré.`;
  if (n <= REEL_MAX_WORDS) return null;
  return `Refusé : ${n} mots, c'est trop long pour un reel (plus de 2 minutes, maximum ${REEL_MAX_WORDS} mots). Une seule idée, coupe ce qui redit. Rien n'a été enregistré.`;
}

/**
 * Studio plein : le maximum se règle dans « Réglages » du Studio
 * (lib/studio-rules.ts). Au-delà, on perfectionne ceux qui existent.
 */
export function studioFullRefusal(count: number, max: number): string | null {
  if (count < max) return null;
  return `Refusé : ${count} scripts sont déjà dans le Studio (maximum ${max}, réglé par le coach). Pas de nouveau script : améliore un script existant avec modifier_script (hook, longueur, clarté). Rien n'a été enregistré.`;
}

/**
 * Accroches de reels d'essai (22/12) : 22 scripts réécrits gardaient celles de
 * l'ancien sujet. Un reel qui change de titre et de texte apporte les siennes.
 */
export function parseTrialHooks(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const clean = raw.filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, 200)).filter(Boolean);
  return [...new Set(clean)].slice(0, 4);
}

export function staleTrialHooksRefusal(platform: string | null | undefined, newSubject: boolean, hooks: string[]): string | null {
  if (platform !== "reel" || !newSubject || hooks.length >= 2) return null;
  return "Refusé : le reel change de titre et de texte, donc ses accroches de reels d'essai aussi. Donne 2 ou 3 accroches dans accroches_essai (4 à 12 mots, chacune un angle différent du même texte). Rien n'a été enregistré.";
}
