// Client idéal (ICP) d'EP Coaching, version courte pour les prompts.
// Source de vérité : sa bio et Notion « CERVEAU CLAUDE » (Emmanuel, 30/12/2026) :
// un débutant de 18 ans et plus, femme ou homme, qui se sent mal dans son corps et
// veut vraiment changer. Une personne qui s'entraîne déjà est la bienvenue. Ici on ne garde que ce qu'un script doit avoir sous les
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
      "Toute personne qui va à la salle ou veut y aller, femme ou homme, 18 ans et plus, quel que soit l'objectif",
      "On parle d'abord à quelqu'un qui débute ou à qui il manque des bases : elle commence ou elle recommence, elle doute de son corps et elle a envie de changer",
      "Un travail, des études ou des enfants : l'emploi du temps bouge",
    ],
  },
  {
    id: "veut",
    label: "Ce qu'elle veut",
    items: [
      "Perdre du gras, surtout le ventre",
      "Prendre du muscle là où elle veut : fessiers, épaules, dos, bras",
      "Un objectif clair qu'elle atteint en 6 mois",
      "Un corps harmonieux et reprendre confiance en elle, sans se comparer",
    ],
  },
  {
    id: "vit",
    label: "Ce qu'elle vit",
    items: [
      "Elle a déjà essayé à la maison puis arrêté par manque de temps",
      "Elle y va chaque semaine, et son physique change pas",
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
      "Plus de séances, donc plus de résultats",
      "Il faut manger très peu pour maigrir",
      "Si rien ne bouge en 2 semaines, ça ne marche pas",
      "Si ça bloque, il faut changer de programme",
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
      "Je n'ai pas le niveau pour être coaché",
      "Un coach en ligne ne voit pas ce que je fais",
    ],
  },
];

/** Bloc collé dans les prompts de contenu : la cible à avoir en tête. */
export const ICP_PROMPT_BLOCK = [
  "À QUI ON PARLE (marché large, mais une seule personne et un seul problème par contenu : elle doit se reconnaître dès la première phrase) :",
  ...ICP_SECTIONS.map((s) => `- ${s.label} : ${s.items.join(" ; ")}.`),
  "- Test : quelqu'un qui n'a jamais fait de musculation comprend tout et sait quoi faire ensuite.",
].join("\n");
