// Espace "Développer mon business" (Axe 6, VISION.md — demande directe
// 2026-08-19 : "un autre espace pour tout ce qui est entreprenariat...
// pas juste gérer leurs clients mais aussi tout ce qui dev son business
// de coaching... des vrai process, des systèmes, des séquences story
// carrousel insta video youtube TOF/MOF/BOF... construire une personal
// brand... une vraie stratégie claire").
//
// Le studio créatif (app/dashboard/coach/studio, table coach_ideation_notes/
// coach_scripts/coach_inspirations) est DÉJÀ scopé par coach_id — chaque
// coach a déjà son propre espace privé de création de contenu, pas besoin
// de le reconstruire. Ce fichier fournit le CADRE qui manquait par-dessus
// (funnel TOF/MOF/BOF, gabarits par format) et la checklist de
// construction de marque personnelle — la partie qui n'existait nulle
// part.

export type FunnelStage = "TOF" | "MOF" | "BOF";

export interface FunnelStageInfo {
  key: FunnelStage;
  label: string;
  goal: string;
  formats: { platform: string; format: string; idea: string }[];
}

export const FUNNEL_STAGES: FunnelStageInfo[] = [
  {
    key: "TOF",
    label: "TOF : top of funnel",
    goal: "Se faire découvrir par quelqu'un qui ne te connaît pas encore. Un contenu TOF doit fonctionner sans aucun contexte préalable.",
    formats: [
      { platform: "Instagram", format: "Reel", idea: "Un mythe fitness démonté en 30 secondes, ou un avant/après réel de client (avec accord)." },
      { platform: "Instagram", format: "Carrousel", idea: "\"5 erreurs que tout le monde fait en [sujet]\", accroche forte sur la 1ère image." },
      { platform: "YouTube", format: "Short", idea: "Réponse directe à une question fréquente, format vertical, sans intro." },
    ],
  },
  {
    key: "MOF",
    label: "MOF : middle of funnel",
    goal: "Approfondir avec quelqu'un qui te suit déjà mais n'est pas encore convaincu. Montre ta méthode, pas juste ton résultat.",
    formats: [
      { platform: "Instagram", format: "Story (séquence)", idea: "Coulisses d'une vraie séance ou d'un vrai bilan client, montrées en plusieurs stories." },
      { platform: "Instagram", format: "Carrousel", idea: "Explique TA méthode pas à pas sur un sujet précis (pas un conseil générique de plus)." },
      { platform: "YouTube", format: "Vidéo longue", idea: "Décortique un cas client réel (anonymisé) du problème à la solution." },
    ],
  },
  {
    key: "BOF",
    label: "BOF : bottom of funnel",
    goal: "Convertir quelqu'un déjà convaincu du fond, qui hésite encore sur la forme (prix, confiance, timing).",
    formats: [
      { platform: "Instagram", format: "Story", idea: "Témoignage client en story avec réponse à une objection courante (prix, temps, motivation)." },
      { platform: "Instagram", format: "Post fixe", idea: "Présentation claire de l'offre : ce qui est inclus, pour qui, comment démarrer." },
      { platform: "YouTube", format: "Vidéo", idea: "\"Ce à quoi ressemble vraiment un accompagnement avec moi\", sans survendre." },
    ],
  },
];

export interface BusinessChecklistItem {
  key: string;
  category: string;
  label: string;
  detail: string;
}

export const BUSINESS_CHECKLIST: BusinessChecklistItem[] = [
  // ── Positionnement ──────────────────────────────────────────────────
  {
    key: "positioning-statement",
    category: "Positionnement",
    label: "Une phrase claire de positionnement",
    detail: "Qui tu aides, avec quel problème précis, avec quelle méthode : une seule phrase, pas un paragraphe.",
  },
  {
    key: "positioning-niche",
    category: "Positionnement",
    label: "Une spécialité déclarée",
    detail: "Renseignée dans Paramètres > Spécialisations, visible dans l'annuaire public /coachs. Une niche se teste avant de se garder : reste dessus plusieurs semaines avec beaucoup de contenu, et juge-la sur les demandes reçues, pas sur trois vidéos.",
  },
  // ── Personal branding ───────────────────────────────────────────────
  {
    key: "brand-bio",
    category: "Personal branding",
    label: "Bio Instagram optimisée",
    detail: "Qui tu es, pour qui, un lien unique et à jour, pas une bio générique copiée d'ailleurs.",
  },
  {
    key: "brand-profile-photo",
    category: "Personal branding",
    label: "Photo de profil professionnelle",
    detail: "Visage visible, cohérente sur toutes les plateformes utilisées.",
  },
  {
    key: "brand-linkedin-profile",
    category: "Personal branding",
    label: "Profil LinkedIn qui vend",
    detail: "La première ligne de ta bio dit ce que tu apportes, pas ton titre : on ne voit que le début. La section infos parle de ce que vit ta cliente, sans jargon. Un seul appel à l'action vers l'appli. Dans la sélection, deux liens : l'offre et les avis.",
  },
  {
    key: "brand-linkedin-intro-post",
    category: "Personal branding",
    label: "Post de présentation LinkedIn, épinglé",
    detail: "Un post qui dit qui tu es, à épingler en haut du profil. Dans l'ordre : ce que tu lances, ton défi, ton parcours en quelques lignes datées, le déclic, ton objectif précis, puis ce que tu partages et qui tu aides. Que des faits vrais.",
  },
  {
    key: "brand-visual-identity",
    category: "Personal branding",
    label: "Identité visuelle cohérente",
    detail: "Mêmes couleurs/police/ton sur les contenus, pour être reconnaissable au premier coup d'œil.",
  },
  {
    key: "brand-signature",
    category: "Personal branding",
    label: "Un repère qu'on associe à toi",
    detail: "Choisis un élément qui revient dans tes contenus : le lieu où tu tournes, le nom de ta méthode, la transformation d'une cliente majeure qui a donné son accord. Les gens retiennent ce repère avant ton nom.",
  },
  // ── Contenu ──────────────────────────────────────────────────────────
  {
    key: "content-rhythm",
    category: "Contenu",
    label: "Un rythme de publication tenable défini",
    detail: "Mieux vaut 2 posts/semaine tenus sur 6 mois qu'un rythme intenable abandonné après 3 semaines.",
  },
  {
    key: "content-funnel-mix",
    category: "Contenu",
    label: "Un mix TOF/MOF/BOF pensé, pas au hasard",
    detail: "Voir le funnel ci-dessus : la majorité du contenu doit rester TOF (découverte), pas juste BOF (vente).",
  },
  {
    key: "content-studio",
    category: "Contenu",
    label: "Studio créatif utilisé pour planifier, pas improviser",
    detail: "Idéation, scripts et inspirations centralisés dans ton propre Studio créatif plutôt que dans ta tête.",
  },
  {
    key: "content-buyer-questions",
    category: "Contenu",
    label: "Les questions d'avant signature deviennent du contenu",
    detail: "Note les questions que les prospectes posent pendant l'appel d'audit avant de dire oui. Réponds à une par semaine en contenu : celle qui réserve a déjà vu ta façon de travailler. Une petite audience de vraies acheteuses vaut mieux qu'une foule qui n'achète rien.",
  },
  // ── Preuve sociale & conversion ──────────────────────────────────────
  {
    key: "proof-testimonials",
    category: "Preuve sociale",
    label: "Au moins 3 témoignages clients réels collectés",
    detail: "Avec l'accord explicite du client : avant/après, ressenti, résultat concret.",
  },
  {
    key: "conversion-offer-clarity",
    category: "Conversion",
    label: "Une offre claire et un chemin pour la rejoindre",
    detail: "Ton lien d'invitation personnel (Paramètres) partagé et facile à trouver depuis ta bio/tes contenus.",
  },
  {
    key: "conversion-elimination",
    category: "Conversion",
    label: "Chaque tâche t'amène plus de clientes ou les garde plus longtemps",
    detail: "Avant d'automatiser une tâche, demande-toi si elle t'amène plus de clientes ou si elle rend chaque cliente plus satisfaite plus longtemps. Si la réponse est non, supprime-la plutôt que de l'automatiser.",
  },
  {
    key: "content-two-channels",
    category: "Contenu",
    label: "Deux canaux prioritaires, le reste en recyclage",
    detail: "Regarde d'où viennent tes réservations d'audit. Mets ton énergie de tournage sur les deux canaux qui en ramènent le plus, et republie le reste sans effort supplémentaire.",
  },
  {
    key: "content-blocked-slots",
    category: "Contenu",
    label: "Tes créneaux de contenu bloqués comme un rendez-vous",
    detail: "Le contenu posé quand tu as le temps passe toujours après les clientes, les messages et l'administratif. Bloque des créneaux fixes de tournage et d'écriture dans ton agenda et protège-les comme un appel.",
  },
  {
    key: "conversion-avoided-task",
    category: "Conversion",
    label: "La tâche que tu évites passe en premier",
    detail: "Chaque semaine, écris ce que tu repousses parce que c'est désagréable : relancer une prospecte, proposer l'appel d'audit, publier sur un nouveau canal. Fais celle qui ramène le plus de leads avant les petites tâches qui donnent l'impression d'avoir bien travaillé.",
  },
  {
    key: "conversion-profile-content-conversation",
    category: "Conversion",
    label: "Profil, contenu et conversation avancent ensemble",
    detail: "Un beau profil sans contenu n'a aucun trafic. Du contenu sans profil ni conversation fait des vues sans clientes. Chaque semaine, vérifie les trois : bio à jour avec le lien, posts LinkedIn publiés avec le lien suivi, conversations ouvertes en message.",
  },
  {
    key: "ops-problem-before-tool",
    category: "Organisation",
    label: "Le problème avant l'outil",
    detail: "Avant d'ajouter un outil, une recrue ou une tactique, écris le problème exact. Puis les étapes pour le régler, ce que tu peux simplifier, un test, et la marche à suivre écrite. Plusieurs petits outils reliés valent mieux qu'un gros outil qui fait tout.",
  },
  {
    key: "ops-weekly-priority",
    category: "Organisation",
    label: "Une priorité par semaine",
    detail: "En début de semaine, demande-toi quel est le problème le plus important et le plus urgent de ton activité, et travaille dessus en premier. L'urgent sans importance se délègue, ce qui n'est ni urgent ni important se supprime.",
  },
  {
    key: "conversion-offer-name",
    category: "Conversion",
    label: "Le nom de ton offre dit ce que la cliente reçoit",
    detail: "« Accompagnement premium » décrit une catégorie, la prospecte ne voit pas ce qu'elle achète. Reprends les mots qu'elle utilise en appel pour décrire son problème et nomme ce qu'elle reçoit. Change le nom sans toucher au contenu ni au prix, puis regarde les demandes d'audit et les objections, pas seulement les clics.",
  },
  {
    key: "conversion-no-discount-ready-client",
    category: "Conversion",
    label: "Pas de remise pour une cliente déjà prête",
    detail: "Avant une promotion, demande-toi si elle amène de nouvelles clientes ou si elle fait juste payer moins celles qui allaient signer. Compare ce qu'il te reste avant et après l'opération, pas le nombre de ventes.",
  },
  {
    key: "ops-absence-test",
    category: "Organisation",
    label: "Le test des trois jours d'absence",
    detail: "Si tu t'absentes trois jours, liste les décisions qui attendent ton retour. Ce sont les premières à écrire en règle ou à confier.",
  },
  {
    key: "acquisition-daily-volume",
    category: "Conversion",
    label: "Un canal, un volume chaque jour",
    detail: "Choisis un seul canal pour trouver des leads (messages, contenu ou appels) et fais chaque jour le même nombre d'actions, pendant des mois, avant de juger. Le premier gain est l'habitude du volume, les leads réguliers viennent après.",
  },
  {
    key: "conversion-price-value",
    category: "Conversion",
    label: "Le prix dit la valeur",
    detail: "Avant de fixer ou revoir ton prix, relève celui de cinq à dix coachs de ta niche. Un prix bas fait douter de la qualité : vise à valoir ton prix, pas à être le moins cher.",
  },
  {
    key: "ops-stop-date",
    category: "Organisation",
    label: "Un projet sans leads s'arrête à date fixe",
    detail: "Avant de lancer un nouveau format, une nouvelle offre ou un nouveau canal, écris la date à laquelle tu décideras. À cette date, si les leads ne suivent pas, arrête-le, même après des mois de travail : le temps déjà passé ne compte pas pour la suite.",
  },
  {
    key: "ops-price-covers-delegation",
    category: "Organisation",
    label: "Ton prix paie quelqu'un qui ferait le suivi",
    detail: "Si tu devais payer une personne pour suivre tes clientes à ta place, ton offre resterait-elle rentable ? Si non, revois ton prix ou le temps passé par cliente avant d'en prendre davantage.",
  },
];
