// Bibliothèque de modèles d'e-mail pour l'onglet Mailing (retour direct
// 2026-09-10 : "améliore l'onglet, mets une centaine de templates, vraiment
// tout type"). Un coach choisit un modèle dans CoachMailingComposer, le
// sujet/corps préremplit le composeur, il choisit ensuite ses destinataires
// et envoie normalement — rien de nouveau côté envoi, cette bibliothèque
// alimente juste le composeur existant plus vite qu'une page blanche.
//
// {{contact.PRENOM}} : syntaxe Brevo standard, remplacée automatiquement
// par le prénom réel de chaque destinataire à l'envoi (l'attribut PRENOM,
// nom réel dans le compte Brevo EP Coaching, est synchronisé sur chaque
// contact, voir lib/brevo-mailing.ts). Pas
// besoin d'un système de personnalisation maison, Brevo le fait nativement.
//
// Contenu volontairement HTML simple (<b>, <a href>, <br>, <p>) : c'est ce
// que wrapBrandedEmail() habille automatiquement avec le bandeau de marque,
// jamais un document HTML complet (voir lib/mailing-audience.ts).

export interface MailTemplate {
  key: string;
  category: string;
  name: string;
  subject: string;
  body: string;
}

export const MAIL_CATEGORY_LABELS: Record<string, string> = {
  bienvenue: "Bienvenue",
  relance: "Relance",
  motivation: "Motivation",
  annonce_app: "Nouveauté app",
  contenu: "Nouveau contenu",
  evenement: "Événement",
  programme: "Programme & nutrition",
  avis: "Avis & témoignage",
  parrainage: "Parrainage",
  saison: "Saisonnier",
  reengagement: "Réengagement",
  anniversaire: "Anniversaire",
  paiement: "Paiement",
  competition: "Prep & compétition",
  business: "Coach à coach",
};

export const MAIL_CATEGORY_ORDER = Object.keys(MAIL_CATEGORY_LABELS);

export const MAIL_TEMPLATES: MailTemplate[] = [
  // ─────────────────────────── BIENVENUE ───────────────────────────
  {
    key: "bienvenue-01",
    category: "bienvenue",
    name: "Bienvenue nouveau client",
    subject: "Bienvenue {{contact.PRENOM}}, ton programme est là",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ton compte est prêt. Ton programme et ton plan nutrition sont dans l'appli. Commence par ton bilan du jour, ça prend 2 minutes, et moi je vois où tu en es vraiment.</p><p>Si y'a un truc que tu comprends pas, écris-moi en messagerie, je te réponds.</p><p>Allez, c'est parti.</p>",
  },
  {
    key: "bienvenue-02",
    category: "bienvenue",
    name: "Bienvenue, les 3 premiers jours",
    subject: "Les 3 premiers jours",
    body: "<p>Salut {{contact.PRENOM}},</p><p>T'as juste 3 choses à faire :</p><p>1. Ton bilan, tous les jours, même court.<br>2. Ton premier repas, dans Nutrition.<br>3. Ta première séance, dans Training.</p><p>Le reste (recettes, formations, communauté), tu regardes quand tu veux. Ces 3 choses-là, c'est ça qui fait que ça marche ou pas.</p>",
  },
  {
    key: "bienvenue-03",
    category: "bienvenue",
    name: "Bienvenue coach tiers (accès app)",
    subject: "Ton accès coach est prêt",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ton compte coach est prêt. Tu peux créer ton premier programme, ta première diète, et inviter ton premier client avec ton lien, dans Paramètres.</p><p>Si t'as une question sur l'appli ou sur ton offre, écris-moi.</p>",
  },
  {
    key: "bienvenue-04",
    category: "bienvenue",
    name: "Bienvenue, présentation rapide de l'appli",
    subject: "Ce que t'as dans l'appli",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Vite fait, t'as ton programme de muscu, ta nutrition qui s'adapte toute seule, ton suivi (poids, sommeil, pas), tes formations, et moi en messagerie.</p><p>T'as pas besoin de tout regarder aujourd'hui, commence par ton bilan du jour, le reste tu verras après.</p>",
  },
  {
    key: "bienvenue-05",
    category: "bienvenue",
    name: "Bienvenue après les questions du début",
    subject: "J'ai lu tes réponses, {{contact.PRENOM}}",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Je vois bien où tu en es et ce que tu veux, et j'ai fait ton programme par rapport à ça.</p><p>Si y'a un truc qui a changé (emploi du temps, matériel, une douleur), dis-le-moi avant ta première séance, et j'ajuste.</p>",
  },
  {
    key: "bienvenue-06",
    category: "bienvenue",
    name: "Bienvenue membre gratuit",
    subject: "Bienvenue chez EP Coaching",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ton compte gratuit est prêt. T'as des recettes, des exercices, des formations et la communauté, tu peux déjà bien avancer.</p><p>Si un jour tu veux un vrai suivi, avec un programme fait pour toi, ajusté au fur et à mesure, et un coach à qui parler, écris-moi.</p>",
  },
  {
    key: "bienvenue-07",
    category: "bienvenue",
    name: "Bienvenue, des nouvelles après 7 jours",
    subject: "Alors, cette première semaine ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait une semaine. Comment ça se passe, le programme, la nutrition, l'appli ?</p><p>Dis-moi honnêtement, même si y'a un truc qui te va pas. C'est maintenant que c'est le plus simple à changer.</p>",
  },

  // ─────────────────────────── RELANCE ───────────────────────────
  {
    key: "relance-01",
    category: "relance",
    name: "Relance bilan manquant (douce)",
    subject: "Tout va bien, {{contact.PRENOM}} ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait quelques jours que j'ai pas eu ton bilan. Si t'as eu beaucoup de choses à gérer, c'est pas grave, je voulais juste savoir comment tu vas.</p><p>Même un bilan en 30 secondes, ça me va. Dis-moi où tu en es.</p>",
  },
  {
    key: "relance-02",
    category: "relance",
    name: "Relance repas non notés",
    subject: "On reprend avec un repas ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait quelques jours que t'as pas noté tes repas. Quand t'as beaucoup de choses à gérer, c'est souvent le premier truc que t'arrêtes, c'est normal.</p><p>Tu reprends juste avec un repas, même si c'est pas parfait. Tu notes le prochain ?</p>",
  },
  {
    key: "relance-03",
    category: "relance",
    name: "Relance séance manquée",
    subject: "Ta séance de cette semaine",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai vu que t'as pas fait la séance qui était prévue. Si c'est juste une fois, y'a aucun problème, ça arrive.</p><p>Et si en ce moment t'as pas le temps, dis-le-moi. On change ta semaine ensemble.</p>",
  },
  {
    key: "relance-04",
    category: "relance",
    name: "Relance longue absence",
    subject: "{{contact.PRENOM}}, ça fait longtemps",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait un moment que je te vois plus sur l'appli. Est-ce que tout va bien ?</p><p>Si tu veux reprendre, faire une pause, ou juste me dire ce qui va pas, écris-moi, même un petit mot.</p>",
  },
  {
    key: "relance-05",
    category: "relance",
    name: "Relance quand la progression stagne",
    subject: "J'ai regardé tes charges",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait quelques semaines que tu stagnes sur plusieurs exercices. C'est normal, ça arrive, faut juste qu'on ajuste.</p><p>Dis-moi comment tu te sens en ce moment (la fatigue, le sommeil, le stress), et je change ton plan cette semaine.</p>",
  },
  {
    key: "relance-06",
    category: "relance",
    name: "Relance paiement en attente",
    subject: "Un souci avec ton paiement",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ton dernier paiement est pas passé. Souvent c'est juste la carte qui a expiré, ou le plafond, donc t'inquiète pas.</p><p>Tu peux regarder tes infos de paiement dès que possible, pour pas perdre ton accès ? Si t'as besoin d'aide, écris-moi.</p>",
  },
  {
    key: "relance-07",
    category: "relance",
    name: "Relance formation commencée non finie",
    subject: "La formation que t'avais commencée",
    body: "<p>Salut {{contact.PRENOM}},</p><p>T'avais commencé une formation dans l'appli, et tu l'as pas finie. C'est pas grave, je te le dis juste parce que la suite peut vraiment t'aider en ce moment.</p><p>Si t'as 5 minutes, tu peux reprendre là où tu en étais.</p>",
  },
  {
    key: "relance-08",
    category: "relance",
    name: "Dernière relance avant pause automatique",
    subject: "Tu veux faire une pause ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Je t'ai écrit plusieurs fois et j'ai pas eu de réponse. Si tu veux faire une pause ou arrêter, y'a aucun souci, dis-le-moi juste, comme ça je sais.</p><p>Et si un jour tu veux reprendre, tu m'écris et on reprend.</p>",
  },

  // ─────────────────────────── MOTIVATION ───────────────────────────
  {
    key: "motivation-01",
    category: "motivation",
    name: "Félicitations record personnel",
    subject: "Bravo pour ton record, {{contact.PRENOM}}",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai vu ton record dans ton carnet, bravo. Si tu en es là, c'est parce que tu tiens depuis le début.</p><p>Continue, c'est comme ça que t'as des résultats.</p>",
  },
  {
    key: "motivation-02",
    category: "motivation",
    name: "Félicitations, aucun bilan raté",
    subject: "T'as pas raté un bilan",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait plusieurs semaines que t'as pas raté un bilan. Au jour le jour tu le vois pas, mais au bout de 6 mois, ça change tout.</p><p>Je voulais juste te le dire. Continue comme ça.</p>",
  },
  {
    key: "motivation-03",
    category: "motivation",
    name: "Encouragement après une semaine difficile",
    subject: "Une mauvaise semaine, ça arrive",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai vu que cette semaine, c'était compliqué. C'est normal, ça arrive, même aux gens qui font ça depuis des années.</p><p>Demain tu reprends comme d'habitude, et c'est tout. T'as pas à culpabiliser.</p>",
  },
  {
    key: "motivation-04",
    category: "motivation",
    name: "Rappel de l'objectif de départ",
    subject: "Tu te souviens pourquoi t'as commencé ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Au début, tu m'as dit ce que tu voulais. Va relire ton objectif, et regarde ce que t'as déjà fait depuis le premier jour.</p><p>Les résultats, ça arrive toujours plus tard que ce qu'on voudrait. Mais ça arrive, donc lâche pas.</p>",
  },
  {
    key: "motivation-05",
    category: "motivation",
    name: "Félicitations transformation visible",
    subject: "Franchement, ça se voit",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai regardé tes photos du début et celles de maintenant, et franchement, ça se voit. Toi tu te vois tous les jours dans le miroir, donc tu t'en rends moins compte.</p><p>Je suis fier de toi, continue.</p>",
  },
  {
    key: "motivation-06",
    category: "motivation",
    name: "Motivation à la moitié de l'objectif",
    subject: "T'es à la moitié",
    body: "<p>Salut {{contact.PRENOM}},</p><p>T'es à la moitié de ton objectif. Souvent, c'est là que la motivation du début est plus là, et que tu vois pas encore les résultats.</p><p>Lâche pas maintenant, c'est la partie la plus importante.</p>",
  },
  {
    key: "motivation-07",
    category: "motivation",
    name: "Motivation, nouvelle semaine",
    subject: "Nouvelle semaine, on repart",
    body: "<p>Salut {{contact.PRENOM}},</p><p>C'est une nouvelle semaine. Peu importe comment s'est passée la dernière, aujourd'hui tu fais ton bilan et ta séance, et c'est tout.</p><p>On fait une semaine, et après on fait la suivante.</p>",
  },
  {
    key: "motivation-08",
    category: "motivation",
    name: "Félicitations objectif de phase atteint",
    subject: "Objectif atteint, bravo {{contact.PRENOM}}",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça y est, t'as atteint l'objectif de ta phase. Dans les prochains jours, on regarde ensemble ce qu'on fait après.</p><p>Mais avant ça, regarde où tu en étais au début. Franchement, bravo.</p>",
  },

  // ─────────────────────────── NOUVEAUTÉ APP ───────────────────────────
  {
    key: "annonce_app-01",
    category: "annonce_app",
    name: "Nouveauté dans l'appli",
    subject: "Y'a un truc nouveau dans l'appli",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai ajouté un truc dans l'appli. Va voir, c'est directement dans ton espace.</p><p>Teste-le et dis-moi ce que tu en penses, ça m'aide vraiment pour la suite.</p>",
  },
  {
    key: "annonce_app-02",
    category: "annonce_app",
    name: "Amélioration du suivi nutrition",
    subject: "Noter tes repas, c'est plus rapide",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai amélioré le suivi nutrition dans l'appli. C'est plus rapide, c'est plus clair, et t'as moins de choses à faire pour noter un repas. Tu verras au prochain.</p><p>Si y'a un problème, dis-le-moi, et je le règle vite.</p>",
  },
  {
    key: "annonce_app-03",
    category: "annonce_app",
    name: "Nouvel onglet ou nouvelle page",
    subject: "Y'a une nouvelle page dans l'appli",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai ajouté une page dans l'appli. On me la demandait souvent, donc j'espère qu'elle va vraiment te servir.</p><p>Va voir quand t'as 2 minutes.</p>",
  },
  {
    key: "annonce_app-04",
    category: "annonce_app",
    name: "Bug important réglé",
    subject: "Le bug, c'est réglé",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Y'avait un bug dans l'appli, c'est réglé. Ferme l'appli complètement et rouvre-la, comme ça t'as la dernière version.</p><p>Et si c'est toi qui me l'as dit, merci à toi, ça aide tout le monde.</p>",
  },
  {
    key: "annonce_app-05",
    category: "annonce_app",
    name: "Rappel activer les notifications",
    subject: "Active tes notifications",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Si t'as pas activé les notifications, tu peux rater tes rappels de repas, de séance, ou mes messages.</p><p>C'est dans Paramètres, ça prend 10 secondes.</p>",
  },
  {
    key: "annonce_app-06",
    category: "annonce_app",
    name: "Nouveaux rangs et récompenses",
    subject: "Y'a de nouveaux rangs dans l'appli",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai changé les rangs, les points et les récompenses dans l'appli. Chaque bilan, chaque séance, chaque repas que tu notes, ça te fait avancer.</p><p>Va voir ton profil, t'es sûrement plus haut que ce que tu crois.</p>",
  },
  {
    key: "annonce_app-07",
    category: "annonce_app",
    name: "Installation de l'appli sur l'écran d'accueil",
    subject: "Mets l'appli sur ton téléphone",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Si c'est pas déjà fait, mets l'appli sur ton écran d'accueil. T'as pas besoin de l'App Store, et après tu l'ouvres en un clic.</p><p>Le bouton est dans Paramètres. Si tu le vois pas, c'est que ton navigateur le fait pas.</p>",
  },

  // ─────────────────────────── NOUVEAU CONTENU ───────────────────────────
  {
    key: "contenu-01",
    category: "contenu",
    name: "Nouvelle formation disponible",
    subject: "Y'a une nouvelle formation",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Elle est dans l'appli, dans Contenu. Vous êtes plusieurs à m'avoir posé les mêmes questions, donc j'ai répondu dedans.</p><p>Regarde-la cette semaine, c'est des choses que tu peux appliquer directement.</p>",
  },
  {
    key: "contenu-02",
    category: "contenu",
    name: "Nouvelles recettes ajoutées",
    subject: "Y'a de nouvelles recettes",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai ajouté de nouvelles recettes dans l'appli, dans Recettes. Tu choisis selon ton objectif, ton temps et ton budget.</p><p>Comme ça tu changes un peu, et tu restes dans tes calories.</p>",
  },
  {
    key: "contenu-03",
    category: "contenu",
    name: "Une question que tu te poses",
    subject: "La question que tout le monde se pose au début",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Combien de séances, combien de protéines, pourquoi ton poids monte d'un coup le matin. Quand tu commences, on te dit tout et son contraire.</p><p>Dans l'appli, ouvre Réponses. Tu tapes ta question et t'as quoi faire en 3 lignes. Et si ta question y est pas, pose-la, on te répond.</p>",
  },
  {
    key: "contenu-05",
    category: "contenu",
    name: "Module de formation fini (félicitations)",
    subject: "T'as fini un module, bravo",
    body: "<p>Salut {{contact.PRENOM}},</p><p>T'as tout fini, en entier. Tu vas peut-être pas voir la différence tout de suite, mais ça va te servir longtemps.</p><p>Le prochain, tu le commences quand tu veux.</p>",
  },
  {
    key: "contenu-06",
    category: "contenu",
    name: "Rappel bibliothèque d'exercices",
    subject: "T'as un doute sur un exercice ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Chaque exercice a sa fiche dans l'appli : comment le faire, les muscles que ça travaille, et parfois une vidéo. Va voir avant de forcer.</p><p>Ça prend 2 minutes, et c'est mieux que de se blesser.</p>",
  },
  {
    key: "contenu-07",
    category: "contenu",
    name: "Une habitude pendant 14 jours",
    subject: "Une seule habitude, pendant 14 jours",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Si t'as l'impression de tout recommencer tous les mois, essaie avec une seule chose. Un verre d'eau au réveil, 10 minutes de marche après manger, ton sac prêt la veille.</p><p>Tu la choisis dans l'appli, dans Mental, et tu la fais 14 jours. Si tu rates un jour, tu reprends après, ton compte continue.</p>",
  },

  // ─────────────────────────── ÉVÉNEMENT ───────────────────────────
  {
    key: "evenement-01",
    category: "evenement",
    name: "Annonce d'un live",
    subject: "Y'a un live cette semaine",
    body: "<p>Salut {{contact.PRENOM}},</p><p>C'est dans l'appli, dans l'onglet Live. Viens avec tes questions, on y répond en direct.</p><p>Le jour et l'heure sont dans l'appli, note-les pour pas oublier.</p>",
  },
  {
    key: "evenement-02",
    category: "evenement",
    name: "Rappel, le live est demain",
    subject: "Le live, c'est demain",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Si t'as des questions pour le live, note-les maintenant, comme ça tu les oublies pas.</p><p>À demain.</p>",
  },
  {
    key: "evenement-03",
    category: "evenement",
    name: "Session Questions-Réponses",
    subject: "Pose-moi tes questions",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Cette semaine, tu peux me poser toutes tes questions, en messagerie ou pendant le live. L'entraînement, la nutrition, le mental, ou le business si t'es coach.</p><p>Y'a pas de question bête.</p>",
  },
  {
    key: "evenement-04",
    category: "evenement",
    name: "Invitation à réserver un appel",
    subject: "On s'appelle ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait un moment qu'on s'est pas vraiment parlé. Réserve un appel dans l'appli, dans Coach, c'est plus simple que de s'écrire.</p><p>En général, 30 minutes ça suffit.</p>",
  },
  {
    key: "evenement-05",
    category: "evenement",
    name: "Résumé d'un live passé",
    subject: "T'as raté le dernier live ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Si t'as raté le dernier live, le résumé est dans l'appli, avec les choses importantes.</p><p>Comme ça t'as pas besoin de tout regarder.</p>",
  },
  {
    key: "evenement-06",
    category: "evenement",
    name: "Invitation à un webinaire",
    subject: "Y'a un webinaire bientôt",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Le sujet est dans l'appli. C'est plus long qu'un live, parce qu'on prend le temps d'aller plus loin.</p><p>Si le sujet te parle, réserve ta place.</p>",
  },
  {
    key: "evenement-07",
    category: "evenement",
    name: "Merci après un événement",
    subject: "Merci pour le live",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Merci d'avoir été là au dernier live. Quand on se parle en direct, c'est beaucoup plus concret.</p><p>À la prochaine.</p>",
  },

  // ─────────────────────────── PROGRAMME & NUTRITION ───────────────────────────
  {
    key: "programme-01",
    category: "programme",
    name: "Nouveau programme prêt",
    subject: "Ton nouveau programme est là",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Il est dans l'appli. Je l'ai fait par rapport à ta progression, tes retours et ton objectif.</p><p>Regarde-le avant ta prochaine séance, si y'a un exercice qui te va pas, dis-le-moi.</p>",
  },
  {
    key: "programme-02",
    category: "programme",
    name: "Nouveau plan nutrition prêt",
    subject: "J'ai changé ton plan nutrition",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai ajusté ton plan nutrition par rapport à ta progression et à ton objectif.</p><p>Les nouveaux chiffres sont dans l'appli, dans Nutrition.</p>",
  },
  {
    key: "programme-03",
    category: "programme",
    name: "Changement de phase (surplus/déficit/maintien)",
    subject: "On change de phase, {{contact.PRENOM}}",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai regardé tes chiffres, et on passe à une nouvelle phase. Tes nouvelles calories sont dans l'appli.</p><p>Les premiers jours, c'est normal si t'as besoin d'un peu de temps pour t'habituer.</p>",
  },
  {
    key: "programme-04",
    category: "programme",
    name: "Calories ajustées quand ça stagne",
    subject: "J'ai changé tes calories",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai regardé tes dernières semaines, et j'ai ajusté tes calories, petit à petit, comme d'habitude.</p><p>Les nouveaux chiffres sont dans l'appli, tu commences dès ton prochain repas.</p>",
  },
  {
    key: "programme-05",
    category: "programme",
    name: "Semaine de récupération",
    subject: "Cette semaine, on y va doucement",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Cette semaine, t'as moins de séries et tu mets moins lourd. C'est exprès, ça fait partie du programme.</p><p>Profites-en pour bien récupérer, comme ça tu reprends en forme.</p>",
  },
  {
    key: "programme-06",
    category: "programme",
    name: "Explication d'un changement d'exercice",
    subject: "J'ai changé un exercice",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai remplacé un exercice de ton programme par un autre qui te correspond mieux en ce moment. Je t'explique pourquoi sur la fiche de l'exercice.</p><p>Si tu sens une gêne, dis-le-moi avant ta prochaine séance.</p>",
  },

  // ─────────────────────────── AVIS & TÉMOIGNAGE ───────────────────────────
  {
    key: "avis-01",
    category: "avis",
    name: "Demande d'avis simple",
    subject: "Tu me dis ce que tu en penses ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait un moment qu'on travaille ensemble, et j'aimerais bien avoir ton avis, le bon comme le mauvais. Réponds-moi avec ce qui marche, et ce que je pourrais faire mieux.</p><p>Merci, ça m'aide vraiment.</p>",
  },
  {
    key: "avis-02",
    category: "avis",
    name: "Demande de témoignage",
    subject: "Tu me racontes comment c'était avant ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>C'était comment avant de commencer, qu'est-ce qui est plus facile aujourd'hui, et qu'est-ce qui est encore dur ? Quelques lignes, avec tes mots, et dis-moi aussi ce qui t'a moins plu.</p><p>Si t'es d'accord pour que je le publie, je te le fais relire avant. Tu peux dire non, ça change rien à ton suivi.</p>",
  },
  {
    key: "avis-03",
    category: "avis",
    name: "Demande d'avis Google/Instagram",
    subject: "Tu me laisses un avis ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Quand les gens hésitent, ils regardent les avis. Si tu peux en laisser un, dis honnêtement ce qui t'a servi et ce qui t'a manqué. Ça prend 2 minutes.</p><p>Réponds-moi ici, et je t'envoie le lien.</p>",
  },
  {
    key: "avis-04",
    category: "avis",
    name: "Une note sur 10",
    subject: "J'ai juste une question",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Sur 10, tu mettrais combien à ton coaching jusqu'ici ? Réponds juste avec un chiffre, et un petit mot si tu veux m'en dire plus.</p><p>Comme ça, je sais ce que je dois changer.</p>",
  },
  {
    key: "avis-05",
    category: "avis",
    name: "Merci après un avis laissé",
    subject: "Merci pour ton avis",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Merci d'avoir pris le temps de me donner ton avis, le bon comme le moins bon.</p><p>Je lis tout, et je m'en sers pour la suite.</p>",
  },
  {
    key: "avis-06",
    category: "avis",
    name: "Demander l'accord pour raconter son histoire",
    subject: "Je peux raconter ton histoire ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'aimerais bien raconter ton histoire dans une vidéo, avec ton prénom ou sans, comme tu préfères. Pas de photo de toi, et tu relis avant.</p><p>Réponds-moi juste oui ou non. Sans ton oui par écrit, je publie rien, et si tu changes d'avis après, je l'enlève.</p>",
  },

  // ─────────────────────────── PARRAINAGE ───────────────────────────
  {
    key: "parrainage-01",
    category: "parrainage",
    name: "Présentation du parrainage",
    subject: "Ton lien de parrainage",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Si tu connais quelqu'un qui voudrait un coaching comme le tien, envoie-lui ton lien de parrainage. Il est dans Paramètres.</p><p>Dès que la personne commence, t'as un crédit sur ton compte.</p>",
  },
  {
    key: "parrainage-02",
    category: "parrainage",
    name: "Rappel du lien de parrainage",
    subject: "T'as toujours ton lien de parrainage",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Petit rappel, ton lien de parrainage marche toujours, il est dans Paramètres. Si quelqu'un autour de toi te demande des conseils, tu peux lui envoyer.</p><p>Et si t'as personne en tête, c'est pas grave.</p>",
  },
  {
    key: "parrainage-03",
    category: "parrainage",
    name: "Merci après un parrainage réussi",
    subject: "Merci d'avoir parlé de moi, {{contact.PRENOM}}",
    body: "<p>Salut {{contact.PRENOM}},</p><p>La personne à qui t'as envoyé ton lien vient de commencer son coaching. Ton crédit est déjà sur ton compte.</p><p>Merci à toi, vraiment, ça me touche.</p>",
  },
  {
    key: "parrainage-04",
    category: "parrainage",
    name: "Parrainage entre coachs",
    subject: "Tu connais un autre coach ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Si tu connais un coach qui galère à gérer ses clients (suivi, programmes, nutrition), l'appli peut vraiment l'aider.</p><p>Dis-lui juste ce que toi tu en penses, ça lui parlera plus que moi.</p>",
  },
  {
    key: "parrainage-05",
    category: "parrainage",
    name: "Comment marche le parrainage",
    subject: "Le parrainage, comment ça marche",
    body: "<p>Salut {{contact.PRENOM}},</p><p>T'envoies ton lien, la personne commence, et t'as un crédit sur ton compte. Après, t'as rien à faire.</p><p>Si t'as déjà quelqu'un en tête, tu peux lui envoyer.</p>",
  },
  {
    key: "parrainage-06",
    category: "parrainage",
    name: "Rappel parrainage",
    subject: "Tu connais quelqu'un qui veut s'y mettre ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Si quelqu'un autour de toi va à la salle et a pas les résultats qu'il veut, ou ose pas commencer, tu peux lui envoyer ton lien.</p><p>Y'a pas de date limite, tu l'envoies quand tu veux.</p>",
  },

  // ─────────────────────────── SAISONNIER ───────────────────────────
  {
    key: "saison-01",
    category: "saison",
    name: "Nouvelle année, nouvel objectif",
    subject: "Nouvelle année, même objectif ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>C'est le bon moment pour regarder ton objectif. Soit on le garde, soit on le change.</p><p>Dis-moi où tu en es dans ta tête, et on voit la suite ensemble.</p>",
  },
  {
    key: "saison-02",
    category: "saison",
    name: "Rentrée de septembre",
    subject: "C'est la rentrée, on reprend ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>À la rentrée, tout le monde reprend ses habitudes. Si cet été t'as fait un peu moins attention, c'est normal.</p><p>On reprend dès cette semaine.</p>",
  },
  {
    key: "saison-03",
    category: "saison",
    name: "Préparation été",
    subject: "Tu veux quoi pour cet été ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Si t'as un objectif pour cet été, on regarde combien de temps il te reste, et on ajuste ton plan sans faire n'importe quoi.</p><p>Dis-moi ta deadline, la vraie, et on regarde ça ensemble.</p>",
  },
  {
    key: "saison-04",
    category: "saison",
    name: "Fêtes de fin d'année, sans culpabiliser",
    subject: "Pour les repas de fêtes",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Les repas de fêtes arrivent. T'as pas besoin de les éviter, ni de culpabiliser après. Profite, et le lendemain tu reprends comme d'habitude.</p><p>C'est pas un repas qui va effacer tout ce que t'as fait.</p>",
  },
  {
    key: "saison-05",
    category: "saison",
    name: "Merci de fin d'année",
    subject: "Merci pour cette année, {{contact.PRENOM}}",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Merci de m'avoir fait confiance cette année. Résultats ou pas, t'as fait des efforts, et ça compte.</p><p>Profite bien de la fin d'année, et on reprend après.</p>",
  },
  {
    key: "saison-06",
    category: "saison",
    name: "Vacances, garder juste le bilan",
    subject: "Tu pars en vacances ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Si tu pars bientôt en vacances, t'as pas besoin de tout arrêter. Même si tu t'entraînes pas, fais juste ton bilan tous les jours, et tu repars pas de zéro après.</p><p>Et surtout, profite.</p>",
  },
  {
    key: "saison-07",
    category: "saison",
    name: "Retour de vacances, reprise tranquille",
    subject: "Alors, ces vacances ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>T'as pas besoin de reprendre à 100% dès le premier jour. La première semaine, tu reprends petit à petit, et ça suffit largement.</p><p>Dis-moi comment c'était, et on change ton programme si t'as besoin.</p>",
  },

  // ─────────────────────────── RÉENGAGEMENT ───────────────────────────
  {
    key: "reengagement-01",
    category: "reengagement",
    name: "Relance d'un ancien contact",
    subject: "Tu cherches toujours un coach ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Y'a quelque temps, tu t'intéressais au coaching. Je voulais savoir si t'en avais toujours envie.</p><p>Si oui, réponds-moi, et on regarde ensemble où tu en es.</p>",
  },
  {
    key: "reengagement-02",
    category: "reengagement",
    name: "Réengagement ancien client parti",
    subject: "Ça fait un moment, {{contact.PRENOM}}",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait un moment qu'on travaille plus ensemble, et je voulais juste savoir comment tu vas. Je t'écris pas pour te vendre un truc.</p><p>Si un jour tu veux reprendre, tu m'écris.</p>",
  },
  {
    key: "reengagement-03",
    category: "reengagement",
    name: "Nouveauté depuis le départ",
    subject: "Y'a plein de choses qui ont changé",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Depuis la dernière fois, y'a plein de choses qui ont changé, dans l'appli et dans le coaching. Si tu veux, je t'explique ça vite fait.</p><p>Et si t'as pas envie, c'est pas grave.</p>",
  },
  {
    key: "reengagement-04",
    category: "reengagement",
    name: "Offre pour reprendre",
    subject: "Si tu veux reprendre",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai une offre pour les anciens clients qui veulent reprendre un coaching. Si ça t'intéresse, réponds-moi et on en parle.</p><p>Et si c'est pas le bon moment pour toi, y'a aucun souci.</p>",
  },
  {
    key: "reengagement-05",
    category: "reengagement",
    name: "Demander pourquoi la personne a arrêté",
    subject: "Je peux te poser une question ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Qu'est-ce qui a fait que t'as arrêté le coaching ? Dis-moi honnêtement, même si c'est une critique, ça m'aide à faire mieux.</p><p>Merci si tu prends le temps de me répondre.</p>",
  },
  {
    key: "reengagement-06",
    category: "reengagement",
    name: "Relance d'un contact qui n'a pas commencé",
    subject: "Tu en es où aujourd'hui ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>On avait parlé ensemble y'a quelque temps. Je voulais savoir où tu en es avec ton objectif.</p><p>Si c'est un meilleur moment pour toi maintenant, dis-le-moi.</p>",
  },
  {
    key: "reengagement-07",
    category: "reengagement",
    name: "Dernière relance avant suppression contact",
    subject: "Je t'embête plus après ça",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Je t'ai écrit plusieurs fois et j'ai pas eu de réponse, donc j'arrête là, je veux pas t'embêter.</p><p>Si un jour t'en as envie, écris-moi, ça me fera plaisir.</p>",
  },

  // ─────────────────────────── ANNIVERSAIRE ───────────────────────────
  {
    key: "anniversaire-01",
    category: "anniversaire",
    name: "Joyeux anniversaire client",
    subject: "Joyeux anniversaire, {{contact.PRENOM}} !",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Joyeux anniversaire ! Aujourd'hui tu profites, le programme peut attendre un jour.</p><p>Passe une bonne journée.</p>",
  },
  {
    key: "anniversaire-02",
    category: "anniversaire",
    name: "Anniversaire : un an de coaching",
    subject: "Ça fait un an, {{contact.PRENOM}}",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait un an qu'on travaille ensemble. Au jour le jour tu le vois pas forcément, mais depuis le début, t'as vraiment progressé.</p><p>Merci de me faire confiance, et bravo, un an c'est pas rien.</p>",
  },
  {
    key: "anniversaire-03",
    category: "anniversaire",
    name: "Anniversaire du compte (membre gratuit)",
    subject: "Ça fait un moment que t'es là",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait un moment que t'es dans la communauté EP Coaching. Merci d'être toujours là, ça me fait plaisir.</p><p>Et si tu veux aller plus loin avec un vrai suivi, écris-moi, on en parle quand tu veux.</p>",
  },
  {
    key: "anniversaire-04",
    category: "anniversaire",
    name: "Un an après les premières photos",
    subject: "Tes photos d'il y a un an",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait un an que t'as pris tes premières photos. Va les regarder aujourd'hui, souvent la différence est plus grande que ce que tu crois.</p><p>Bravo pour tout ce que t'as fait cette année.</p>",
  },
  {
    key: "anniversaire-05",
    category: "anniversaire",
    name: "Anniversaire EP Coaching (marque)",
    subject: "C'est l'anniversaire d'EP Coaching",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Aujourd'hui, c'est l'anniversaire d'EP Coaching. Que tu sois là depuis le début ou depuis la semaine dernière, merci d'être là.</p>",
  },

  // ─────────────────────────── PAIEMENT ───────────────────────────
  {
    key: "paiement-01",
    category: "paiement",
    name: "Confirmation de paiement reçu",
    subject: "Ton paiement est bien passé",
    body: "<p>Salut {{contact.PRENOM}},</p><p>C'est bon, j'ai bien reçu ton paiement. T'as toujours ton accès, y'a rien qui change.</p><p>Merci de continuer avec moi.</p>",
  },
  {
    key: "paiement-02",
    category: "paiement",
    name: "Rappel avant renouvellement",
    subject: "Ton abonnement se renouvelle bientôt",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ton abonnement se renouvelle bientôt, ça se fait tout seul. Si tu veux continuer, t'as rien à faire.</p><p>Si tu veux en parler avant, réponds-moi.</p>",
  },
  {
    key: "paiement-03",
    category: "paiement",
    name: "Échec de paiement, carte à vérifier",
    subject: "Ton paiement est pas passé",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ton dernier paiement est pas passé. Tu peux vérifier ta carte dès que possible, pour pas perdre ton accès ?</p><p>Si t'arrives pas à la changer, écris-moi.</p>",
  },
  {
    key: "paiement-04",
    category: "paiement",
    name: "Changement de formule",
    subject: "Une autre formule pour toi ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai regardé comment tu te sers du coaching, et je pense qu'une autre formule peut mieux te correspondre.</p><p>Si tu veux en parler, réponds-moi. Sinon, on change rien.</p>",
  },
  {
    key: "paiement-05",
    category: "paiement",
    name: "Fin d'essai gratuit",
    subject: "Ton essai est bientôt fini",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ton essai gratuit est bientôt fini. J'espère que t'as vu ce que le coaching peut t'apporter.</p><p>Après, ça passe sur la formule payante. Donc si t'as des questions, écris-moi avant.</p>",
  },
  {
    key: "paiement-06",
    category: "paiement",
    name: "Merci aux clients de longue date",
    subject: "Merci d'être toujours là, {{contact.PRENOM}}",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ça fait longtemps que t'es avec moi, et je voulais juste te dire merci. Ça compte vraiment pour moi.</p><p>Merci de me faire confiance depuis le début.</p>",
  },

  // ─────────────────────────── PREP & COMPÉTITION ───────────────────────────
  {
    key: "competition-01",
    category: "competition",
    name: "Début de prep",
    subject: "C'est parti pour ta prep",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ta prep commence maintenant, sur plusieurs semaines. Quand on change un truc, c'est par rapport à ta progression, jamais au hasard.</p><p>À partir d'aujourd'hui, note bien tout, parce que tout compte.</p>",
  },
  {
    key: "competition-02",
    category: "competition",
    name: "Point à la moitié de la prep",
    subject: "T'es à la moitié de ta prep",
    body: "<p>Salut {{contact.PRENOM}},</p><p>T'es dans les chiffres qu'on veut pour le jour J, donc on continue comme ça, et on ajuste petit à petit, comme d'habitude.</p><p>Lâche pas, souvent c'est la partie la plus dure dans la tête.</p>",
  },
  {
    key: "competition-03",
    category: "competition",
    name: "Derniers jours avant la compétition",
    subject: "Ta compétition arrive",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Ta compétition arrive, c'est la dernière ligne droite. Les prochains jours, faut vraiment être précis sur ton suivi, donc note tout.</p><p>Et si t'as besoin, écris-moi, en ce moment je te réponds en priorité.</p>",
  },
  {
    key: "competition-04",
    category: "competition",
    name: "Félicitations après compétition",
    subject: "Bravo pour ta compétition, {{contact.PRENOM}}",
    body: "<p>Salut {{contact.PRENOM}},</p><p>T'as osé monter sur scène, bravo. Peu importe le classement, t'as fait ta prep jusqu'au bout, et c'est déjà énorme.</p><p>On regarde la suite quand tu veux (repos, reverse diet, prochain objectif).</p>",
  },
  {
    key: "competition-05",
    category: "competition",
    name: "Reverse diet après la compétition",
    subject: "On remonte tes calories",
    body: "<p>Salut {{contact.PRENOM}},</p><p>On commence la reverse diet. On remonte tes calories petit à petit, pour pas reprendre du gras trop vite.</p><p>Faut de la patience, mais c'est aussi important que la prep.</p>",
  },
  {
    key: "competition-06",
    category: "competition",
    name: "Choix de la prochaine compétition",
    subject: "Tu veux refaire une compétition ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Maintenant que t'as récupéré, si t'as envie d'en refaire une, c'est le bon moment pour en parler.</p><p>Dis-moi ce que tu voudrais (la fédération, la catégorie, la période), et on regarde ça ensemble.</p>",
  },

  // ─────────────────────────── COACH À COACH ───────────────────────────
  {
    key: "business-01",
    category: "business",
    name: "Info aux coachs",
    subject: "Une info importante pour les coachs",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai une info importante pour les coachs de la plateforme, je te la mets juste en dessous. Prends le temps de la lire.</p><p>Si t'as des questions, écris-moi.</p>",
  },
  {
    key: "business-02",
    category: "business",
    name: "Nouvel outil dans Mon business",
    subject: "Y'a un nouvel outil pour ton business",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Il est dans l'appli, dans Mon business. C'est pour t'aider à organiser ton activité de coach, ou à la faire grandir.</p><p>Va voir, et dis-moi ce que tu en penses.</p>",
  },
  {
    key: "business-03",
    category: "business",
    name: "Invitation formation business pour coachs",
    subject: "Y'a une nouvelle formation business",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai ajouté une formation business dans l'appli : comment développer ton activité de coach, et comment structurer ton offre.</p><p>Que tu commences ou que t'aies déjà des clients, y'a des choses qui vont te servir dedans.</p>",
  },
  {
    key: "business-04",
    category: "business",
    name: "Demande de retour sur l'espace coach",
    subject: "Il te manque quoi dans l'espace coach ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>T'utilises l'appli en tant que coach, donc ton avis m'intéresse vraiment. Les outils, l'organisation, ce qui manque, dis-moi tout.</p><p>Ça m'aide à choisir ce que je fais après.</p>",
  },
  {
    key: "business-05",
    category: "business",
    name: "Rappel checklist marque personnelle",
    subject: "Tu en es où sur ta marque personnelle ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>Dans ton espace business, t'as une checklist pour ta marque personnelle, pour avancer étape par étape.</p><p>Regarde où tu en étais, et fais une étape cette semaine.</p>",
  },
  {
    key: "business-06",
    category: "business",
    name: "Mise en avant d'un coach de la plateforme",
    subject: "Je peux mettre ton profil en avant ?",
    body: "<p>Salut {{contact.PRENOM}},</p><p>J'ai vu ce que tu fais sur la plateforme, et je peux mettre ton profil en avant dans l'annuaire public. Ça te fait plus de visibilité, et t'as rien à faire.</p><p>Dis-moi si t'es d'accord.</p>",
  },
];

export function getMailTemplatesByCategory(): { category: string; label: string; templates: MailTemplate[] }[] {
  return MAIL_CATEGORY_ORDER.map((category) => ({
    category,
    label: MAIL_CATEGORY_LABELS[category],
    templates: MAIL_TEMPLATES.filter((t) => t.category === category),
  })).filter((g) => g.templates.length > 0);
}
