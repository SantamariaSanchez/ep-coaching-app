// Bibliothèque de questions pour l'appel de vente (app/dashboard/coach/
// admin/ventes) — retour direct 2026-09-18 : "met du contenu et plein de
// question à poser selon les situations, des vrai contenu dédié au
// closing, donc vraiment tout, et différent script, question par
// question hein, pas mot pour mot". Contenu statique (curé une fois),
// même convention que lib/content-library.ts : pas de table Supabase,
// juste un import.
//
// Volontairement PAS un script mot pour mot : un appel de vente ne se
// déroule jamais dans le même ordre deux fois, une banque de questions
// organisée par situation sert mieux qu'un texte à lire. Chaque question
// porte une note sur QUAND/POURQUOI l'utiliser, pour qu'elle reste
// utilisable même sans connaître la théorie derrière.

export interface SalesQuestion {
  text: string;
  note: string;
}

export interface SalesCategory {
  id: string;
  label: string;
  intro: string;
  questions: SalesQuestion[];
}

export const SALES_CALL_LIBRARY: SalesCategory[] = [
  {
    id: "dm",
    label: "Conversation Instagram (avant l'appel)",
    intro:
      "Un DM n'est pas une vente. On comprend la personne, on l'aide, puis seulement on propose un appel. Messages courts, écrits pour elle, jamais copiés-collés. Public : débutants et intermédiaires de 18 à 25 ans qui veulent perdre du gras sans culpabiliser.",
    questions: [
      {
        text: "Salut [prénom], merci pour ton commentaire. Voilà le guide : [lien]. Dis-moi ce que tu aimerais changer en premier, comme ça je te réponds avec quelque chose de vraiment utile pour toi.",
        note: "Après un commentaire de mot-clé : donner d'abord exactement la ressource promise, puis poser une question ouverte. Quelqu'un qui demande une ressource doit la recevoir, pas une question.",
      },
      {
        text: "Salut [prénom], content que tu m'écrives. Qu'est-ce qui te bloque le plus en ce moment : la régularité, savoir quoi manger, ou la culpabilité quand tu fais un écart ?",
        note: "Après un DM spontané (COACHING, APPLI) : une question fermée à trois choix est plus facile à répondre qu'une question ouverte. Adapter les trois choix à ce que la personne a dit sur son profil ou en commentaire.",
      },
      {
        text: "Et quand ça n'avance pas comme tu veux, tu le vis comment au quotidien ?",
        note: "Comprendre l'émotion en plus de la situation (ce qu'elle ressent, ce qu'elle a déjà essayé). Sert à écrire un conseil juste, pas à appuyer là où ça fait mal.",
      },
      {
        text: "Réponse courte avant toute proposition : une réponse de 2 à 4 lignes à la question posée, avec le geste le plus simple à faire dès aujourd'hui, puis : Si tu veux, je te montre comment on met ça en place pour toi.",
        note: "Débloquer d'abord. Préparer 5 réponses types aux questions qui reviennent le plus (quoi manger, combien de séances, balance bloquée, craquage, salle ou maison) et les adapter à la personne.",
      },
      {
        text: "Je peux te montrer concrètement comment on ferait pour toi en 10 minutes d'appel, sans engagement. Tu préfères plutôt en journée ou en soirée ?",
        note: "Proposer l'appel seulement après avoir compris la situation et aidé. Proposer deux créneaux plutôt qu'une question ouverte sur la disponibilité.",
      },
      {
        text: "Limite à respecter : si la personne décrit une relation très difficile avec la nourriture ou son corps (restriction extrême, crises, purges), ne rien vendre.",
        note: "Répondre avec bienveillance et l'encourager à en parler à son médecin traitant. Aucun chiffre de déficit, aucune pression, aucun rappel de relance sur cette conversation.",
      },
    ],
  },
  {
    id: "dm-relance",
    label: "Relances en DM (sans réponse)",
    intro:
      "Une grande partie des réponses arrive après la deuxième ou la troisième relance : les gens sont occupés, pas désintéressés. On relance poliment, avec de la valeur, et on s'arrête après le dernier message.",
    questions: [
      {
        text: "J+1 : Salut [prénom], j'espère que tu as pu regarder le guide. Y a un point qui t'a posé question ?",
        note: "Première relance courte, une seule question, pas de pression. Peut aussi être un gif ou un emoji simple si la personne a l'habitude d'écrire comme ça.",
      },
      {
        text: "J+3 : [Prénom], un truc que beaucoup de personnes me demandent à ce stade : [question fréquente + réponse en une phrase]. Ça te parle ?",
        note: "Deuxième relance qui apporte une information utile au lieu de redemander. Tester l'heure d'envoi (pause du midi, début de soirée) et garder celle qui obtient le plus de réponses.",
      },
      {
        text: "J+7, dernier message : Je ne veux pas t'embêter, donc je te laisse tranquille. Le guide reste à toi, et si tu veux qu'on en reparle, il suffit de m'écrire.",
        note: "Porte de sortie honnête. Après ce message, on arrête : pas de relance supplémentaire, et aucune relance du tout si la personne a dit non.",
      },
    ],
  },
  {
    id: "ouverture",
    label: "Ouverture",
    intro:
      "Les 2-3 premières minutes servent à cadrer l'appel et mettre la personne à l'aise, pas encore à vendre.",
    questions: [
      {
        text: "La veille de l'appel, par message : Hâte de te parler demain à [heure]. Pour qu'on aille droit au but, c'est quoi la chose que tu voudrais avoir réglée en sortant de l'appel ?",
        note: "Une seule question la veille engage la personne : elle prépare sa réponse, donc elle vient. Aucune pression. Avec une mineure, rappeler que son parent est le bienvenu pendant l'appel.",
      },
      {
        text: "Avant de commencer, dis-moi en une phrase ce qui t'a poussé à prendre ce call aujourd'hui.",
        note: "Ouverture neutre, fait parler la personne en premier plutôt que de commencer par se présenter soi-même.",
      },
      {
        text: "T'as bien 20-30 minutes tranquille, ou je dois faire plus court ?",
        note: "Cadre le temps disponible, évite d'être coupé en plein milieu d'une question importante.",
      },
      {
        text: "Je vais te poser pas mal de questions pour bien comprendre ta situation avant de te dire si et comment je peux t'aider, ça te va ?",
        note: "Annonce la structure de l'appel : évite que la personne s'attende à une présentation d'offre immédiate et se braque quand les questions arrivent.",
      },
    ],
  },
  {
    id: "decouverte",
    label: "Découverte de la situation",
    intro:
      "Comprendre où la personne en est vraiment avant de parler de quoi que ce soit d'autre. Le but est de la faire parler 80% du temps sur cette partie.",
    questions: [
      {
        text: "Où t'en es aujourd'hui concrètement, sur ton physique / ton activité de coach ?",
        note: "Question ouverte de départ, jamais fermée : laisse la personne raconter avec ses propres mots plutôt que de répondre à une liste.",
      },
      {
        text: "Qu'est-ce que t'as déjà essayé pour y arriver ?",
        note: "Révèle l'historique (programmes, coachs, méthodes déjà tentés) sans jamais juger ce qui a été fait.",
      },
      {
        text: "Pourquoi ça n'a pas marché, à ton avis ?",
        note: "La réponse dit souvent plus sur le vrai blocage (manque de suivi, mauvaise nutrition, pas assez de temps) que n'importe quelle question directe sur le blocage.",
      },
      {
        text: "D'après toi, c'est quoi la solution ? Qu'est-ce qu'il te faudrait pour que ça marche cette fois ?",
        note: "Fait sortir ce qu'elle croit déjà : manger moins, plus de cardio, plus de volonté. Tant que cette idée n'est pas dite, elle compare ta proposition à la sienne sans te le dire. On l'écoute sans la corriger tout de suite, et on y revient au moment de l'offre. Note ses mots : une croyance qui revient souvent devient un reel.",
      },
      {
        text: "Depuis combien de temps t'es sur ce problème précis ?",
        note: "Une durée longue renforce naturellement l'urgence sans avoir à la créer artificiellement, la personne s'en rend compte elle-même en répondant.",
      },
      {
        text: "Si tu devais résumer le plus gros obstacle en une phrase, ce serait quoi ?",
        note: "Force une priorisation. Utile quand la personne énumère plusieurs problèmes en vrac.",
      },
    ],
  },
  {
    id: "objectif",
    label: "Objectif et vision du résultat",
    intro: "Faire visualiser le résultat concret, pas juste noter un chiffre ou une deadline.",
    questions: [
      {
        text: "Si dans 6 mois c'est réglé, à quoi ça ressemble concrètement pour toi ?",
        note: "Fait décrire un résultat vécu, pas juste un objectif chiffré (\"perdre 10kg\" devient une vraie scène : les vêtements qui vont, les photos qu'on n'évite plus).",
      },
      {
        text: "Qu'est-ce qui changerait dans ta vie si t'atteignais ça, à côté du physique/du business lui-même ?",
        note: "Fait remonter les vrais enjeux (confiance, énergie avec les enfants, liberté de temps pour un coach) qui pèsent souvent plus que l'objectif affiché au départ.",
      },
      {
        text: "Sur une échelle de 1 à 10, à quel point c'est important pour toi de régler ça maintenant ?",
        note: "Un chiffre bas (5-6) révèle une priorité encore floue à creuser avant de parler d'offre ; un chiffre haut (8-10) justifié confirme que le moment est bon.",
      },
    ],
  },
  {
    id: "urgence",
    label: "Creuser la douleur et l'urgence",
    intro:
      "Pourquoi maintenant, et pas il y a 6 mois ou dans 6 mois. Sans ça, même une bonne offre se fait remettre à plus tard.",
    questions: [
      {
        text: "Qu'est-ce qui fait que tu cherches une solution maintenant, et pas avant ou plus tard ?",
        note: "Révèle le déclencheur réel (une photo, une remarque, une échéance) qui compte souvent plus que l'objectif lui-même dans la décision.",
      },
      {
        text: "Si tu ne changes rien à partir d'aujourd'hui, à quoi ressemble ta situation dans un an ?",
        note: "Fait visualiser le coût de l'inaction sans jamais l'affirmer soi-même à la place de la personne, elle doit arriver à cette conclusion seule.",
      },
      {
        text: "C'est quoi le vrai coût de rester où t'es maintenant, pas que sur le physique/le business mais aussi sur le reste ?",
        note: "Ouvre sur l'impact émotionnel/relationnel, souvent plus fort que l'impact fonctionnel et jamais mentionné spontanément.",
      },
    ],
  },
  {
    id: "qualification",
    label: "Qualification (décision, budget, timing)",
    intro:
      "À poser avant de présenter l'offre, jamais après : connaître ces réponses évite de closer dans le vide.",
    questions: [
      {
        text: "Est-ce que t'es la seule personne à décider, ou il y a quelqu'un d'autre à consulter avant ?",
        note: "Anticipe l'objection \"je dois en parler à mon/ma conjoint(e)\" en la faisant remonter avant la présentation du prix, pas après.",
      },
      {
        text: "T'as déjà mis un budget de côté pour ça, ou c'est encore flou à ce stade ?",
        note: "Jauge le sérieux de la démarche sans jamais donner de chiffre en premier soi-même.",
      },
      {
        text: "Si on trouve la bonne solution aujourd'hui, tu serais en mesure de démarrer quand ?",
        note: "Une réponse évasive (\"dans quelques mois\", \"faut voir\") signale un manque d'urgence réelle à creuser avant de parler prix.",
      },
    ],
  },
  {
    id: "transition-offre",
    label: "Transition vers l'offre",
    intro: "Le pont entre la découverte et la présentation, avant de parler du prix.",
    questions: [
      {
        text: "Pour être honnête : ça va te demander de venir à tes séances même les semaines chargées, mais tu vas sortir de chaque séance en sachant exactement quoi faire.",
        note: "La contrainte d'abord, le gain après le « mais » : c'est la fin de la phrase qu'elle retient. Jamais l'inverse, qui laisse l'effort en dernier mot. Aucun délai promis. Avec une mineure, on le dit aussi au parent.",
      },
      {
        text: "Vu tout ce que tu m'as dit, voilà ce que je te propose, et pourquoi je pense que c'est ce dont tu as besoin.",
        note: "Chaque point de l'offre doit être relié explicitement à une phrase dite par la personne plus tôt dans l'appel, jamais une présentation générique récitée pareil à chaque appel. Une seule offre présentée, celle qui correspond à son objectif : aligner trois formules lui laisse le travail de choisir et montre que tu hésites.",
      },
      {
        text: "Est-ce que ça correspond à ce que tu cherches, avant que je te parle des modalités ?",
        note: "Fait valider l'adéquation AVANT le prix : si la réponse est mitigée, mieux vaut ajuster la présentation que d'enchaîner sur un prix qui va se heurter à un doute non résolu.",
      },
      {
        text: "Avant qu'on parle des modalités : tu te vois vraiment caler tes séances de la semaine avec tes cours ou ton boulot, pendant les prochains mois ?",
        note: "Engagement sans argent avant le prix. Si c'est non ou flou, on ajuste le programme à sa vraie semaine avant de parler prix, jamais l'inverse.",
      },
    ],
  },
  {
    id: "objections",
    label: "Objections courantes",
    intro:
      "Répondre à une objection par une question plutôt que par un argument direct : ça fait creuser la vraie raison derrière l'objection affichée, qui n'est presque jamais la vraie raison. Règle de fond : une question posée pendant l'appel, c'est une question à laquelle la page de confirmation ou les vidéos n'ont pas répondu avant. Note chaque objection entendue et transforme les plus fréquentes en vidéo courte sur la page de remerciement.",
    questions: [
      {
        text: "\"C'est trop cher\" → Trop cher par rapport à quoi ? Est-ce que c'est vraiment le prix, ou tu n'es pas encore sûr à 100% que ça va marcher pour toi ?",
        note: "Le prix seul est rarement la vraie objection : cette question sépare un problème de budget réel d'un doute sur le résultat, qui se traite très différemment.",
      },
      {
        text: "\"Je dois réfléchir\" → Bien sûr. Réfléchir à quoi précisément, pour que je puisse t'aider à y voir plus clair maintenant plutôt que d'attendre ?",
        note: "\"Je dois réfléchir\" est souvent une objection polie qui cache une vraie question non posée. La faire nommer permet d'y répondre tout de suite. Si elle veut quand même attendre, on dit oui, on fixe un jour ensemble et on envoie le récap écrit. Jamais de faux délai (« tarif garanti jusqu'à ce soir »), jamais de place limitée inventée, jamais « tu n'as que deux solutions ».",
      },
      {
        text: "\"Je dois en parler à mon/ma conjoint(e)/associé(e)\" → Complètement logique. Qu'est-ce que cette personne dirait si elle savait exactement ce que ça te coûte de rester où t'es aujourd'hui ?",
        note: "Ne jamais contester le besoin de consulter quelqu'un (ça braque), mais faire réfléchir sur ce qui sera réellement rapporté à cette personne.",
      },
      {
        text: "Elle est mineure et son parent veut réfléchir → Bien sûr, prenez le temps. Je vous envoie ce soir le récap écrit : le programme, ce qui se passe la première semaine, le prix et comment on arrête si ça ne convient pas. Quelle question vous aimeriez que je détaille dedans ?",
        note: "Avec une mineure, aucune pression à décider pendant l'appel : le parent réfléchit avec de vraies informations, pas avec un souvenir flou de l'appel. Le récap écrit répond aux questions avant qu'elles bloquent. Pas de dépôt, pas de financement proposé pour forcer la décision.",
      },
      {
        text: "\"Je peux payer en plusieurs fois ?\" → Oui si le budget l'impose. Avant, dis-moi : c'est le budget, ou tu n'es pas encore sûre que ça va marcher pour toi ?",
        note: "Le paiement en plusieurs fois ne se propose pas d'office : s'il sert à rassurer quelqu'un qui doute, il cache le vrai doute, qu'il faut traiter d'abord. Il reste une vraie option quand le budget ne permet pas de payer en une fois.",
      },
      {
        text: "\"J'ai déjà essayé un coach/un programme avant et ça n'a pas marché\" → Qu'est-ce qui n'a pas marché exactement, concrètement ?",
        note: "Sert à isoler LE vrai point de friction passé (suivi absent, programme générique, pas assez de nutrition...) pour montrer précisément en quoi ça sera différent, sans jamais dénigrer le coach précédent.",
      },
      {
        text: "\"Je trouve des programmes gratuits partout\" → Oui, et l'appli t'en donne déjà. Qu'est-ce qui t'a manqué pour les suivre jusqu'au bout ?",
        note: "L'information est gratuite, le suivi ne l'est pas : la même séance n'a pas la même valeur avec quelqu'un qui ajuste chaque semaine. Ne jamais dénigrer les contenus gratuits, faire nommer ce qui a manqué.",
      },
      {
        text: "\"Je n'ai pas le temps pour ça en ce moment\" → Le temps que ça prendrait, comparé au temps que tu perds déjà à tourner en rond sans résultat, lequel est le plus long au final ?",
        note: "Retourne l'objection temps en coût de l'inaction plutôt que de minimiser le temps réellement nécessaire, ce qui serait malhonnête.",
      },
      {
        text: "\"Ça me fait peur de devoir tenir ça toute l'année\" → Tu n'auras pas à y penser autant toute l'année. Les premiers mois demandent de l'attention, ensuite les séances et les repas deviennent des habitudes et prennent beaucoup moins de place dans ta tête.",
        note: "Un effort pour toujours paraît écrasant, le même effort sur une période limitée paraît faisable. Ne jamais promettre une date précise où tout devient facile.",
      },
      {
        text: "\"Et si au bout d'un mois je sens que ça ne me va pas ?\" → Tu m'écris, et on arrête. Le mois commencé reste dû, les suivants non, et si t'as payé plusieurs mois d'avance, ceux qui n'ont pas commencé te sont remboursés. Les quatorze premiers jours, si tu changes d'avis, je te rembourse tout. Qu'est-ce qui pourrait faire que ça ne t'aille pas, d'après toi ?",
        note: "Conditions réelles, écrites dans les CGV (articles 8 et 9) : message écrit 7 jours avant la prochaine échéance, sans se justifier ; santé, blessure ou grossesse, arrêt ou pause sans préavis. Les donner en entier et calmement, puis écouter sa réponse : c'est souvent là que la vraie crainte sort. Ne pas s'en servir pour presser.",
      },
      {
        text: "\"Je vais essayer seul encore un peu avant\" → Qu'est-ce qui serait différent cette fois par rapport aux fois précédentes où t'as essayé seul ?",
        note: "Fait remonter elle-même l'absence de méthode/suivi qui a déjà échoué, sans avoir à l'affirmer à sa place.",
      },
      {
        text: "Question de clarification (« ça comprend le suivi nutrition ? ») → répondre en une phrase, « Une autre question ? », puis revenir à la décision.",
        note: "Une question n'est pas une objection : ne pas refaire toute la présentation ni ajouter des bonus, ça crée des doutes qui n'existaient pas.",
      },
    ],
  },
  {
    id: "closing",
    label: "Closing",
    intro: "Une fois l'offre présentée et les objections principales traitées.",
    questions: [
      {
        text: "Est-ce que ça répond à ce que tu cherchais, ou il reste des questions ?",
        note: "Toujours poser cette question avant de proposer le paiement : closer sur un doute non exprimé mène presque toujours à un rétractation ou un client difficile ensuite.",
      },
      {
        text: "Qu'est-ce qui pourrait t'empêcher de démarrer aujourd'hui ?",
        note: "Fait sortir la dernière objection cachée plutôt que de la découvrir après coup si elle n'est jamais posée.",
      },
      {
        text: "On démarre ensemble maintenant, ou tu préfères qu'on fixe un point précis à débloquer avant ?",
        note: "Propose une porte de sortie honnête (jamais insister sans fin) tout en gardant l'initiative sur la suite plutôt que de laisser un \"je te recontacte\" flou.",
      },
      {
        text: "Après le oui : « Pour être honnête avec toi, ça demande du travail et les résultats viennent avec le temps, pas en deux semaines. Écris-moi le jour où tu sens la première vraie différence. »",
        note: "La vente est finie quand elle se sent bien d'avoir dit oui. Pas de silence pendant le paiement : prévenir que la banque peut demander une confirmation par SMS, rester en conversation jusqu'à la fin. Avec une mineure, ces infos vont au parent qui paie. Jamais « juste X » pour minimiser le prix, jamais de calcul qui fait peur.",
      },
    ],
  },
  {
    id: "apres-signature",
    label: "Pourquoi elle a signé (fin de l'appel de lancement)",
    intro:
      "Dans les 10 dernières minutes de l'appel de lancement, on demande à la nouvelle cliente ce qui l'a fait hésiter puis décider. Ses réponses, avec ses propres mots, nourrissent la page de remerciement, les vidéos d'objections et les accroches des reels. À l'oral plutôt qu'en formulaire : les réponses écrites restent vagues.",
    questions: [
      {
        text: "Qu'est-ce qui faisait que tu doutais avant de te lancer ?",
        note: "Le doute nommé devient une vidéo ou une réponse sur la page de remerciement, pour la prochaine qui doute de la même chose.",
      },
      {
        text: "Combien de temps t'as mis entre le moment où tu m'as découvert et ta décision ? Et qu'est-ce qui t'a fait passer de « j'hésite » à « j'y vais » ?",
        note: "Montre quel contenu ou quel moment déclenche la décision : c'est ce qu'il faut produire plus souvent.",
      },
      {
        text: "C'était quoi le plus gros problème que tu voulais régler ?",
        note: "Ses mots exacts servent d'accroche de reel et de titre de guide. Ne jamais les publier avec son nom sans son accord, et jamais pour une mineure.",
      },
      {
        text: "À quoi ressemble ta semaine type : cours ou boulot, sport, repas ?",
        note: "Sert à caler le programme sur sa vraie vie et à écrire des contenus sur des journées réelles de la cible.",
      },
      {
        text: "Si dans trois mois tu as réussi une seule chose, laquelle te ferait dire que c'était une bonne décision ?",
        note: "Fixe l'objectif prioritaire du suivi et le critère qu'on vérifiera au bilan. Rester sur un objectif de comportement ou de performance, pas un chiffre de poids imposé.",
      },
      {
        text: "Message récap, juste après l'appel : « [Prénom], je te remets tout au même endroit. Ce que tu veux : [sa phrase, avec ses mots]. Ta seule chose à faire cette semaine : [une action]. Ton programme arrive le [date]. Ton premier check-in, c'est le [date]. Et si un truc te bloque, tu m'écris ici, dans l'appli. »",
        note: "En plus du message vocal : le vocal rassure, l'écrit se retrouve. Une seule action, des dates que tu tiens vraiment. Avec une mineure, le parent reçoit le même récap.",
      },
    ],
  },
  {
    id: "relance",
    label: "Relance après l'appel",
    intro:
      "Quand la personne ne dit ni oui ni non en direct. Toujours une question ouverte, jamais juste \"tu as réfléchi ?\".",
    questions: [
      {
        text: "Message J+1 : Salut [prénom], je repense à ce qu'on s'est dit hier sur [élément précis de sa situation]. Qu'est-ce qui te ferait le plus hésiter encore à te lancer ?",
        note: "Reprend un détail spécifique de l'appel (jamais générique) pour montrer que l'échange a vraiment compté, pas juste un rappel automatique.",
      },
      {
        text: "Message J+3-4 (sans réponse au premier) : Je voulais juste savoir où t'en es dans ta réflexion, même si la réponse c'est \"pas maintenant\", ça m'aide à savoir si je te recontacte plus tard ou pas.",
        note: "Laisse une porte de sortie honnête plutôt que d'insister, ce qui paradoxalement obtient plus souvent une vraie réponse (oui ou non) qu'une relance insistante.",
      },
    ],
  },
];
