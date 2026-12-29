// Tics d'écriture IA (2026-11-17, retour d'Emmanuel : « le problème c'est pas
// ta X mais c'est ta Y, ça c'est toi qui inventes, c'est beaucoup trop IA »,
// et « carnet » écrit à la place de « logbook »). Règle du process Notion :
// on n'écrit qu'avec des mots et des tournures lus dans les transcripts. De vrais
// créateurs disent parfois « c'est pas X, c'est Y », mais nos textes en étaient
// pleins : ajouter_script et modifier_script les refusent.
// Fichier pur, testé dans lib/__tests__/ai-tics.test.ts.

export interface AiTic {
  /** Passage trouvé, tel quel. */
  found: string;
  /** Pourquoi c'est refusé. */
  why: string;
}

interface Pattern {
  re: RegExp;
  why: string;
  /** Les vrais créateurs le disent : permis ce nombre de fois, refusé seulement quand ça devient un tic. */
  allow?: number;
  /** Consigne de fond (pas une question de mots) : refusé même si la source le dit. */
  always?: true;
}

const PATTERNS: Pattern[] = [
  {
    // « Le problème, ce n'est pas ta motivation, c'est… », « le vrai problème c'est pas… »
    re: /\b(?:le|ton|ta|son) (?:vrai |seul )?(?:probl[eè]me|souci|frein|ennemi)\b[^.!?\n]{0,12}(?:ce n['’]est pas|c['’]est pas|n['’]est pas)\b[^.!?\n]{0,80}/gi,
    why: "« Le problème, ce n'est pas X, c'est Y » : tournure qu'il reconnaît tout de suite comme écrite par une IA, dis seulement ce que c'est",
  },
  {
    // « Ce n'est pas X, c'est Y » / « C'est pas X, c'est Y » dans la même phrase.
    re: /\b(?:ce n['’]est|c['’]est) pas\b[^.!?\n]{1,70}?,\s*(?:c['’]est|mais c['’]est|c['’]est surtout)\b/gi,
    why: "« Ce n'est pas X, c'est Y » : tournure qu'il reconnaît tout de suite comme écrite par une IA, dis seulement ce que c'est",
  },
  {
    // « … n'est pas X. C'est Y. » sur deux phrases.
    // Aussi à l'oral : « c'est pas une soirée. C'est les dix jours… » (15/12/2026).
    re: /\b(?:n['’]est|[cC]['’]est) pas\b[^.!?\n]{1,60}[.!]\s+(?:C['’]est|Ce sont)\b/g,
    why: "« X n'est pas Y. C'est Z. » : tournure qu'il reconnaît tout de suite comme écrite par une IA, dis seulement ce que c'est",
  },
  {
    // « Tu ne manques pas de X. Tu manques de Y. »
    re: /\btu ne manques pas d[e'’](?:\s*volont[ée]|\s*motivation|\s*discipline|\s*temps|\s*d['’]efforts|[^.!?\n]{1,40}[.!,]\s*(?:tu manques|il te manque))/gi,
    why: "« Tu ne manques pas de X, tu manques de Y » : tournure qu'il reconnaît tout de suite comme écrite par une IA, dis seulement ce que c'est",
  },
  {
    // « pas ta X mais ta Y », « pas ton X, mais ton Y »
    re: /\bpas (?:ta|ton|tes) [^.!?\n,]{1,30},? mais (?:c['’]est )?(?:ta|ton|tes)\b/gi,
    why: "« Pas ta X mais ta Y » : tournure qu'il reconnaît tout de suite comme écrite par une IA, dis seulement ce que c'est",
  },
  {
    // Contraste elliptique (2026-12-08, retour d'Emmanuel : « Ton corps a pas
    // tant changé. Ton regard sur lui, si. » « c'est nul, c'est trop IA »).
    re: /\b(?:a|as|ai|est|es|fait|fais|font|ont|n['’]a|n['’]as|n['’]est|n['’]es)\s+pas\b[^.!?\n]{0,60}[.!]\s+[^.!?\n]{1,50},\s*(?:si|oui|lui si|elle si)\s*[.!]/gi,
    why: "« X a pas changé. Y, si. » : contraste elliptique d'IA, dis seulement ce qui a changé",
  },
  {
    // 25/12/2026 : 2 reels sur 7 faisaient parler Emmanuel au féminin, comme la
    // créatrice dont venait le passage. « Toutes les semaines » reste permis.
    always: true,
    re: /\bon (?:[\p{L}'’]+ ){1,4}toutes\b(?! (?:les|ses|nos|leurs|vos|tes|mes)\b)|\bmoi la premi[eè]re\b|\bnous,? les (?:filles|femmes)\b/giu,
    why: "c'est Emmanuel qui parle, un homme : « moi le premier », « tout le monde se trompe »",
  },
  {
    // 24/12/2026 : dans 30 posts LinkedIn sur 40, à cause d'un plan imposé.
    always: true,
    re: /(?:^|\n)\s*Le (?:vrai |seul )?probl[eè]me\s*:/gi,
    why: "« Le vrai problème : » : étiquette collée dans presque tous les anciens posts, dis la phrase directement",
  },
  {
    always: true,
    re: /\bfais ça dans les (?:10|dix) (?:prochaines )?minutes\b/gi,
    why: "« Fais ça dans les 10 minutes » : consigne collée partout, dis juste quoi faire",
  },
  {
    // 24/12/2026 : 14 reels sur 72 avaient cette réplique seule sur sa ligne, contre
    // 8 vraies vidéos sur 210 qui disent « oui mais » (et jamais posé comme ça).
    always: true,
    re: /(?:^|\n)\s*«\s*(?:oui,?\s+mais|mais\s+moi|moi\s+(?:ça|j|je|si))(?!\p{L})[^»\n]*»\s*(?=\n|$)/giu,
    why: "« Oui mais… » seul sur sa ligne : même plan dans trop de reels, glisse l'objection dans une phrase ou enlève-la si la source ne la pose pas",
  },
  {
    // Corrections d'Emmanuel (24/12) : elles passent avant les mots du créateur.
    // Liste tenue dans Notion, page CERVEAU CLAUDE.
    always: true,
    re: /(?<!\p{L})f[ée]culents?(?!\p{L})/giu,
    why: "mot corrigé par Emmanuel : dis « glucides »",
  },
  {
    always: true,
    re: /(?<!\p{L})craqu(?:er|é|ée|és|ées|age|ages)(?!\p{L})/giu,
    why: "mot corrigé par Emmanuel : dis ce qui s'est passé (« t'as mangé un burger »)",
  },
  {
    always: true,
    // Aucun lien dans un reel, ni à l'oral ni à l'écran (Guide Reels) : toutes les variantes.
    re: /\blien\b[^.!?\n]{0,20}\b(?:en|dans|sur)\s+(?:ma |la |mon |le )?(?:bio|profil)\b|\b(?:check|regarde)\s+(?:la|ma)\s+bio\b/gi,
    why: "Lien en bio ou sur le profil : interdit dans un reel, fais commenter un numéro de guide ou COACHING",
  },
  {
    // Les transcripts disent « logbook ».
    re: /\bcarnets? d['’]entra[iî]nement\b|\bcarnets? de s[ée]ances?\b|\b(?:ton|tes|ce) carnets?\b/gi,
    why: "Les transcripts disent « logbook », pas « carnet »",
  },
  // Mots que les créateurs de référence ne disent jamais (2026-12-08, Emmanuel :
  // « Marvin ne dit jamais balance », « Matis Clouet ou Denis Gallois ne disent
  // jamais lundi ou plateau », « ne dis pas feuille de route mais roadmap »).
  {
    re: /\bcarnets?\b/gi,
    why: "Les transcripts disent « logbook », pas « carnet »",
  },
  {
    re: /\bfeuilles? de route\b/gi,
    why: "Les créateurs disent « roadmap », pas « feuille de route »",
  },
  {
    re: /\b(?:la|ta|ma|sa|une|les|tes|des|cette|sur|de)\s+balances?\b|\bbalances? (?:de cuisine|de salle de bain|connect[ée]es?)\b|\bp[eè]se-personnes?\b/gi,
    why: "Marvin ne dit jamais « balance » : parle de ton poids, de la pesée, de ton tour de taille",
  },
  {
    re: /\bplateaux?\b/gi,
    why: "Matis Clouet et Denis Gallois ne disent jamais « plateau » : dis « tu stagnes »",
  },
  {
    re: /\bboug(?:e|ent) plus\b(?!\s+(?:vite|souvent|longtemps|que|de)\b)/gi,
    why: "« Ça bouge plus » : 0 fois dans les 750 transcriptions. Dis « tu stagnes » ou « rien ne change »",
  },
  {
    re: /\blundis?\b/gi,
    why: "Matis Clouet et Denis Gallois ne disent jamais « lundi » : dis « demain », « ta prochaine séance », « cette semaine »",
  },
  // 23/12/2026 : huit vraies transcriptions passées dans ce contrôle, cinq étaient
  // refusées. « Sauf que », « Résultat, » et « concrètement » sont des mots de
  // Marvin et d'Ange-Marie : une fois par script, ils sont permis.
  // Connecteurs de rédaction (2026-12-09, Emmanuel : « c'est trop IA ») : une
  // vingtaine de reels finissaient sur « Résultat, la première… La deuxième… ».
  // Les créateurs disent « du coup », « au final », « et là », jamais ça en
  // début de phrase.
  {
    re: /(?:^|[.!?…]\s+|\n\s*)(?:Autrement dit\b|En r[ée]sum[ée]\b)/g,
    why: "Connecteur de rédaction (« Autrement dit », « En résumé ») : à l'oral, dis « en gros », « au final », « et là »",
  },
  {
    allow: 1,
    re: /(?:^|[.!?…]\s+|\n\s*)(?:R[ée]sultat\s*[,:]|Maintenant,)/g,
    why: "Connecteur de rédaction (« Résultat, », « Maintenant, ») : une fois par script, pas plus. Varie avec « du coup », « au final », « et là »",
  },
  {
    re: /\ble plus fou,? c['’]est\b|\bc['’]est dingue\b/gi,
    why: "« Le plus fou, c'est » / « c'est dingue » : formule d'IA pour relancer, raconte directement la suite",
  },
  // 2026-12-16 : les reels ne font pas de vues (Emmanuel : « les reel ne sont
  // pas assez bien »). Ces mots sont déjà dans la liste « Jamais » de la règle
  // d'écriture (content-vocabulary.ts) mais rien ne les bloquait.
  {
    allow: 1,
    re: /\bsauf (?:que\b|qu['’])/gi,
    why: "« Sauf que » : une fois par script, pas plus. Varie avec « mais », « le truc », « et là »",
  },
  {
    allow: 1,
    re: /\bconcr[eè]tement\b/gi,
    why: "« Concrètement » : une fois par script, pas plus. Donne directement l'exemple",
  },
  {
    re: /\bla v[ée]rit[ée],?\s*c['’]est que\b/gi,
    why: "« La vérité, c'est que » : formule d'IA (liste « Jamais »), dis la chose directement",
  },
  {
    re: /(?<!\p{L})(?:et l[àa],?\s*)?[çc]a devient (?:vraiment |super |tr[eè]s )?int[ée]ressant\b/giu,
    why: "« Ça devient intéressant » : remplissage pour relancer, l'info suivante doit tenir seule",
  },
  // Moule « je garde ou je vire » (2026-12-15, Emmanuel : « c'est en parlant
  // d'un employé, j'ai pas d'employé ! Réfléchis plus »). Chez Marvin, on
  // garde ou on vire un salarié : la situation n'existe ni pour Emmanuel ni
  // pour une débutante, la transposer à des exercices ou des aliments sonne
  // faux. On garde le principe du verdict par cas, avec des mots de la salle.
  {
    always: true,
    re: /\bje garde ou je vire\b|\bje vire\b(?:\s+direct)?|\bje garde totalement\b/gi,
    why: "« Je garde / je vire » : moule de Marvin pensé pour un employé, Emmanuel n'en a pas. Donne le verdict avec des mots de la salle (« tu le gardes », « tu l'enlèves », « tu le fais », « tu le laisses »)",
  },
  {
    always: true,
    re: /\breste sous cette vid[ée]o\b/gi,
    why: "« Reste sous cette vidéo » : consigne lourde dans le CTA, garde un seul geste (commente le mot)",
  },
  // 25/12/2026 : c'est un homme qui parle. Une taille en chiffres devient une échelle à
  // descendre, et « écris-moi ce que tu fais » sonne comme une avance.
  {
    always: true,
    re: /(?<!\p{L})(?:un|du|en|le|taille) (?:3[2-9]|4[0-9]|5[0-4])(?!\d|[.,]\d|\s*(?:%|€|°)|\s+(?!(?:mais|et|parce|quand|alors|c['’]est|que|à|pour|si)(?!\p{L}|\s*\d))\p{L})/giu,
    why: "Une taille de vêtement en chiffres, dite par un homme : elle s'y compare. Dis ce qu'elle remarque (« ton jean préféré ferme »)",
  },
  {
    always: true,
    re: /(?<!\p{L})[ée]cris[- ]moi (?:ce que tu fais|en (?:mp|dm|priv[ée]))/giu,
    why: "« Écris-moi ce que tu fais » : dit par un homme, ça sonne comme une avance. Demande-le en commentaire (« Dis-moi en commentaire… »)",
  },
];

/**
 * Tics d'IA trouvés dans un texte (un seul signalement par passage). `source` : les
 * passages du créateur. Une tournure qu'il dit lui-même n'est pas un tic, elle reste
 * autant de fois qu'il la dit (24/12, Emmanuel : « tu prends un mot bien et tu le
 * rends pas bien car tu prends des synonymes »).
 */
export function findAiTics(text: string | null | undefined, source = ""): AiTic[] {
  if (!text) return [];
  const out: AiTic[] = [];
  const seen = new Set<string>();
  for (const p of PATTERNS) {
    p.re.lastIndex = 0;
    const hits = [...text.matchAll(p.re)];
    const said = p.always ? 0 : [...source.matchAll(p.re)].length;
    if (hits.length <= Math.max(p.allow ?? 0, said)) continue;
    for (const m of hits) {
      const found = m[0].trim();
      const key = found.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ found, why: p.why });
    }
  }
  return out;
}

/** Message de refus pour les outils d'écriture (ajouter_script, modifier_script). */
export function aiTicsRefusal(tics: AiTic[]): string {
  return [
    "Script refusé : il contient des tournures qui ne viennent pas des transcripts.",
    ...tics.slice(0, 8).map((t) => `- « ${t.found} » : ${t.why}`),
    "Dis-le comme tu le dirais à un pote, avec tes mots (page Notion « Les mots qu'ils disent »). Rien n'a été enregistré.",
  ].join("\n");
}

// Accroches interdites (Notion, Bible J2, transcripts : « beaucoup de gens me
// demandent » et « dans cette vidéo je vais vous parler de » font décrocher
// dans les deux premières secondes). Vérifiées seulement sur l'ouverture :
// annoncer le plan plus loin dans une vidéo longue reste permis.
const WEAK_HOOKS: Pattern[] = [
  {
    re: /\b(?:beaucoup|plein) de (?:gens|personnes|filles|monde|vous)\b[^.!?\n]{0,25}\b(?:me )?(?:demandent|m['’]ont demand[ée]|me posent)/gi,
    why: "« Beaucoup de gens me demandent » : accroche interdite (J2), ouvre sur la vraie question telle qu'elle revient",
  },
  {
    re: /\bdans (?:cette|la) (?:vid[ée]o|reel|story)\b[^.!?\n]{0,20}\b(?:je vais|on va)\b[^.!?\n]{0,15}\b(?:parler|montrer|expliquer|voir)/gi,
    why: "« Dans cette vidéo je vais vous parler de » : accroche interdite (J2), commence directement par l'image, le paradoxe ou la question",
  },
  {
    re: /^\s*(?:salut|coucou|hello|bonjour)\s+(?:tout le monde|à tous|les filles|la team)\b/gim,
    why: "Ouverture par une salutation : accroche interdite (J2), les deux premières secondes doivent accrocher",
  },
  {
    // 2026-12-16 : ouverture qui se moque de la cible (filles qui débutent).
    re: /(?<!\p{L})[çc]a me fait (?:trop )?rire (?:celles|ceux|les filles|les gens)\b/giu,
    why: "« Ça me fait rire celles qui… » : tu te moques de la fille que tu veux toucher, ouvre sur ce qu'elle vit (« Tu refais la même séance depuis deux mois, et rien bouge ? »)",
  },
  {
    // 2026-12-16, source Dépôt rapide (Amine, « 5 erreurs ») : la personne
    // qui scrolle se demande ce qu'il y a pour elle ; se présenter avant le
    // sujet la fait partir.
    re: /(?<!\p{L})(?:moi,? c['’]est (?:emmanuel|manu)|je m['’]appelle|je suis (?:emmanuel|manu)|je suis coach)\b/giu,
    why: "Présentation en ouverture : elle se demande ce qu'il y a pour elle, ouvre sur son problème et garde qui tu es pour plus tard",
  },
  {
    re: /^\s*aujourd['’]hui,? (?:on va|je vais) (?:parler|voir|te parler|vous parler)\b/gim,
    why: "« Aujourd'hui on va parler de » : accroche interdite (J2), entre directement dans le sujet",
  },
];

/** Longueur d'ouverture vérifiée pour les accroches interdites. */
export const HOOK_WINDOW = 220;

/**
 * Accroches interdites trouvées dans l'ouverture : l'accroche donnée à part
 * (vérifiée en entier) et le début du contenu (les HOOK_WINDOW premiers caractères).
 */
export function findWeakHooks(accroche: string | null | undefined, contenu: string | null | undefined): AiTic[] {
  const opening = [accroche ?? "", (contenu ?? "").slice(0, HOOK_WINDOW)].filter(Boolean).join("\n");
  if (!opening.trim()) return [];
  const out: AiTic[] = [];
  const seen = new Set<string>();
  for (const p of WEAK_HOOKS) {
    p.re.lastIndex = 0;
    for (const m of opening.matchAll(p.re)) {
      const found = m[0].trim();
      if (seen.has(found.toLowerCase())) continue;
      seen.add(found.toLowerCase());
      out.push({ found, why: p.why });
    }
  }
  return out;
}

/** Message de refus pour une accroche interdite. */
export function weakHooksRefusal(hooks: AiTic[]): string {
  return [
    "Script refusé : l'accroche fait partie des ouvertures interdites (Notion, Bible J2).",
    ...hooks.slice(0, 4).map((h) => `- « ${h.found} » : ${h.why}`),
    "Ouvertures qui marchent : casser une image qu'elle a en tête, son idée reçue, un paradoxe avec « pourtant », son corps ou sa situation maintenant, une vraie question de cliente (questions_clientes). Rien n'a été enregistré.",
  ].join("\n");
}
