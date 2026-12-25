// Demandes toutes prêtes pour Claude (2026-10-07), par rôle. Elles
// s'appuient sur les outils du connecteur EP Coaching (lib/mcp-tools.ts et
// app/api/mcp/route.ts) : la personne n'a besoin que de son compte Claude,
// jamais d'une clé d'API ni de code. Fichier pur.

export type ClaudeRole = "coach" | "client" | "staff";

export interface PromptCard {
  title: string;
  hint: string;
  prompt: string;
}

export interface PromptGroup {
  title: string;
  cards: PromptCard[];
}

const EVERYONE: PromptGroup = {
  title: "Mon suivi au quotidien",
  cards: [
    {
      title: "Noter ma journée en une phrase",
      hint: "Claude remplit ton bilan du jour",
      prompt: "Note dans EP Coaching pour aujourd'hui : 62,4 kg ce matin, 7 h 30 de sommeil, 9 000 pas, énergie 4 sur 5.",
    },
    {
      title: "Mon assiette en photo",
      hint: "Claude compte et ajoute le repas",
      prompt: "Je t'envoie la photo de mon assiette. Liste chaque aliment avec son poids estimé en grammes, montre-moi la liste et attends que je la valide ou la corrige. Ensuite ajoute-la à mon déjeuner dans EP Coaching avec l'outil ajouter_repas.",
    },
    {
      title: "Le point sur ma journée",
      hint: "Quoi changer d'ici ce soir",
      prompt: "Regarde ma journée dans EP Coaching (outil ma_journee) et dis-moi en 5 lignes maximum ce qui va bien et ce que je peux ajuster d'ici ce soir (repas, pas, coucher). Sois concret et bienveillant.",
    },
    {
      title: "Analyser ma semaine",
      hint: "Une chose à garder, une à changer",
      prompt: "Récupère mes chiffres de la semaine dans EP Coaching (outil chiffres_de_la_semaine) et fais-moi un bilan simple : 3 points positifs, un point à améliorer, et une action précise pour la semaine prochaine.",
    },
    {
      title: "Mon prochain objectif",
      hint: "À partir de tes records",
      prompt: "Regarde mes records dans EP Coaching (outil mes_records). Dis-moi où j'ai le plus progressé et propose-moi un objectif réaliste pour les 8 prochaines semaines, avec la façon de le suivre dans l'appli.",
    },
    {
      title: "Ma séance et ma diète du jour",
      hint: "Comment caser les 2 aujourd'hui",
      prompt: "Avec EP Coaching, donne-moi ma séance du jour (outil ma_seance_du_jour) et ma diète du jour (outil ma_diete_du_jour), puis dis-moi en 3 lignes comment organiser ma journée autour.",
    },
    {
      title: "Noter mes séries",
      hint: "Tu dictes, Claude les range",
      prompt: "Note dans ma séance EP Coaching (outil enregistrer_serie) : hip thrust 40 kg × 10, puis 40 kg × 9 avec 2 reps en réserve.",
    },
    {
      title: "Mes progrès sur 2 mois",
      hint: "Ce qui avance et ce qui bloque",
      prompt: "Regarde mes progrès des 8 dernières semaines dans EP Coaching (outil mes_progres). Dis-moi ce qui avance, ce qui bloque et une seule priorité pour les 2 prochaines semaines.",
    },
    {
      title: "Ajouter un bloc à mon agenda",
      hint: "Une fois ou chaque semaine",
      prompt: "Regarde mon agenda EP Coaching de demain (outil mon_agenda) et ajoute un bloc « Séance jambes » de 18:00 à 19:15 avec un rappel (outil ajouter_bloc_agenda).",
    },
  ],
};

const NOTES: PromptGroup = {
  title: "Notes et Notion",
  cards: [
    {
      title: "Ranger une idée dans mes notes",
      hint: "Depuis n'importe quelle conversation",
      prompt: "Range cette idée dans mes notes EP Coaching avec le tag #idée : ",
    },
    {
      title: "Importer une page Notion",
      hint: "Notion et EP Coaching activés",
      prompt: "Lis ma page Notion « Idées de contenu » et importe chaque idée comme une note séparée dans EP Coaching, avec le tag #notion et le lien de la page source.",
    },
    {
      title: "Créer mon tableau de bord Notion",
      hint: "Tes chiffres dans une page",
      prompt: "Avec EP Coaching, récupère mes chiffres de la semaine et mes records. Puis, avec Notion, crée une page « Mon suivi EP Coaching » avec un tableau de la semaine, mes records et 3 objectifs. Ajoute en bas une section « Semaine prochaine » vide que je remplirai.",
    },
  ],
};

const COACH: PromptGroup[] = [
  {
    title: "Mes clients",
    cards: [
      {
        title: "Relancer ceux qui décrochent",
        hint: "Tu valides avant chaque envoi",
        prompt: "Avec EP Coaching (outil clients_a_relancer), liste les clients à relancer et pourquoi. Pour chacun, écris un message court et personnel. Montre-moi tout, et n'envoie (outil envoyer_message) que ceux que je valide.",
      },
      {
        title: "Répondre à un bilan hebdo",
        hint: "Change le prénom",
        prompt: "Lis le dernier bilan hebdo de Hugo dans EP Coaching (outil lire_checkin) et sa fiche (outil fiche_client). Prépare mon retour : ce qui va bien, ce qu'on ajuste, une question pour la semaine, 120 mots maximum. Montre-le-moi et envoie-le avec repondre_checkin seulement quand je valide.",
      },
      {
        title: "Qui a besoin de moi aujourd'hui ?",
        hint: "Le plus urgent d'abord",
        prompt: "Avec EP Coaching (outil mes_clients), dis-moi quels clients ont besoin de moi aujourd'hui, triés par urgence : bilans en attente de ma réponse, clients sans bilan depuis longtemps. Pour chacun, propose un message court à leur envoyer.",
      },
      {
        title: "Ma base clients dans Notion",
        hint: "Une ligne par client",
        prompt: "Récupère la liste de mes clients dans EP Coaching (outil mes_clients). Avec Notion, crée une base « Clients » avec une ligne par client : statut, dernier bilan, en attente de réponse ou non, dernier poids. Ajoute une vue « À traiter » filtrée sur les bilans en attente.",
      },
    ],
  },
  {
    title: "Mon contenu",
    cards: [
      {
        title: "Retoucher un script puis le publier",
        hint: "Hook, description, appel à l'action",
        prompt: "Montre-moi mes scripts tournés dans EP Coaching (outil mes_scripts, statut tourne). Pour celui que je choisis, propose un meilleur hook et une description de post, mets-les à jour avec modifier_script, puis marque-le publié avec publier_script quand je te le dis.",
      },
      {
        title: "Le bon guide pour mon reel",
        hint: "Le numéro à faire commenter",
        prompt: "Cherche dans les guides EP Coaching (outil lister_guides) ceux qui parlent de sèche et de faim. Donne-moi le meilleur pour mon prochain reel avec son numéro, et écris l'appel à l'action « commente ce numéro ».",
      },
      {
        title: "Mon business en chiffres",
        hint: "Clients, ventes, revenus et contenus",
        prompt: "Fais-moi le résumé business des 30 derniers jours avec EP Coaching (outil resume_business) : ce qui progresse, ce qui stagne, et les 3 actions qui rapporteraient le plus cette semaine.",
      },
      {
        title: "Écrire 5 scripts dans mon Studio",
        hint: "Avec ce que tes clientes demandent",
        prompt: "Lis mon positionnement (outil mon_positionnement) et les questions de mes clientes (outil questions_clientes) dans EP Coaching. Écris 5 scripts de reels de 1 à 2 minutes pour mon avatar, avec ses mots exacts dans le hook. Montre-les-moi, puis quand je valide ajoute-les dans mon Studio (outil ajouter_script).",
      },
      {
        title: "Un script dans un format précis",
        hint: "Tier list, clone, question/réponse",
        prompt: "Lis mon positionnement dans EP Coaching (outil mon_positionnement). Écris-moi un script de reel au format tier list (autres formats possibles : clone à 2 personnes, B-roll avec voix off, yap, question/réponse, mythe vs réalité, cas client vrai, storytelling, carrousel...), dans la forme exacte que décrit l'outil ajouter_script pour ce format. Montre-le-moi, puis quand je valide ajoute-le dans mon Studio avec ajouter_script et le bon format_contenu. Sujet : ",
      },
      {
        title: "Préparer une vidéo YouTube de A à Z",
        hint: "Titres, plan, miniatures, clips",
        prompt: "Prépare ma prochaine vidéo YouTube avec EP Coaching. D'abord lis mon positionnement (outil mon_positionnement) et mes scripts (outil mes_scripts) pour ne pas répéter une structure récente. Sujet : . Donne-moi 3 hooks de 3 types différents, puis les titres avec l'outil titres_youtube, la chronologie et la façon d'écrire avec structure_video_youtube et les miniatures A et B avec miniatures_youtube. Montre-moi tout, et quand je valide, écris le script mot pour mot avec ajouter_script (plateforme youtube) : ouverture sur une question qui revient ou un faux problème, parties annoncées à l'oral, exemple chiffré refaisable, jamais de chapitre ni de timecode. Enregistre ensuite le plan avec plan_video_youtube.",
      },
      {
        title: "Améliorer un script YouTube existant",
        hint: "Réécrit les passages faibles",
        prompt: "Analyse mon script YouTube avec l'outil analyser_script_youtube (script : ). Corrige ce qui est marqué À CORRIGER : ouverture, promesse, relances, rappel de la description, récap. Montre-moi les passages réécrits avec les mots du script, sans inventer de chiffre ni d'étude. Quand je valide, mets le script à jour avec modifier_script (l'ancien texte est gardé automatiquement), puis donne-moi les clips avec clips_depuis_video.",
      },
      {
        title: "Transformer une idée en script",
        hint: "Colle ton idée à la fin",
        prompt: "Lis mon positionnement dans EP Coaching, puis transforme cette idée en script de reel de 1 à 2 minutes (première phrase, développement, fin) et ajoute-le dans mon Studio : ",
      },
      {
        title: "Mes scripts de la semaine",
        hint: "10 idées, tu choisis",
        prompt: "À partir de mon positionnement et de mes piliers de contenu dans EP Coaching, propose 10 angles de contenu pour cette semaine (une phrase chacun). Écris ceux que je choisis et ajoute-les dans mon Studio (outil ajouter_script).",
      },
      {
        title: "Une histoire à partir de mon vécu",
        hint: "Avec tes notes, rien d'inventé",
        prompt: "Lis mes notes vécu dans EP Coaching (outil notes_vecues). S'il n'y a rien de récent, pose-moi une question à la fois sur ma semaine et range mes réponses avec ajouter_note (tag vécu). Puis propose 3 histoires possibles, uniquement avec ce que j'ai dit, et ajoute celle que je choisis dans mon Studio (format storytelling). Si un détail te manque, demande-le moi.",
      },
    ],
  },
  {
    title: "Mon positionnement",
    cards: [
      {
        title: "Construire mon positionnement",
        hint: "Une question à la fois",
        prompt: "Aide-moi à construire mon positionnement de coach. Pose-moi les questions une par une : qui j'aide, le résultat que je promets et en combien de temps, ma méthode, mon client idéal (situation, ce qui la bloque aujourd'hui, ce qu'elle veut dans 3 mois, ce qu'elle craint à long terme, qui elle veut devenir, objections, ses mots exacts), mon offre et ma différence. À la fin, résume tout et enregistre-le dans EP Coaching avec l'outil enregistrer_positionnement.",
      },
      {
        title: "Ma page Notion de positionnement",
        hint: "Avec tes idées de contenu et ta bio",
        prompt: "Lis mon positionnement dans EP Coaching (outil mon_positionnement). Avec Notion, crée une page « Mon positionnement » : phrase de positionnement, avatar détaillé, une réponse à chaque objection, 10 idées de contenu par pilier avec les mots de mon avatar, et ma bio pour Instagram, TikTok et LinkedIn.",
      },
    ],
  },
];

const STAFF: PromptGroup = {
  title: "Mon poste",
  cards: [
    {
      title: "Résumer ma semaine",
      hint: "Tes chiffres et ce qui reste à faire",
      prompt: "Récupère mes chiffres de la semaine dans EP Coaching (outil chiffres_de_la_semaine) et mes notes récentes (outil notes_recentes). Fais-moi un résumé de ma semaine et une liste des 3 priorités pour la semaine prochaine.",
    },
    {
      title: "Compte rendu de réunion dans mes notes",
      hint: "Colle tes notes en vrac à la fin",
      prompt: "Transforme ces notes en compte rendu clair (décisions, actions, qui fait quoi, échéances) et range-le dans mes notes EP Coaching avec le tag #réunion : ",
    },
  ],
};

export function promptGroupsFor(role: ClaudeRole): PromptGroup[] {
  if (role === "coach") return [...COACH, EVERYONE, NOTES];
  if (role === "staff") return [STAFF, NOTES];
  return [EVERYONE, NOTES];
}
