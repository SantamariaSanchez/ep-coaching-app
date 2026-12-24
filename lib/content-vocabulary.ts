// Vocabulaire du Studio (2026-10-13, retour direct du fondateur :
// « tout ce qui est dans TRANSCRIPTION, c'est ton vocabulaire ; il y a des
// mots dans les scripts actuels qui ne sont pas dans le vocabulaire, mets-les
// à jour »). Source unique : la page Notion « Dictionnaire EP Coaching : les
// mots à utiliser », construite à partir des vrais transcripts (Hans Kadss,
// Marvin Ndiaye, Leo Garret, ThePrepDad, Matis Clouet, Hormozi, Leo
// Grindarss, Denis Gallois). Ici on n'en garde que ce qui sert dans l'appli :
//  1. les mots à bannir, avec la formule du dictionnaire qui les remplace,
//     pour signaler un script hors vocabulaire directement sur sa carte ;
//  2. le bloc de règles collé devant chaque prompt copié depuis le Studio.
// Fichier pur (aucun import serveur), utilisable côté client.

import { REEL_TITLE_MAX_CHARS, REEL_TITLE_MAX_WORDS, REEL_TITLE_MIN_WORDS } from "@/lib/reel-title";
import { findAiTics } from "./ai-tics";
import { ICP_PROMPT_BLOCK } from "./icp";

export interface VocabularyIssue {
  /** Ce qui a été trouvé dans le texte (tel quel). */
  found: string;
  /** Pourquoi ça sort du vocabulaire. */
  why: string;
  /** Par quoi le remplacer (formule du dictionnaire). */
  fix: string;
}

interface Rule {
  re: RegExp;
  why: string;
  fix: string;
}

// Les règles du fondateur passent en premier : ce sont celles qui coûtent le
// plus cher si elles partent en ligne (bio, étude citée, tiret, etc.).
const RULES: Rule[] = [
  // La cible est une femme (page Cible) : on s'adresse à elle au féminin.
  // 172 guides lui parlaient au masculin jusqu'au 24/12/2026.
  { re: /(?<![a-zà-ÿ])(?:tu es|t'es|tu te sens|te sentir|tu restes|tu seras|tu arrives|es-tu)(?: (?:pas|plus|trop|déjà|vraiment|souvent|un peu|toujours|très|encore|tout|juste))* (?:perdu|planté|débutant|prêt|motivé|fatigué|stressé|frustré|bloqué|seul|sûr|content|assis|convaincu|découragé|concentré|épuisé|blessé|musclé|régulier|obligé|affamé|satisfait|essoufflé|gêné|inscrit)(?![a-zà-ÿ])/gi, why: "Parlé au masculin", fix: "La cible est une femme : « prête », « seule », « débutante »." },
  { re: /lien (?:est )?(?:en|dans (?:ma|la)) bio|dans (?:ma|la) bio/gi, why: "Jamais de lien dans la bio", fix: "Reel : « Commente [numéro du guide] et je te l'envoie ». YouTube : « le lien est dans la description »." },
  { re: /\b(?:une|selon une|d'après une) [ée]tudes?\b|\bchercheurs?\b|\brevue scientifique\b/gi, why: "Aucune étude ni source citée", fix: "Parle comme un coach qui sait : « je vais être très clair là-dessus », « tu vas voir »." },
  { re: /[—–]/g, why: "Jamais de tiret cadratin ou demi-cadratin", fix: "Une virgule, un point, ou deux phrases." },
  { re: /j'accompagne (?:les|des) (?:gens|personnes|coachs)/gi, why: "Phrase de positionnement corporate", fix: "Dis ce que tu fais en vrai : « je suis coach », « mes clients ont un suivi chaque semaine »." },
  { re: /@santamariasanchezep(?![_\w])|instagram\.com\/santamariasanchez_\b|@santamariasanchez_(?=\s*(?:sur )?(?:insta|instagram|threads))/gi, why: "Compte Instagram mal écrit", fix: "Le compte Instagram et Threads est @santamariasanchezep_ (avec le tiret bas final)." },
  { re: /\bici c'est @\w+/gi, why: "Présentation inutile dans la description", fix: "Commence directement par la douleur ou l'idée du reel." },
  { re: /aujourd'hui,? on va parler d[eu]/gi, why: "Ouverture interdite", fix: "Ouvre sur la douleur, avec les mots de celle qui regarde." },
  { re: /\bn'h[ée]sitez? pas\b|\bau plaisir\b/gi, why: "Ton corporate", fix: "« Dis-moi en commentaire », « le lien est dans la description »." },
  // Jargon de coach LinkedIn et de vente.
  { re: /\bgame[- ]changer\b/gi, why: "Jargon", fix: "« ça change tout », « c'est ce qui fait la différence »" },
  { re: /\bmine d'or\b/gi, why: "Jargon", fix: "« c'est le nerf de la guerre »" },
  { re: /\binsane\b|\bde malade\b/gi, why: "Jargon", fix: "« c'est une dinguerie » (rare), « c'est dingue »" },
  { re: /\blitt[ée]ralement\b/gi, why: "Tic à bannir", fix: "« en fait », « vraiment »" },
  { re: /\bmindset\b/gi, why: "Jargon", fix: "« la tête », « ta façon de voir les choses »" },
  { re: /\bboost(?:er|e|es|ez)\b/gi, why: "Jargon", fix: "« faire monter », « aider »" },
  { re: /\bhacks?\b/gi, why: "Jargon", fix: "« une astuce », « un truc simple »" },
  { re: /\bscal(?:er|e|ing)\b/gi, why: "Jargon business", fix: "« faire grandir ton activité », « avoir plus de clients »" },
  { re: /\bhigh ticket\b|\bclos(?:er|ing)\b|\bsett(?:er|ing)\b|\bfunnel\b|\bnurturing\b|\bshow-?up\b/gi, why: "Jargon de vente", fix: "« appel », « offre », « prendre un appel »" },
  { re: /\bm[ée]thode miracle\b/gi, why: "Interdit (sauf pour la dénoncer)", fix: "« c'est de l'arithmétique »" },
  { re: /\bapporter de la valeur\b|\bproposition de valeur\b|\bsynergie\b|\boptimiser (?:son|ton|votre) potentiel\b/gi, why: "Mot corporate", fix: "« t'aider », « te faire gagner du temps »" },
  { re: /\brevenus? passifs?\b|\bz[oô]ne de g[ée]nie\b/gi, why: "Jargon", fix: "À retirer." },
  // Mots trop savants : les créateurs les traduisent quand ils les disent.
  { re: /\btension m[ée]canique\b/gi, why: "Trop savant", fix: "« monter en charge », « aller proche de l'échec »" },
  { re: /\bp[ée]riodisation\b/gi, why: "Trop savant", fix: "« comment tu organises tes semaines »" },
  { re: /\bNEAT\b|\bthermogen[eè]se\b/gi, why: "Trop savant", fix: "« ton nombre de pas », « ce que tu dépenses dans la journée »" },
  { re: /\bcatabolisme\b|\bcatabolique\b/gi, why: "Trop savant", fix: "« perdre du muscle »" },
  { re: /\bmacronutriments?\b/gi, why: "Trop savant", fix: "« macros »" },
  { re: /\bbiom[ée]canique\b/gi, why: "Trop savant", fix: "« la façon dont tu fais le mouvement »" },
  // Interdits EP Coaching.
  { re: /\bbarres?\b/gi, why: "Interdit EP Coaching (« barre »)", fix: "« monter en charge », « sur la machine »" },
  { re: /\badh[ée]rences?\b/gi, why: "Mot d'Emmanuel : adhésion, jamais adhérence", fix: "« adhésion »" },
  { re: /\[CHAPITRE|\bchapitres?\s+horodat|\btimecodes?\b/gi, why: "Jamais de chapitres ni de timecodes (les vraies vidéos de référence n'en ont pas)", fix: "Annonce les parties à l'oral : « premier point », « deuxième point »." },
  { re: /\bTrajectoire\b/g, why: "Le nom de la méthode est « Road map »", fix: "« Road map »" },
  { re: /\baccroches?\b/gi, why: "Mot banni du dictionnaire", fix: "« hook »" },
  { re: /\bpaliers?\b/gi, why: "Mot banni du dictionnaire", fix: "« niveau »" },
  { re: /\bframework\b|\bbottleneck\b|\bquick win\b|\bsweet spot\b|\bbest practices?\b|\bnext steps\b|\blead magnet\b|\bonboarding\b|\bbook a call\b/gi, why: "Anglicisme banni du dictionnaire", fix: "« cadre », « goulot d'étranglement », « victoire rapide », « guide gratuit », « arrivée du client », « réserver un appel »" },
  { re: /\bdisponibilit[ée] [ée]nerg[ée]tique\b|\bPSMF\b|\bRED-?S\b/gi, why: "Trop savant / hors du champ d'un coach", fix: "« manger trop peu » ; en cas de doute, un professionnel de santé" },
  // Shorts viraux (Jenny Hoyos, dépôt du 11/12) : une transition « on y va »
  // casse le rythme juste après le hook ; on enchaîne sur l'action.
  { re: /\bc'est parti\b|\bsans plus attendre\b|\ballons-y\b|\bon (?:y va|commence) tout de suite\b|\blet'?s go\b/gi, why: "Transition qui casse le rythme après le hook", fix: "Enchaîne direct sur l'action : « du coup j'ai... », « alors j'ai pris... »." },
  // Prise de parole (transcription déposée par Emmanuel, lue le 22/12) :
  // s'excuser avant de parler apprend à la spectatrice à douter de la suite.
  { re: /\bpetite vid[ée]o rapide\b|\bd[ée]sol[ée]e? (?:pour|de|si)\b|\bje (?:ne )?sais pas si (?:[çc]a va|c'est) (?:t'|vous )?(?:aider|int[ée]resser|clair|utile)|\bc'est peut-[êe]tre b[êe]te,? mais\b/gi, why: "Tu t'excuses avant de parler, elle doute de la suite", fix: "Dis la phrase directement, sans la rabaisser." },
  { re: /\bMRR\b|\bRPM\b|\bB2[BC]\b|\bgo to market\b|\bvibe cod/gi, why: "Jargon SaaS", fix: "À retirer : parle de clients, d'abonnés, de vues." },
];

/** Contrôle un texte de script : ce qui sort du vocabulaire du dictionnaire. */
export function checkVocabulary(text: string | null | undefined): VocabularyIssue[] {
  if (!text) return [];
  const out: VocabularyIssue[] = [];
  const seen = new Set<string>();
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    for (const m of text.matchAll(rule.re)) {
      const key = `${rule.why}|${m[0].toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ found: m[0], why: rule.why, fix: rule.fix });
    }
  }
  for (const tic of findAiTics(text)) out.push({ found: tic.found, why: tic.why, fix: "Réécris avec une tournure lue dans les transcripts." });
  return out;
}

/** Vouvoiement dans un script (le tutoiement est la règle). */
export function usesVous(text: string | null | undefined): boolean {
  if (!text) return false;
  // « rendez-vous » est un nom commun, pas du vouvoiement.
  // « vous tournez » parle de 2 personnes sur la même machine.
  return /\b(vous|votre|vos)\b/i.test(text.replace(/rendez-vous/gi, "rendez").replace(/\bvous tournez\b/gi, "on tourne"));
}

// ── Formules du dictionnaire (version EP Coaching) ───────────────────────
// Construites uniquement avec des mots présents dans les transcripts.

export const DICTIONARY_HOOKS = [
  "Comment [faire X] ? Je parie que tu as déjà essayé [Y] avant.",
  "La majorité des gens pensent qu'ils ont un problème de [X]. C'est pas du tout le cas.",
  "Tu peux [faire X] et ne jamais [obtenir Y]. Pourquoi ?",
  "J'aimerais casser un petit peu un mythe : [mythe].",
  "Tu as trop d'infos, et aucune priorité.",
  "Si tu as [situation], arrête de [ce qu'elle fait].",
  "[A] et [B], c'est pas la même chose. Et je vais t'expliquer pourquoi.",
  "Tout le monde s'est fait avoir au moins une fois, et moi le premier.",
  "Je vais aller droit au but et te faire gagner du temps.",
  "La grosse chose évidente, c'est ça le problème. Pas les 100 autres.",
  "Ras le bol, on met les choses au clair : [vérité].",
  "Tu penses que [X] est compliqué. En vrai, c'est beaucoup plus simple que tu ne le penses.",
  "Vrai ou faux : [affirmation]. Faux.",
  "On te présente toujours un ennemi, puis on te vend la méthode.",
  "Ces méthodes fonctionnent à partir du moment où tu es en déficit calorique.",
];

export const DICTIONARY_TRANSITIONS = [
  "Premier point... Deuxième point... Et le dernier point, c'est...",
  "Bon, on passe au deuxième point.",
  "Ça, c'est la première chose à retenir. Mais c'est pas tout.",
  "Dernier point, et pas des moindres.",
  "Jusqu'ici on a parlé de [A]. Maintenant on attaque le nerf de la guerre : [B].",
  "On change de problème.",
  "Je m'explique.",
  "Regarde bien ce calcul.",
  "Ce passage est important parce que...",
  "Je prends un exemple simple.",
  "Pour te donner un ordre d'idée...",
  "Ça dépend de ta situation. C'est du cas par cas.",
  "Ce que je te donne là, c'est ma vision et c'est pas la vision. Rien n'est imposé, tout est proposé.",
  "Ce conseil n'est pas pour toi si [situation].",
];

export const DICTIONARY_ENDINGS = [
  "Donc si je devais récapituler cette vidéo, il y a [N] choses à retenir.",
  "Ce que tu dois retenir, c'est que [idée].",
  "Le lien est dans la description si ça t'intéresse.",
  "Abonne-toi pour retrouver de nouvelles vidéos sur le training, la nutrition et le bodybuilding.",
  "Le plus important, c'est de passer à l'action.",
  "Merci d'avoir regardé, et je te dis à très vite.",
];

/**
 * Ce qu'on a vraiment observé dans les transcripts lus (ThePrepDad, Marvin
 * Ndiaye, Yomi Denzel, 0RIR, script validé par Emmanuel). Court et utile :
 * pas une grille à cocher, une façon de parler.
 */
export const SCRIPT_VOICE_POINTS = [
  "- Ouverture : la question qu'elle se pose, posée avec ses mots, un faux problème (« La majorité des gens pensent... C'est pas du tout le cas »), un paradoxe ou une règle courte. Jamais une scène inventée (« Il y a deux mois, t'étais à fond... »), jamais « aujourd'hui on va parler de ».",
  "- Ensuite : une phrase de présentation, la promesse (« je vais t'expliquer pourquoi »), une nuance honnête (« c'est ma vision et c'est pas la vision »), le lien du guide en description.",
  "- Les parties s'annoncent à l'oral : « Premier point, ... », « Bon, on passe au deuxième point », « Dernier point et pas des moindres ». Aucun titre de partie écrit, AUCUN chapitre, AUCUN timecode.",
  "- Dans chaque partie : l'idée, pourquoi c'est vrai, un exemple chiffré refaisable (« Pour te donner un ordre d'idée, imaginons que tu pèses 80 kg »), la nuance (« ça dépend »), puis la règle courte.",
  "- Déroulé d'une partie YouTube quand on explique un principe (relevé dans une vidéo de méthode d'étude) : c'est quoi en une phrase, comment ça se passe dans la vraie vie, ce que ça donne pour elle (le geste exact), l'erreur la plus commune, puis la règle redite en une phrase. L'histoire vraie qui prouve le principe se garde pour la dernière partie.",
  "- Phrases courtes qui posent (« Non. », « C'est pas du tout le cas. »), d'autres plus longues qui expliquent. Une relance toutes les deux ou trois minutes, pas à chaque paragraphe.",
  "- Avant d'écrire une vidéo YouTube : le titre et la miniature d'abord (c'est la promesse), puis la liste de tout ce qui doit être vrai à la fin pour que le titre soit vrai. La vidéo est finie quand chaque point est tenu, pas quand le sujet a été couvert.",
  "- Hook YouTube : répondre au doute qui reste (est-ce que la vidéo va tenir sa promesse, pourquoi l'écouter, comment il va m'y amener, est-ce que c'est pour moi), puis donner une première vraie valeur le plus vite possible.",
  "- Avant d'écrire une vidéo YouTube (Jake Trinder) : prouver la demande. Il faut au moins une vidéo d'une autre chaîne qui a fait nettement plus de vues que la moyenne de sa chaîne sur ce sujet, avec les mots de la cible. Pas de preuve, on change de sujet ou on le relie à un résultat qu'elle veut déjà (perdre du gras, des fessiers, être à l'aise à la salle).",
  "- Les 30 premières secondes, dans cet ordre : la promesse (redire ce qu'elle a cliqué), la preuve (pourquoi écouter Emmanuel sur CE sujet, vraie), puis tout de suite une première chose utile. Pas de plan récité (« cinq points ») ni de « reste jusqu'au bout ». Le but est qu'elle soit satisfaite d'avoir cliqué, pas de la retenir avec des effets : un visuel qui n'aide pas à comprendre ne sert à rien.",
  "- Une vidéo qui fait des vues hors de la cible abîme la chaîne : la chaîne est une seule campagne pour une seule fille. Plus précis coûte des vues, on paie ce prix si elle se sent comprise.",
  "- Appel à l'action YouTube : donner la suite logique de ce qu'elle est venue chercher (le guide qui prolonge exactement la vidéo), jamais demander quelque chose pour quoi elle n'a pas cliqué.",
  "- Partager le savoir, vendre la personnalisation : la méthode se donne en entier, rien n'est gardé pour le coaching. Ce que le coaching apporte, c'est l'adaptation à elle (son corps, son emploi du temps, ses blocages), jamais une info cachée.",
  "- Audience froide : chaque contenu est écrit pour une fille qui ne connaît rien d'Emmanuel. On parle à UNE personne (« tu »), jamais à un groupe.",
  "- Chaque vidéo est peut-être la seule qu'elle verra : elle se comprend sans les précédentes (jamais « comme je disais dans ma dernière vidéo »), et elle finit sur une suite qu'on garde (le guide reçu par message ou mail), pas sur « à la semaine prochaine ». Avant de tourner, une question : est-ce que ce sujet la rapproche d'un pas de ce que le coaching lui apporte ? Sinon, on ne le fait pas.",
  "- Intro YouTube, les 4 temps (Caleb Ralston) : interpeller la cible, une crédibilité liée au sujet de la vidéo (vraie, jamais inventée), ce qu'elle saura faire à la fin, puis une première vraie leçon avant la première minute.",
  "- Crédibilité par l'aveu (Hormozi) : avant d'affirmer ce qu'Emmanuel sait faire, dire deux ou trois choses vraies où il n'est pas bon, prises dans notes_vecues et jamais inventées, puis l'affirmation. Une affirmation précédée d'aveux vrais se croit plus facilement. Jamais un aveu qui touche au corps ou à la santé de la cible.",
  "- Croyance du compte, répétée partout comme une association : les filles qui débutent la muscu et veulent perdre du gras doivent progresser en charge sur quelques exercices, pas courir après la brûlure des routines TikTok. On optimise pour la confiance, pas pour la viralité : un sujet hors niche qui fait des vues mais pas de leads est une erreur.",
  "- Répartition du Studio : 70 % de formats qui ont déjà marché, 20 % de variantes (autre hook, autre décor, autre façon de dire), 10 % d'essais nouveaux. Dans la niche : surtout du fond, un peu de large, le personnel saupoudré dans les vidéos, jamais une vidéo dédiée.",
  "- La confiance passe avant la vente : avant chaque appel à l'action, se demander si ça augmente ou baisse la confiance. Le contenu vend tout seul quand il montre le process, traite une objection ou raconte un vrai résultat de cliente (avec accord, jamais inventé), suivi d'un appel à l'action doux.",
  "- Histoires utilisables : l'origine d'Emmanuel, un échec, une réussite, une cliente (vraie), un contre-pied du milieu fitness. Structure : hook, problème, chemin, leçon, appel à l'action. Uniquement ce qui est dans notes_vecues ou les transcripts.",
  "- Clarté de l'action : on ne contrôle pas ce qu'elle fera de la vidéo, seulement la clarté. Avant la fin, une action nette à faire dès sa prochaine séance ou son prochain repas, en une phrase.",
  "- Fin YouTube : « Donc si je devais récapituler cette vidéo... », puis UNE seule suite. Si la vidéo qui règle le problème d'après est en ligne, on y renvoie (« Aujourd'hui t'as réglé X. Il reste Y, je te le montre dans cette vidéo juste ici »). Sinon, le guide gratuit. L'abonnement tient en une phrase, la question va en commentaire épinglé, l'audit reste dans la description. La ressource, elle, se donne au premier tiers de la vidéo.",
  "- Titre YouTube : ce que la fille choisit de regarder, pas ce qu'elle dit vouloir. Le titre parle du grand sujet avec les mots qu'elle tape (« perdre du gras du ventre »), jamais de la solution qu'elle ne connaît pas encore ; la vidéo, elle, reste précise. Sujet déjà fait mille fois : garder le grand sujet et ajouter un détail neuf (une durée, une situation), sans le rendre plus étroit.",
  "- Avant de garder un format YouTube : chercher aussi les vidéos du même format qui n'ont pas marché, et noter ce qui change entre les deux. Une vidéo qui a percé chez quelqu'un d'autre est une piste, pas une décision.",
  "- Conversation à deux (podcast 0RIR) : une question posée à chacun, « ça dépend avant tout de l'objectif », des fourchettes plutôt que des chiffres secs, et la règle qui revient : la meilleure diète est celle que tu vas réussir à tenir. En musculation, c'est la stimulation du muscle qu'on cherche, pas la charge la plus lourde.",
  "- Reel à deux voix (relevé chez Marvin Ndiaye) : deux personnes du même quotidien se répondent, chaque réplique commence par « Moi je » ou « Moi j'ai » et reprend la même étape (arrivée à la salle, choix des exercices, suivi des charges, semaine suivante). Aucun connecteur entre les répliques, le texte à l'écran résume chaque réplique en trois mots, la première voix n'est jamais moquée. Fin : un seul mot à commenter.",
  "- Reel : la cible et l'erreur dans la première phrase, un format net (vrai ou faux, 3 erreurs, 4 étapes numérotées, un calcul « prends X, multiplie par Y »), une punchline, un seul mot ou numéro à commenter.",
];

export const SCRIPT_VOICE_NOTES = [
  "FAÇON D'ÉCRIRE UN SCRIPT, TELLE QU'ON LA VOIT DANS LES VRAIES RÉFÉRENCES :",
  ...SCRIPT_VOICE_POINTS,
].join("\n");

/**
 * Règles collées devant chaque prompt copié depuis le Studio, pour que
 * Claude écrive avec le vocabulaire des transcripts et pas avec le sien.
 */
export const VOCABULARY_PROMPT_BLOCK = [
  "RÈGLES D'ÉCRITURE (vocabulaire des créateurs de la niche, à respecter à la lettre) :",
  "- Tutoiement, ton direct. Écris comme on parle : des phrases de 12 à 18 mots en moyenne, reliées par « parce que », « mais », « donc », « et si », « alors que ». Une suite de phrases de cinq mots sonne récitée (relevé sur 467 transcriptions).",
  "- « Ton corps » : une fois au plus dans un reel, deux dans une vidéo longue. Marvin ne le dit jamais. Dis « tu », tes muscles, ton poids, ta dépense, ton gras.",
  "- Avant de garder une phrase, justifie-la : de quelle vraie vidéo vient sa tournure, et à quoi elle sert (apprendre, relancer, faire réagir). Pas de réponse, tu l'enlèves.",
  "- Moule qui marche : une affirmation dès la première phrase, « parce que » juste derrière, l'objection qu'elle a en tête avec sa réponse, ce qu'elle fait à la place, puis une question à laquelle elle répond en un mot (« et par curiosité, toi ça part d'où en premier ? »).",
  "- Quatre structures de vraies vidéos, à choisir selon le sujet et à ne jamais prendre deux fois de suite : 1) au lieu de X, dis Y (quatre ou cinq remplacements numérotés, chacun justifié tout de suite, puis « laquelle tu dis tout le temps ? ») ; 2) ce que t'as déjà remarqué sans le comprendre, l'explication avec un vieux détail, un petit twist, puis à quoi ça te sert ; 3) la scène rejouée au téléphone ou à la porte, pourquoi on tombe dedans, puis quoi répondre mot pour mot ; 4) la nouveauté utile (ce qui change, le moment gênant que ça évite, où cliquer dans les réglages).",
  "- Mots à utiliser : en fait, tout simplement, en gros, du coup, ouais mais, je m'explique, regarde bien, c'est aussi simple que ça, le nerf de la guerre, la base des bases, c'est du cas par cas. Métier : diète, déficit, surplus, maintenance, macros, adhésion, séance, monter en charge, proche de l'échec, check-in, suivi, roadmap, logbook. Dis « prise de muscle » et « perte de gras » ; « prise de masse » et « sèche » seulement quand le sujet reprend le mot que les gens tapent.",
  "- Hooks types : « Est-ce que je dois perdre du gras avant de prendre du muscle ? » « La majorité des gens pensent qu'ils ont un problème de X. C'est pas du tout le cas. » « J'aimerais casser un petit peu un mythe. »",
  "- Fins types : « Donc si je devais récapituler cette vidéo... » « Ce que tu dois retenir, c'est que... » « Le plus important, c'est de passer à l'action. »",
  "- INTERDITS : citer une étude ou un chercheur, inventer un chiffre ou un témoignage, le tiret cadratin, tout chapitre ou timecode, « lien en bio », « aujourd'hui on va parler de », « j'accompagne les gens qui », adhérence (dis adhésion), Trajectoire (dis Road map), mindset, game changer, booster, hack, scaler, littéralement, tension mécanique, périodisation, macronutriments, « barre » (dire « monter en charge »), l'âge d'Emmanuel.",
  "- Jamais : « concrètement », « sauf que », « la vérité, c'est que », les contrastes « ce n'est pas X, c'est Y », « le problème c'est pas X », « tu ne manques pas de X, tu manques de Y », « X a pas changé. Y, si. ». Mots que les créateurs ne disent jamais : balance (l'objet), lundi, plateau, carnet, feuille de route.",
  "- Méthode MATRICE : un seul contenu réel lu dans Notion par script, recopié phrase par phrase, seul le sujet change. Si tu ne peux pas dire de quel créateur vient la phrase, réécris-la.",
  "- Choix du reel modèle : garde un passage seulement si la vidéo a fait plus de vues que le compte n'a d'abonnés, si elle se refait avec un téléphone dans une salle ou une chambre, et si tu l'as regardée jusqu'au bout. Un seul non et tu passes à la suivante.",
  "- Cible : femmes de 18 ans et plus qui débutent la muscu et veulent perdre du gras sans culpabiliser.",
  `- Titre d'un reel (texte à l'écran) : une ligne, ${REEL_TITLE_MIN_WORDS} à ${REEL_TITLE_MAX_WORDS} mots, ${REEL_TITLE_MAX_CHARS} caractères au plus, aucune ponctuation (ex. « Ta routine fessiers TikTok »).`,
  "- Ouverture d'un reel : le sujet et ce qu'elle y gagne (ou ce qu'elle veut éviter), en une phrase courte (quinze mots environ) qu'on ne peut comprendre que d'une façon. Le texte à l'écran, l'ouverture parlée et l'image disent la même chose. Les deux à quatre phrases suivantes confirment tout de suite la promesse de l'ouverture.",
  "- Rétention d'un reel : chaque phrase fait avancer l'idée, aucune redite, aucune mise en place avant le sujet. Une liste annonce son nombre et dit lequel compte le plus (« le troisième, c'est celui que tout le monde rate ») pour qu'elle reste jusqu'au bout. Vers 4 à 7 secondes, une phrase relance (« ouais mais », ce qu'elle risque si elle continue comme ça).",
  "- Précision : décris la situation exacte qu'elle vit (l'heure, l'endroit, l'objet, la quantité) plutôt qu'un mot vague : « tu finis le paquet de céréales debout dans la cuisine à 23 h » plutôt que « tu craques ». Elle doit s'y voir.",
  "- Valeur d'un reel : chaque conseil vient avec un exemple tiré de sa vie, et en sortant du reel elle peut appliquer au moins un geste tout de suite (si elle ne peut rien faire, il manque du concret). Alterne une phrase longue qui explique et une phrase courte, jamais trois courtes de suite : c'est ce qui sonne récité.",
  "- Short et reel (méthode des shorts viraux, à appliquer PAR-DESSUS le moule d'un vrai transcript de créateur, jamais à sa place : on garde ses phrases, son ordre et ses connecteurs, puis on vérifie ces points) : 1) le hook est d'abord une image, compréhensible sans le son, qui pourrait servir de miniature YouTube ; 2) la phrase juste après annonce ce qu'elle verra à la fin (« et à la fin je te montre... ») : hook + annonce en trois secondes ; 3) zéro transition « c'est parti » : on enchaîne direct sur l'action ; 4) l'histoire avance par « mais » et « du coup » (un rebondissement par étape), pas par « et puis » ; 5) une liste annoncée (« trois étapes ») pour qu'elle sache où elle en est ; 6) écris la dernière phrase AVANT le reste et coupe juste après elle, pas une seconde de trop.",
  "- Short et reel, en plus : le hook ne donne pas seulement envie de savoir la suite, il lui fait sentir que la suite va lui servir. Entre deux parties, une relance courte qui garde la boucle ouverte (« et c'est pas encore le plus important »).",
  "- Ordre pour convaincre : d'abord une scène où elle se reconnaît, ensuite le chiffre ou l'explication, et seulement à la fin pourquoi on peut te croire. Jamais tes diplômes ou ton parcours en ouverture.",
  "- Le problème avant la solution : elle doit sentir ce que son problème lui coûte (sa soirée, sa semaine, son envie d'y retourner) avant d'entendre un conseil. Une solution donnée trop tôt n'intéresse personne. Un ressenti ne se nomme pas, il se montre avec un détail (« t'as la main sur la poignée de la salle et tu fais demi-tour » plutôt que « t'as peur »).",
  "- Le miroir : une histoire ou un exemple, même celui d'Emmanuel, se retourne vers elle avant la fin (« si je te raconte ça, c'est parce que... »), avec une seule chose à faire. Si cette phrase ne peut pas se finir, l'histoire est à retirer.",
  "- La phrase à retenir : dix mots au plus, affirmée sans « je pense » ni « peut-être », placée juste avant la fin. C'est elle qu'elle répète à sa copine. Écris-la en premier ; elle seule a le droit d'être dite deux fois. Après elle, l'appel à l'action et rien d'autre.",
  "- Mots simples : un mot qu'une fille de 12 ans ne comprend pas se remplace par ce qu'il veut dire (« ce que tu dépenses dans la journée » plutôt qu'un terme technique). Plateformes : Instagram = très visuel et sous-titré à chaque seconde, pensé pour être envoyé à une copine ; YouTube Shorts = un peu plus long, plus d'histoire, environ 30 à 35 secondes.",
  "- Haut de l'entonnoir (vues, abonnées, commentaires) : on a le droit à la prise de position qui fait débat (une idée reçue fitness, une tendance TikTok, une actu du moment), à une anecdote vraie d'Emmanuel ou d'une situation que la cible vit, et à une opinion tranchée. Toujours vrai, jamais d'attaque personnelle, jamais un fait inventé ; finir par une question qui fait réagir (« t'es d'accord ? ») quand ce n'est pas un reel à numéro de guide.",
  ICP_PROMPT_BLOCK,
  "- Fin d'un reel : une seule phrase d'action, puis plus rien. Reel à guide : « abonne-toi, commente [numéro] et je t'envoie le guide en privé », le numéro toujours à la fin et jamais plus tôt. Sujet large : une question facile à répondre en un mot. « Envoie ça à... » reste rare (aucune des 467 vraies vidéos relevées ne le dit). Jamais « like ».",
  "- L'amplificateur : juste après l'ouverture, une phrase courte qui la fait se pencher vers l'écran (« la troisième fait un peu mal », « et c'est fait exprès », « juste avec le bruit »). Elle ajoute une surprise, elle ne répète pas l'ouverture.",
  "- Histoire vraie (relevé dans des reels de culture) : 1) la phrase choc ou le fait bizarre ; 2) qui, quand, où, en une phrase ; 3) l'obstacle ; 4) le retournement ; 5) un détail drôle ou visuel qu'on retient ; 6) ce que ça change pour elle. Date et lieu vérifiés sur une source ; une phrase seulement rapportée s'écrit « aurait répondu ».",
  "- Reel de culture : aucune phrase signature recopiée d'un reel à l'autre. La fin parle de ce sujet-là, comme « et si t'en connais d'autres, on se donne rendez-vous en commentaire » ou « et ça te fait une petite anecdote à raconter ».",
  "- Un mot savant ou une notion s'explique par une scène de sa journée (« laconique : tu lui écris un roman, il t'envoie ok »), jamais par la définition du dictionnaire.",
  "- Appel à l'action : reel = faire commenter un numéro de guide ou un mot clé (PROG, DIETE, COACHING, APPLI...) ; YouTube = « le lien est dans la description » ; LinkedIn et Threads = un lien OU une question, jamais les deux.",
].join("\n");
