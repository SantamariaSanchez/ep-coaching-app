// Contenu du centre d'aide et de la visite d'accueil (2026-09-30).
// Fichier pur, sans accès serveur : importable partout. Textes simples,
// tutoiement, pas de tiret long.

export type HelpSpace = "coach" | "client" | "staff";

export interface TourStep {
  title: string;
  body: string;
  href?: string;
  cta?: string;
}

export interface Guide {
  id: string;
  title: string;
  for: HelpSpace[];
  steps: string[];
  href?: string;
  cta?: string;
}

export function tourFor(space: HelpSpace): TourStep[] {
  if (space === "staff") {
    return [
      { title: "Bienvenue dans ton espace", body: "Tes tâches, tes outils, tes documents et la messagerie de l'équipe sont au même endroit." },
      { title: "L'accueil te dit quoi faire", body: "Tes rendez-vous du jour, ce qui passe en premier et ce qui est en retard.", href: "/equipe", cta: "Voir" },
      { title: "Le menu suit ton métier", body: "Prospects, rendez-vous, livrables ou campagnes : tu ne vois que ce qui te sert." },
    ];
  }
  if (space === "coach") {
    return [
      { title: "L'accueil", body: "Le matin, tu y vois qui a besoin de toi, ta journée et tes messages.", href: "/dashboard/coach", cta: "Voir" },
      { title: "Tes clients", body: "Pour chacun : ses bilans, son programme, sa nutrition et vos messages.", href: "/dashboard/coach/clients", cta: "Ouvrir" },
      { title: "Ton business", body: "Tes scripts, tes appels, tes formations et tes chiffres.", href: "/dashboard/coach/studio", cta: "Ouvrir" },
      { title: "Ton propre suivi", body: "Ton agenda, ta nutrition et tes séances à toi, dans le même téléphone.", href: "/dashboard/coach/moi/agenda", cta: "Ouvrir" },
    ];
  }
  return [
    { title: "L'accueil", body: "Ce que t'as à faire aujourd'hui, et rien d'autre. Tu coches au fur et à mesure.", href: "/dashboard/client", cta: "Voir" },
    { title: "Ta séance", body: "Tu l'ouvres à la salle, tu notes tes poids, et la prochaine fois l'appli te les redonne.", href: "/dashboard/client/program", cta: "Ouvrir" },
    { title: "Tes repas", body: "Tu écris ce que t'as mangé en une phrase, l'appli s'occupe du reste.", href: "/dashboard/client/nutrition", cta: "Ouvrir" },
    { title: "Une question ?", body: "Les réponses aux questions que tout le monde se pose au début, en quelques lignes.", href: "/dashboard/client/science", cta: "Voir" },
  ];
}

export const GUIDES: Guide[] = [
  {
    id: "installer",
    title: "Installer l'appli sur ton téléphone",
    for: ["coach", "client"],
    steps: [
      "Sur iPhone, ouvre le site dans Safari, touche Partager, puis « Sur l'écran d'accueil ».",
      "Sur Android, ouvre le site dans Chrome, touche le menu en haut à droite, puis « Installer l'application ».",
      "Ouvre EP Coaching depuis ton écran d'accueil, comme les autres applis.",
    ],
  },
  {
    id: "notifications",
    title: "Recevoir les notifications",
    for: ["coach", "client"],
    steps: [
      "Ouvre les réglages et active les notifications.",
      "Ton téléphone te demande si tu acceptes : touche « Autoriser ».",
      "Choisis tes heures de silence pour la nuit. Un réveil sonne quand même.",
    ],
    href: "parametres",
    cta: "Ouvrir les réglages",
  },
  {
    id: "personnaliser",
    title: "Enlever ce qui te sert pas",
    for: ["coach", "client"],
    steps: [
      "Ouvre « Mon appli ».",
      "Touche ce que tu veux suivre, et enlève le reste.",
      "Le menu et l'accueil changent tout de suite. Tu peux revenir en arrière quand tu veux.",
    ],
    href: "mon-appli",
    cta: "Ouvrir Mon appli",
  },
  {
    id: "recherche",
    title: "Trouver quelque chose",
    for: ["coach", "client"],
    steps: [
      "Touche la loupe, sur l'accueil ou en haut de Plus.",
      "Écris un mot : poids, calories, sommeil, séance.",
      "Le chiffre s'affiche directement. Touche-le pour voir le détail.",
    ],
  },
  {
    id: "agenda",
    title: "Changer ta journée dans l'agenda",
    for: ["coach", "client"],
    steps: [
      "Touche un moment de la journée pour changer son nom, son heure ou ses jours.",
      "Garde le doigt dessus pour le déplacer.",
      "Choisis si ça vaut tous les jours, chaque semaine ou juste ce jour-là. Le reste de la journée s'ajuste.",
    ],
    href: "agenda",
    cta: "Ouvrir l'agenda",
  },
  {
    id: "notes",
    title: "Noter une idée et la retrouver",
    for: ["coach", "client"],
    steps: [
      "Dans Notes, écris ou dicte ce que tu as en tête. Tu peux ajouter une photo.",
      "Tape / pour ajouter un titre, une liste ou une case à cocher.",
      "Pour la retrouver, écris un mot dans la recherche.",
    ],
    href: "notes",
    cta: "Ouvrir mes notes",
  },
  {
    id: "claude-notion",
    title: "Relier Claude",
    for: ["coach", "client", "staff"],
    steps: [
      "Ouvre « Claude » et crée ton adresse.",
      "Sur claude.ai, va dans Paramètres, Connecteurs, puis « Ajouter un connecteur personnalisé », et colle l'adresse.",
      "Dans une conversation, active EP Coaching. Tu peux lui dire « note ma journée » ou « ajoute ce repas ».",
    ],
    href: "claude",
    cta: "Ouvrir Claude",
  },
  {
    id: "bilan",
    title: "Noter ta journée",
    for: ["client"],
    steps: [
      "Le matin, ton poids et ta nuit. Le soir, tes pas et comment tu te sens.",
      "Tes calories viennent de tes repas, t'as rien à recopier.",
      "Si t'as oublié un jour, change la date en haut.",
    ],
    href: "bilan",
    cta: "Noter ma journée",
  },
  {
    id: "formation",
    title: "Mettre une formation en ligne",
    for: ["coach"],
    steps: [
      "Dans Formations, touche + et donne-lui un nom.",
      "Ajoute tes leçons avec leurs liens YouTube.",
      "Choisis si elle est incluse pour tes clients ou payante, puis mets-la en ligne.",
    ],
    href: "formations",
    cta: "Ouvrir les formations",
  },
  {
    id: "equipe",
    title: "Ajouter quelqu'un à ton équipe",
    for: ["coach"],
    steps: [
      "Dans Mon équipe, invite la personne par email.",
      "Choisis son métier : coach, setter, closer ou monteur. Son menu s'adapte.",
      "Règle comment tu la paies. Le total du mois se calcule avec ses ventes et ses livraisons.",
    ],
    href: "mon-equipe",
    cta: "Ouvrir l'équipe",
  },
  {
    id: "studio",
    title: "Suivre tes scripts",
    for: ["coach"],
    steps: [
      "En haut du Studio, choisis ce que tu cherches (Reels, YouTube, LinkedIn), puis « À tourner », « Tournés » ou « Postés ».",
      "Quand c'est filmé, glisse le script vers la droite. Il passe dans « Tournés ».",
      "Reste appuyé sur un script pour le ranger dans une de tes catégories, le corriger ou le supprimer.",
    ],
    href: "studio",
    cta: "Ouvrir le Studio",
  },
];
