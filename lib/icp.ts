// Client idéal (ICP) d'EP Coaching, version courte pour les prompts.
// Source de vérité : Notion « Cible » et le « Dossier ICP complet » (16/12,
// décision d'Emmanuel : un ICP qui cumule toutes les données et que tout le
// contenu utilise). Ici on ne garde que ce qu'un script doit avoir sous les
// yeux. Chaque ligne est une situation ou un mot de la cible, jamais un
// verbatim inventé ni un chiffre. Fichier pur, utilisable côté client.

export interface IcpSection {
  id: string;
  label: string;
  items: string[];
}

export const ICP_SECTIONS: IcpSection[] = [
  {
    id: "qui",
    label: "Qui elle est",
    items: [
      "Femme de 18 ans et plus, souvent étudiante ou en premier job, emploi du temps qui bouge",
      "Débutante : jamais suivi un vrai programme, ou déjà commencé plusieurs fois puis arrêté",
      "Souvent un passé sportif (danse, gym, sport d'équipe)",
    ],
  },
  {
    id: "veut",
    label: "Ce qu'elle veut",
    items: [
      "Perdre du gras, surtout le ventre",
      "Développer fessiers et épaules sans devenir massive",
      "Un objectif clair qu'elle atteint en six mois",
      "Aimer son corps et arrêter de se comparer",
    ],
  },
  {
    id: "vit",
    label: "Ce qu'elle vit",
    items: [
      "Elle a déjà essayé à la maison puis arrêté par manque de temps",
      "La salle l'intimide : les machines, le regard des autres",
      "Conseils contradictoires partout sur TikTok et Insta",
      "Un écart ou une soirée, et elle croit avoir tout gâché",
    ],
  },
  {
    id: "croit",
    label: "Ce qu'elle croit",
    items: [
      "Beaucoup de cardio pour perdre du ventre",
      "La muscu va la rendre trop musclée",
      "Il faut manger très peu pour maigrir",
      "Si rien ne bouge en deux semaines, ça ne marche pas",
    ],
  },
  {
    id: "peurs",
    label: "Ses peurs",
    items: [
      "Recommencer et abandonner encore",
      "Être jugée à la salle",
      "Faire des efforts pour rien",
      "Renoncer à sa vie sociale",
      "Payer et recevoir un programme générique",
    ],
  },
  {
    id: "objections",
    label: "Ses objections au coaching",
    items: [
      "Je trouve des programmes gratuits",
      "Je n'ai pas le temps",
      "Je suis trop débutante pour être coachée",
      "Un coach en ligne ne voit pas ce que je fais",
    ],
  },
];

/** Bloc collé dans les prompts de contenu : la cible à avoir en tête. */
export const ICP_PROMPT_BLOCK = [
  "CLIENTE IDÉALE (une seule personne par contenu, elle doit se reconnaître dès la première phrase) :",
  ...ICP_SECTIONS.map((s) => `- ${s.label} : ${s.items.join(" ; ")}.`),
  "- Test : une débutante de 18 ans qui n'a jamais fait de musculation comprend tout et sait quoi faire ensuite.",
].join("\n");
