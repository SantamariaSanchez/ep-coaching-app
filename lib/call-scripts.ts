// Les appels, un script chacun (Emmanuel, 24/12/2026) : découverte, audit
// stratégique, vente, onboarding. Chaque appel a son but et ses questions, sans
// se répéter. Le Setting (messages) est à part : lib/setting-playbook.ts.
//
// Sources Notion : « Appel », « Appel de lancement (kickoff) », « Vendre son
// coaching en appel », « Live onboarding ». On garde l'écoute et le résumé, on
// n'appuie jamais sur la douleur, l'audit donne un vrai plan même sans vente.
// L'onboarding garde seulement les questions ouvertes : tout ce qui est concret
// est déjà dans le questionnaire (lib/onboarding-questions.ts).
// Un guide, pas un texte à lire. Fichier pur, testé.

export interface CallQuestion {
  text: string;
  /** À quoi elle sert, ou quoi faire de la réponse. S'ouvre au toucher. */
  why?: string;
  /** Ce qu'elle vient de dire, pour les réponses aux hésitations. */
  says?: string;
}
export interface CallStep { id: string; label: string; questions: CallQuestion[] }
export type CallScriptId = "decouverte" | "audit" | "vente" | "kickoff";
export interface CallScript {
  id: CallScriptId;
  label: string;
  minutes: number;
  /** Le but de l'appel, en une ligne. */
  goal: string;
  steps: CallStep[];
}

const MINOR = "Moins de 18 ans : un parent est sur l'appel, et c'est lui qui décide. Sinon, on recale.";
const CARE = "Crises, purges, restriction forte, douleur, grossesse : on ne vend rien. Tu l'écoutes et tu l'orientes vers son médecin.";

export const CALL_SCRIPTS: CallScript[] = [
  {
    id: "decouverte", label: "Découverte", minutes: 15, goal: "Savoir si tu peux l'aider. Rien à vendre.",
    steps: [
      { id: "ouvrir", label: "Au début", questions: [
        { text: "Salut [prénom], t'es tranquille, là ? On en a pour 15 minutes." },
        { text: "Qu'est-ce qui t'a donné envie qu'on se parle ?", why: "Sa première phrase est souvent la vraie raison. Note-la mot pour mot." },
      ] },
      { id: "elle", label: "Sa situation", questions: [
        { text: "Raconte-moi où t'en es en ce moment.", why: "Une question ouverte, puis tu te tais. Elle parle, toi tu notes." },
        { text: "La dernière fois que ça a coincé, il s'est passé quoi ?", why: "« Motivation », « discipline » : ces mots sont prêts depuis des années. La dernière fois, c'est une vraie journée, et c'est là que tu vois ce qui bloque." },
        { text: "Depuis quand t'as envie que ça change ?" },
        { text: "T'as déjà essayé quoi ? Et ça s'est arrêté comment ?", why: "Sans juger ce qu'elle a fait, ni le coach d'avant." },
        { text: "D'après toi, il te faudrait quoi pour que ça marche cette fois ?", why: "Tu entends ce qu'elle croit déjà : manger moins, plus de cardio. Écoute sans la corriger. Une idée qui revient souvent devient un reel." },
      ] },
      { id: "envie", label: "Son envie", questions: [
        { text: "On se reparle dans 6 mois et ça a marché. Il s'est passé quoi ?", why: "Une scène, pas un chiffre : un vêtement, une photo, une charge qu'elle voulait passer." },
        { text: "Et ça, ça changerait quoi dans tes journées ?" },
      ] },
      { id: "finir", label: "Pour finir", questions: [
        { text: "Ce que j'ai compris : [sa situation], tu veux [son envie], et ce qui bloque c'est [le blocage]. J'oublie quelque chose ?" },
        { text: "Le mieux, c'est qu'on prenne 30 minutes pour écrire ton plan. Mardi soir ou jeudi midi ?", why: "2 créneaux, et tu le cales avant de raccrocher. " + MINOR },
        { text: "Je suis pas la bonne personne pour ça, et je préfère te le dire. À ta place, je commencerais par [une piste].", why: CARE },
      ] },
    ],
  },
  {
    id: "audit", label: "Audit", minutes: 30, goal: "Elle repart avec son plan, avec ou sans coaching.",
    steps: [
      { id: "veille", label: "La veille", questions: [
        { text: "Hâte de te parler demain à [heure]. C'est quoi la chose que tu voudrais avoir réglée en raccrochant ?", why: "À envoyer en message. Elle prépare sa réponse, donc elle vient. Relis aussi ce qu'elle a écrit sur la page « Ton audit »." },
      ] },
      { id: "ouvrir", label: "Au début", questions: [
        { text: "On fait le point sur toi, je te donne ton plan, et à la fin tu vois si tu veux le faire de ton côté ou avec moi. 30 minutes, ça te va ?" },
        { text: "Tu m'as écrit [sa réponse]. Dis-m'en plus." },
      ] },
      { id: "semaine", label: "Sa semaine", questions: [
        { text: "Raconte-moi ta semaine, celle d'avant, pas une semaine parfaite." },
        { text: "Ça bloque à quel moment ?" },
        { text: "Donne-moi un exemple. La dernière fois, il s'est passé quoi ?", why: "Tant que c'est vague, redemande un exemple. C'est là que tu trouves la priorité." },
        { text: "Et hier, t'as mangé quoi ?" },
        { text: "Quand tu rates une séance, tu fais quoi derrière ?", why: "Si elle rattrape tout ou si elle arrête tout, son plan commence par là." },
      ] },
      { id: "envie", label: "Son envie", questions: [
        { text: "Tu voudrais quoi, avec tes mots à toi ?" },
        { text: "Pourquoi maintenant ?", why: "Le déclencheur : une photo, une remarque, une date. Ne le fabrique jamais à sa place." },
        { text: "Sur 10, t'as envie de t'y mettre à combien ? Et pourquoi pas 2 de moins ?", why: "La deuxième question lui fait dire ses raisons à elle." },
      ] },
      { id: "plan", label: "Son plan", questions: [
        { text: "Si j'ai bien compris : [sa situation], [son envie], [ce qui bloque]. C'est bien ça ?", why: "Tu attends son oui avant de conseiller quoi que ce soit." },
        { text: "Ce que tu fais déjà bien, c'est [une chose vraie]. On y touche pas.", why: "Avant ce qui bloque. On arrive à un audit en s'attendant à être jugé, et on repart avec l'envie quand on entend que tout n'était pas pour rien." },
        { text: "Ta priorité, c'est [une seule chose]. Le reste attend." },
        { text: "La première semaine, tu fais [action]. Ensuite [action]. Et seulement après, [action].", why: "Un vrai plan qu'elle peut suivre seule. On ne retient rien pour vendre." },
        { text: "On met ta première séance dans l'appli, là, ensemble. T'as envie de commencer par quoi ?", why: "Tu la construis devant elle, avec sa salle et ses jours. Elle la garde, qu'elle continue avec toi ou pas." },
        { text: "Tu te vois la faire cette semaine ? Qu'est-ce qui pourrait t'en empêcher ?" },
      ] },
      { id: "finir", label: "Pour finir", questions: [
        { text: "Avec ça, tu peux commencer dès demain. Tu veux le faire de ton côté, ou tu veux que je le fasse avec toi ?", why: "Le choix est libre. Avec toi : passe au script Vente. De son côté : souhaite-lui bonne chance, pour de vrai. " + MINOR },
        { says: "De mon côté", text: "On se redit un mot dans 2 semaines, juste pour voir où t'en es ? Je note [jour].", why: "Jamais se quitter sans la date suivante. Si elle préfère pas, c'est oui aussi." },
        { text: "Je t'envoie ton plan par écrit ce soir.", why: "Et tu l'envoies ce soir, même si elle a dit non." },
      ] },
      { id: "absente", label: "Absence", questions: [
        { text: "Je t'attendais à [heure], tout va bien ? Si tu veux toujours qu'on se parle, j'ai [jour] ou [jour].", why: "À envoyer 15 minutes après l'heure. Aucun reproche." },
        { text: "Je te laisse tranquille. Le jour où tu veux ton plan, écris-moi ici et on cale une date.", why: "3 jours plus tard, et c'est le dernier." },
      ] },
    ],
  },
  {
    id: "vente", label: "Vente", minutes: 30, goal: "Elle décide librement, avec tout ce qu'il faut savoir.",
    steps: [
      { id: "avant", label: "Avant le prix", questions: [
        { text: "Tu veux [son envie], ça bloque sur [le blocage], et t'as déjà essayé [ce qu'elle a fait]. C'est bien ça ?" },
        { text: "C'est toi qui décides, ou tu veux que quelqu'un soit là pour en parler ?", why: "Si quelqu'un d'autre décide, refais l'appel avec cette personne. " + MINOR },
        { text: "Tu te vois vraiment caler tes séances avec tes cours ou ton boulot, ces prochains mois ?", why: "Engagement sans argent avant le prix. Si c'est non, on allège le programme d'abord." },
      ] },
      { id: "offre", label: "L'offre", questions: [
        { text: "T'as pas besoin de [ce qu'elle croit devoir faire]. Ce qu'il te faut, c'est [une chose].", why: "5 séances, tout peser, du cardio tous les jours : enlève d'abord ce qui lui fait peur, avec ses mots." },
        { text: "Tu m'as dit que [blocage]. Moi, je [ce que tu fais pour ça]. Ça te parle ?", why: "3 fois, 3 blocages à elle, en 2 minutes. Une seule offre : lui en montrer 3, c'est lui laisser ton travail." },
        { text: "Je te dis d'abord ce qui est moins bien : c'est long, et je démarre. Ce qui est mieux : c'est moi qui te lis chaque semaine, et ton plan bouge avec ta vie.", why: "Le moins bien d'abord, le mieux à la fin : c'est la fin qu'elle retient. Seulement ce qui est vrai." },
        { text: "Voilà comment ça se passe. Les 3 premières semaines, on cale ton plan et tes mouvements. Ensuite tu mets plus lourd. Vers 3 à 4 mois, en général, ça commence à se voir. Et à la fin, tu sais faire sans moi.", why: "Dire « 6 mois » tout seul fait peur. Les étapes montrent quand ça bouge, sans promettre une date." },
        { text: "Avant que je te parle du prix, il te manque quelque chose ?" },
      ] },
      { id: "prix", label: "Le prix", questions: [
        { text: "C'est un vrai budget, je préfère te le dire simplement. C'est [prix].", why: "Puis tu te tais, 8 secondes au moins. Jamais « juste », jamais de calcul par jour." },
        { text: "T'en penses quoi ?" },
      ] },
      { id: "hesite", label: "Ça hésite", questions: [
        { says: "C'est trop cher", text: "C'est le budget, ou tu te demandes si ça va marcher pour toi ?", why: "Un budget et un doute ne se répondent pas pareil. Plusieurs fois : oui si c'est le budget, jamais pour cacher un doute." },
        { says: "Tu peux me faire un prix ?", text: "Non, c'est le même prix pour tout le monde. On peut l'étaler, ou tu démarres de ton côté avec ton plan et on en reparle quand tu veux.", why: "La même chose moins cher, et elle se demande ce que valait le premier prix." },
        { says: "Je dois réfléchir", text: "Bien sûr. À quoi, exactement ? Je peux peut-être t'aider à y voir clair.", why: "Si elle veut quand même attendre, on dit oui, on fixe un jour ensemble et tu envoies le récap. Jamais de faux délai, jamais de place limitée inventée." },
        { says: "Je dois en parler", text: "Normal. D'après toi, qu'est-ce qui ferait hésiter cette personne : le prix, le programme, ou moi ? On peut se rappeler à 3.", why: "Un parent qui réfléchit reçoit le récap écrit : programme, première semaine, prix, comment on arrête. Aucune pression, pas d'acompte." },
        { says: "On me dit que c'est une arnaque", text: "Je comprends, il y en a. Qu'est-ce qui lui fait dire ça, à cette personne ?", why: "Son proche la protège : tu lui donnes raison de se méfier, tu ne le contredis pas. Puis tu la fais vérifier par elle-même : tes vidéos, l'appli sans payer, les conditions par écrit, les 14 jours remboursés." },
        { says: "J'ai déjà eu un coach", text: "Qu'est-ce qui t'a manqué, avec lui ?", why: "Tu montres ce qui sera différent sur ce point précis. Jamais un mot contre l'autre coach." },
        { says: "T'as déjà suivi des gens ?", text: "Je démarre, tu serais dans les premières personnes que je suis. C'est moi qui te réponds, personne d'autre. Regarde mes vidéos, teste l'appli, et prends ton temps.", why: "Tant que c'est vrai, tu le dis comme ça. Jamais « on », jamais « l'équipe »." },
        { says: "C'est gratuit sur Insta", text: "Oui, et l'appli t'en donne aussi. C'est comme si t'avais déjà les numéros du loto : moi, je vérifie chaque semaine que ton 12 devient pas un 13. Qu'est-ce qui t'a manqué pour aller au bout ?", why: "L'information est gratuite. Quelqu'un qui te suit chaque semaine, non. L'image dit à quoi tu sers, elle ne promet aucun résultat." },
        { says: "J'ai pas le temps", text: "T'as combien, en vrai, dans ta semaine ? On part de là, même tout petit. Des semaines chargées, il y en aura d'autres, et c'est là que je t'aide à tenir.", why: "2 séances tenues valent mieux que 5 prévues. Si elle n'a vraiment rien, c'est pas le moment : dis-le." },
        { says: "Je tiendrai pas", text: "Tu y penseras surtout les premiers mois. Après, ça devient une habitude.", why: "Ne promets pas de date où ça devient facile." },
        { says: "Je devrais y arriver sans aide", text: "Se faire suivre, on a l'impression d'avouer qu'on y arrive pas. Pour moi c'est tout l'inverse. Tu voudrais garder quoi pour toi, et me laisser quoi ?", why: "C'est sa fierté qui parle, pas son budget. Ne lui dis jamais qu'elle n'y arrivera pas sans toi." },
        { says: "Et si ça me va pas ?", text: "Tu m'écris, et on arrête. Le mois commencé reste dû, pas les suivants. Et les 14 premiers jours, je te rembourse tout.", why: "Ce sont les CGV (articles 8 et 9) : 7 jours avant l'échéance, sans se justifier ; santé ou grossesse, sans délai. Donne-les en entier, calmement." },
        { says: "Je vais essayer de mon côté", text: "D'accord. Qu'est-ce qui sera différent, cette fois ?", why: "Si elle a une vraie réponse, laisse-la partir avec son plan." },
        { says: "Oui, mais…", text: "À part ça, il y a autre chose qui te retient ?", why: "Une seule fois, quelle que soit l'hésitation. Le vrai doute vient souvent en 2e." },
        { says: "Ça comprend la diète ?", text: "Oui. Une autre question ?", why: "Une question n'est pas une objection : une phrase, puis tu reviens à sa décision." },
      ] },
      { id: "oui", label: "C'est oui", questions: [
        { text: "Bravo. On cale ton appel d'onboarding maintenant : [jour] ou [jour] ?", why: "Avant de raccrocher, et dans les 7 jours. Sa banque peut demander un code : reste avec elle jusqu'au bout du paiement." },
        { text: "Ça demande du travail et ça vient avec le temps, pas en 2 semaines. Écris-moi le jour où tu sens la première vraie différence." },
        { text: "Tu connais quelqu'un qui voudrait s'y mettre aussi ?", why: "Une fois, sans insister. Tu redemandes à la fin du premier mois." },
      ] },
      { id: "apres", label: "Pas encore", questions: [
        { text: "Je repense à ce que tu m'as dit sur [un détail à elle]. Il te reste une question ?", why: "Message du lendemain." },
        { text: "Dis-moi juste où t'en es, même si c'est « pas maintenant ». Je te laisse tranquille après.", why: "3 jours plus tard, et c'est le dernier. Si elle a dit non, aucun message." },
      ] },
    ],
  },
  {
    id: "kickoff", label: "Onboarding", minutes: 45, goal: "Elle raconte, tu écoutes. Le concret est déjà dans son questionnaire.",
    steps: [
      { id: "ouvrir", label: "Au début", questions: [
        { text: "Bravo d'avoir dit oui. Beaucoup en parlent pendant des mois." },
        { text: "J'ai lu tes réponses. Aujourd'hui je te donne pas de programme, je veux t'écouter. T'es tranquille, là ?", why: "Demande si tu peux enregistrer. " + MINOR },
      ] },
      { id: "histoire", label: "Son histoire", questions: [
        { text: "Raconte-moi ton histoire avec le sport, depuis le début.", why: "Laisse-la parler, même 10 minutes. Tu relances seulement avec « et après ? »." },
        { text: "Et avec ton corps, ça a toujours été comme ça ?", why: "Si ça devient lourd, tu écoutes et tu ralentis. " + CARE },
        { text: "La dernière fois que ça allait vraiment bien, c'était quand ? Il y avait quoi de différent ?" },
        { text: "Chez toi, on mangeait comment quand t'étais enfant ?", why: "Finir son assiette, le dessert en récompense : ses règles d'aujourd'hui viennent souvent de là." },
        { text: "Autour de toi, qui te soutient ? Et qui te fait des remarques ?" },
      ] },
      { id: "envie", label: "Ce qui compte", questions: [
        { text: "Imagine que c'est réglé. Tu fais quoi, ce jour-là ?" },
        { text: "Pourquoi ça compte autant pour toi ?", why: "Note sa phrase mot pour mot dans sa fiche. Tu la lui redonneras le jour où elle voudra arrêter." },
        { text: "Dans 3 mois, t'as réussi une seule chose. Laquelle te ferait le plus plaisir ?", why: "Un geste ou une performance, pas un poids. C'est ce que tu regarderas au bilan." },
        { text: "Et dans 30 jours, ce serait quoi, le premier petit signe que ça avance ?", why: "Un petit signe souvent vaut mieux qu'une grande victoire un jour." },
        { text: "De quoi t'as peur, en commençant ?" },
      ] },
      { id: "dur", label: "Les jours durs", questions: [
        { text: "Les autres fois, ça a commencé à lâcher comment ?" },
        { text: "Comment je peux voir que tu décroches, avant que tu me le dises ?", why: "Un message plus court, un repas pas noté. Écris-le dans sa fiche." },
        { text: "T'as des vacances, un déménagement ou une grosse période qui arrive ?", why: "On prévoit ces semaines-là maintenant, avec la semaine allégée de l'appli." },
        { text: "Qu'est-ce qui t'aide, les jours où t'as pas envie ?" },
        { text: "Tu préfères que je te dise les choses direct, ou en douceur ?" },
      ] },
      { id: "nous", label: "Nous 2", questions: [
        { text: "T'attends quoi de moi ?" },
        { text: "Chaque semaine tu fais ton point, et je te réponds en [ton vrai délai].", why: "Annonce un délai que tu tiens les semaines chargées." },
        { text: "Moi, je te demande une chose : me dire la vérité, surtout les semaines ratées." },
      ] },
      { id: "finir", label: "Pour finir", questions: [
        { text: "Cette semaine, une seule chose : [action]. Tu la fais quel jour, à quelle heure, et où ?", why: "Une, pas 10. Un oui avec un jour, une heure et un lieu, c'est un vrai oui." },
        { text: "On se reparle quand ? Je pose la date maintenant : [jour] ou [jour]." },
        { text: "Pourquoi moi, et pas quelqu'un d'autre ? Et qu'est-ce qui te faisait douter, avant ?", why: "Ses mots deviennent un reel ou une réponse sur ta page. Jamais avec son nom sans son accord." },
        { text: "[Prénom], je te remets tout ici. Ce que tu veux : [sa phrase]. Ta seule chose à faire cette semaine : [action]. Ton programme arrive le [date], ton premier check-in c'est le [date]. Un truc te bloque ? Tu m'écris ici.", why: "Message récap, juste après l'appel, avec un vocal. Des dates que tu tiens. Moins de 18 ans : le parent le reçoit aussi." },
      ] },
    ],
  },
];

export const callScript = (id: string): CallScript | undefined => CALL_SCRIPTS.find((s) => s.id === id);
