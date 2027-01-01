import { HABIT_RULES, NUTRITION_RULES, PROGRESSION_RULES, SUPPLEMENT_RULES, TRAINING_RULES } from "@/lib/coaching-knowledge";
import { frNumber } from "./fr-number";

// Les pages « Réponses » du site (25/12/2026) : une vraie page par question que
// tape quelqu'un qui va à la salle. C'est elles qui font venir de Google et des
// IA. Les questions viennent des recherches relevées sur Google France, le fond
// vient des scripts YouTube d'Emmanuel, déjà relus et vérifiés.
//
// - La réponse d'abord, en 2 phrases. Ensuite quoi faire, avec des titres clairs.
// - Une idée d'une page à l'autre ne se recopie pas : on met un lien.
// - Ce ne sont pas des guides : aucun numéro, aucun email demandé, et on ne
//   recopie jamais ici le contenu d'un guide (AGENTS.md, « Guides »).
// - Aucun déficit chiffré, aucune vitesse de perte. Douleur, traitement,
//   grossesse, rapport difficile à la nourriture : vers un médecin.

export interface AnswerSection {
  h: string;
  p?: string[];
  /** Des étapes à faire dans l'ordre. */
  steps?: string[];
  list?: string[];
  table?: { head: string[]; rows: string[][] };
  after?: string[];
  /** Une autre page qui explique la suite : on met le lien, on ne recopie pas. */
  link?: string;
}

export interface AnswerPage {
  slug: string;
  theme: "salle" | "resultats" | "manger";
  /** Le titre de la page, la question avec des mots normaux. */
  h1: string;
  /** Le titre dans Google : 60 caractères au plus, « | EP Coaching » s'ajoute s'il reste de la place. */
  title: string;
  description: string;
  /** La réponse, tout de suite. */
  short: string;
  sections: AnswerSection[];
  /** La page de celle qui hésite à prendre un coach : on lui propose d'en parler. */
  audit?: boolean;
  /** Les 3 pages à lire ensuite. */
  next: string[];
  /** Mise en ligne, ne change plus. */
  published: string;
  /** Dernière correction. */
  updated: string;
}

export const ANSWER_THEMES: { id: AnswerPage["theme"]; label: string }[] = [
  { id: "salle", label: "Commencer" },
  { id: "resultats", label: "Tes résultats" },
  { id: "manger", label: "Manger" },
];

const fr = (n: number) => frNumber(n);
const rir = TRAINING_RULES.rirBeginner;
const rest = Math.round(TRAINING_RULES.restSeconds.compound.min / 60);
const start = TRAINING_RULES.frequencyPerMuscle.start;
const stuck = PROGRESSION_RULES.stagnationSessions;
const perSession = TRAINING_RULES.sessionHardSetsPerMuscle;
const prot = NUTRITION_RULES.proteinGPerKg;
const KG = 60;
const protLow = Math.round(prot.min * KG);
const protHigh = Math.round(prot.max * KG);
const creatine = SUPPLEMENT_RULES.creatineGPerDay;

export const ANSWER_PAGES: AnswerPage[] = [
  {
    slug: "programme-musculation-femme-debutante",
    theme: "salle",
    h1: "Programme de musculation pour une femme qui débute",
    title: "Programme musculation femme débutante : 2 séances en salle",
    description: "4 exercices, 2 fois par semaine, avec les séries, les répétitions et le repos. Comment choisir ton poids, et quand mettre plus lourd.",
    short: `${start} séances par semaine, 4 exercices, une heure à chaque fois. Tu fais la même séance les 2 jours, et tu la gardes 2 mois.`,
    sections: [
      {
        h: "La séance",
        table: {
          head: ["Exercice", "Séries", "Répétitions"],
          rows: [
            ["Hip thrust à la machine, pour les fessiers", "4", "8 à 12"],
            ["Presse à cuisses, pour les cuisses et les fessiers", "3", "8 à 12"],
            ["Tirage vertical, pour le dos", "3", "8 à 12"],
            ["Développé épaules à la machine", "3", "8 à 12"],
          ],
        },
        after: [
          `Tu t'échauffes 5 minutes, et tu fais chaque exercice une première fois très léger. Entre 2 séries, tu te reposes ${rest} minutes, un peu plus sur la presse si t'es encore essoufflée. Ça paraît long au début, et c'est ce qui te permet de refaire une vraie série derrière.`,
          "Si c'est ton dos que tu veux développer, mets le tirage en premier avec 4 séries et décale le reste. L'exercice que tu fais en premier, tu le fais quand t'es fraîche.",
        ],
      },
      {
        h: "Comment faire chaque exercice",
        list: [
          "Hip thrust : le haut du dos calé, le menton rentré, tu montes les fesses jusqu'à avoir le corps droit. Si ta salle a pas la machine, commence par la presse avec 4 séries.",
          "Presse à cuisses : les pieds au milieu de la plaque, tu descends tant que le bas de ton dos reste collé au dossier.",
          "Tirage vertical : tu tires les coudes vers tes hanches, et tu laisses tes bras s'allonger en haut, sans te balancer.",
          "Développé épaules : le dos collé au dossier, tu pousses au-dessus de la tête et tu redescends doucement.",
        ],
      },
      {
        h: "Quel poids mettre",
        p: [
          `Arrête ta série quand tu sens que tu aurais pu faire encore ${rir.min} ou ${rir.max} répétitions. Si t'aurais pu en faire 10, c'est trop léger. Si ta technique change pour finir, c'est trop lourd.`,
          "Note le poids et les répétitions dès la première séance. Pendant plusieurs semaines, c'est là que tu verras que ça avance, bien avant le miroir.",
        ],
      },
      {
        h: "Quand mettre plus lourd",
        p: ["Le jour où tu fais 12 répétitions sur toutes tes séries avec une bonne technique, tu mets un peu plus lourd. Tu redescends à 8 ou 9, c'est normal, et tu recommences à monter."],
      },
      {
        h: "La première semaine, pose-toi 2 questions",
        list: [
          "Est-ce que ça me fait mal ? Un muscle qui brûle en fin de série, c'est normal. Une douleur dans le genou, l'épaule ou le bas du dos, non : tu changes d'exercice, et si la douleur reste tu vas voir un médecin ou un kiné.",
          "Est-ce que j'aime cet exercice ? S'il ne te plaît pas, prends une autre machine qui fait le même mouvement. Un exercice que tu détestes, au bout d'un mois tu trouves une raison de ne plus y aller.",
        ],
      },
      {
        h: "Pourquoi seulement 4 exercices",
        p: [
          `Avec ${rest} minutes de repos, une heure te laisse une douzaine de séries. Les programmes de 9 exercices qu'on enregistre sur son téléphone demandent 2 heures, ou alors on bâcle tout.`,
          "Et surtout, un programme moyen que tu fais pendant 6 mois te donnera plus qu'un programme parfait que tu lâches au bout de 3 semaines. Quand tes 2 séances tiennent toutes seules depuis 2 mois, tu peux en ajouter une 3e.",
        ],
        link: "musculation-2-fois-par-semaine",
      },
    ],
    next: ["musculation-2-fois-par-semaine", "premiere-fois-a-la-salle-de-sport", "musculation-maison-femme"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  {
    slug: "musculation-2-fois-par-semaine",
    theme: "salle",
    h1: "La musculation 2 fois par semaine, ça suffit ?",
    title: "Musculation 2 fois par semaine : est-ce que ça suffit ?",
    description: "Oui, 2 séances par semaine suffisent pour progresser quand tu débutes. Comment placer tes jours, et quand ajouter la 3e.",
    short: `Oui. Quand tu débutes, ${start} séances qui font travailler tout le corps te font progresser. La 3e, tu l'ajoutes quand les 2 premières se font sans y penser.`,
    sections: [
      {
        h: "Ce qui compte, c'est le total de ta semaine",
        p: [
          "Quand on compare des gens qui font le même nombre de séries dans la semaine, ils prennent à peu près autant de muscle en venant 1, 2 ou 3 fois. Ce qui fait la différence, c'est combien de séries tu fais, et que les dernières répétitions soient vraiment dures.",
          "Plus de séries, ça donne un peu plus de muscle. Mais chaque série ajoutée te rapporte moins que la précédente, et elle te fatigue quand même.",
        ],
      },
      {
        h: "Pourquoi 2 plutôt qu'une",
        p: ["Parce que tu apprends des mouvements. Si tu attends une semaine entière, t'as oublié la moitié de tes réglages, et la force monte mieux quand tu refais le geste. Si certaines semaines tu peux y aller une seule fois, vas-y quand même : une séance, ça compte."],
      },
      {
        h: "Comment placer tes jours",
        steps: [
          "Choisis 2 jours avec du repos entre les 2, par exemple mardi et vendredi.",
          "Fais travailler tout le corps les 2 fois. Séparer le haut et le bas, ça devient utile à partir de 4 séances.",
          "Garde un 3e jour en plan B, par exemple dimanche. Tu rates mardi, tu fais vendredi et dimanche.",
          "Si toute ta semaine est fichue, tu reprends la semaine d'après là où t'en étais. Jamais 2 séances en une.",
        ],
        link: "programme-musculation-femme-debutante",
      },
      {
        h: "Et 4, 5 ou 6 fois par semaine ?",
        p: [
          "Si t'es à 4, que tu dors bien et que tes poids montent, reste à 4. Si depuis plusieurs séances tu fais moins de répétitions qu'avant sur les mêmes machines, t'as sûrement pas récupéré : enlève une séance et regarde si ça repart.",
          "T'as pas besoin d'y aller tous les jours pour te muscler. Tu te muscles entre les séances, en mangeant et en dormant.",
        ],
      },
    ],
    next: ["programme-musculation-femme-debutante", "musculation-combien-de-temps-resultats", "seance-de-30-minutes"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  {
    slug: "premiere-fois-a-la-salle-de-sport",
    theme: "salle",
    h1: "Ta première fois à la salle de sport",
    title: "Première fois à la salle de sport : quoi faire en arrivant",
    description: "Quoi mettre dans ton sac, comment régler une machine, quoi répondre à un homme qui te conseille, et comment choisir ta salle.",
    short: "Vas-y à une heure calme, avec 3 machines choisies d'avance. Un vieux T-shirt, un jogging et une serviette, ça suffit.",
    sections: [
      {
        h: "Avant d'y aller",
        steps: [
          "Demande à l'accueil l'heure où il y a le moins de monde. Ils voient passer les entrées toute la journée.",
          "Choisis 3 machines : la presse à cuisses, le tirage vertical et le développé épaules, par exemple.",
          "N'achète rien. Le legging et la brassière, c'est si t'en as envie.",
        ],
      },
      {
        h: "Dans ton sac",
        p: ["Une serviette, une bouteille d'eau, un cadenas pour le casier et des baskets propres. Mets tes écouteurs aussi, ça aide beaucoup la première fois."],
      },
      {
        h: "Ta première séance",
        steps: [
          "5 minutes de vélo ou de tapis, tranquille.",
          `Tes 3 machines l'une après l'autre : 2 ou 3 séries de 10 assez légères sur chacune, avec ${rest} minutes de repos.`,
          "Tu notes tes poids et tes réglages dans ton téléphone, et tu repars. T'en as pour 45 minutes.",
        ],
        link: "programme-musculation-femme-debutante",
      },
      {
        h: "Tu ne sais pas régler la machine",
        p: [
          "Y'a un dessin collé dessus. Regarde où sont les genoux et les coudes, et mets-toi pareil. Prends le poids le plus léger et fais 2 ou 3 répétitions pour voir.",
          "Si tu comprends toujours pas, demande à quelqu'un entre 2 séries : « Tu peux me montrer ? C'est ma première fois. » La plupart des gens sont contents qu'on leur demande.",
        ],
      },
      {
        h: "Est-ce que tout le monde te regarde ?",
        p: ["Un peu, et beaucoup moins que tu crois. Des chercheurs ont fait porter un T-shirt bien gênant à des étudiants avant de les envoyer dans une pièce avec d'autres gens. Ils pensaient que la moitié l'avait remarqué. En vrai, c'était une personne sur 4, et le T-shirt était fait exprès pour qu'on le voie."],
      },
      {
        h: "Les moments gênants",
        list: [
          "Quelqu'un attend ta machine : tu finis tes séries. Tu lui dis combien il t'en reste, et s'il est pressé vous tournez.",
          "Un homme t'explique ton exercice alors que t'as rien demandé : « C'est bon, merci », et tu remets tes écouteurs.",
          "Il te fixe ou il te filme : tu vas à l'accueil et tu leur montres qui c'est. C'est pas à toi de changer d'heure.",
        ],
      },
      {
        h: "Il faut maigrir avant de t'inscrire ?",
        p: ["Non, viens comme t'es. Si tu perds du poids sans muscu, tu perds aussi du muscle, alors autant commencer par la salle."],
      },
      {
        h: "Comment choisir ta salle",
        p: [
          "Regarde d'abord le trajet. Une salle normale à 10 minutes de chez toi, t'iras plus souvent que dans une très belle à 25 minutes. Visite-la à l'heure où tu viendras vraiment, et compte combien de personnes attendent la presse.",
          "Les machines chères, c'est surtout du confort. Tu prends du muscle aussi dans une salle à petit prix, si tu règles bien ton siège et ton dossier.",
          "Pour le contrat, demande à le lire chez toi. Signé au comptoir, il est définitif tout de suite. Signé sur internet, t'as 14 jours pour changer d'avis.",
        ],
      },
    ],
    next: ["programme-musculation-femme-debutante", "coach-sportif-en-ligne-femme", "devenir-trop-musclee"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  {
    slug: "musculation-maison-femme",
    theme: "salle",
    h1: "La musculation à la maison quand t'es une femme",
    title: "Musculation à la maison pour femme : la séance avec haltères",
    description: "Une séance de 4 exercices avec 2 haltères, le matériel qu'il te faut vraiment, et comment savoir si ta série sert à quelque chose.",
    short: "Oui, ça marche. Il te faut des haltères dont tu peux changer le poids, une chaise solide, et des séries qui finissent dures.",
    sections: [
      {
        h: "La séance, 2 fois par semaine",
        table: {
          head: ["Exercice", "Séries", "Répétitions"],
          rows: [
            ["Fente bulgare, le pied arrière sur la chaise", "3 par jambe", "8 à 15"],
            ["Soulevé de terre roumain, les fesses en arrière", "3", "8 à 15"],
            ["Rowing haltère, un bras à la fois", "3 par bras", "8 à 15"],
            ["Développé épaules, assise", "3", "8 à 15"],
          ],
        },
        after: [`Bouge tes épaules, tes hanches et tes genoux pendant 5 minutes avant de commencer. Fais les 2 côtés, puis repose-toi ${rest} minutes. Quand t'arrives à 15 répétitions sur toutes tes séries, tu mets un peu plus lourd.`],
      },
      {
        h: "Comment faire chaque exercice",
        list: [
          "La fente bulgare : la chaise contre un mur, et la première fois sans haltère, une main en appui. Ton pied de devant est assez loin pour que ton talon reste au sol quand tu descends. Si tu tiens pas, garde les 2 pieds par terre, un devant et un derrière.",
          "Le soulevé de terre roumain : debout, les genoux à peine pliés, tu recules les fesses comme pour fermer une porte. Les haltères glissent le long de tes jambes et ton dos reste plat. S'il s'arrondit, arrête-toi plus haut.",
          "Le rowing : une main sur la chaise, le dos plat, tu tires l'haltère vers ta hanche.",
          "Le développé épaules : assise, le dos contre le dossier, tu pousses les 2 haltères vers le haut.",
        ],
      },
      {
        h: "Est-ce que ta série sert à quelque chose ?",
        p: [
          "Filme ta dernière série et regarde la vitesse. Si toutes tes répétitions vont à la même vitesse, t'es encore loin de ton maximum et ta série te donne moins de muscle. Quand les dernières ralentissent toutes seules, ta série devient utile.",
          "Transpirer et être essoufflée, c'est autre chose. Une vidéo de 20 minutes avec des haltères de 2 kilos te fait transpirer, et elle ne te fera pas prendre beaucoup de muscle.",
        ],
      },
      {
        h: "Le matériel",
        p: [
          "Pas encore d'haltères ? Un sac à dos rempli de bouteilles d'eau te dépanne les premières semaines.",
          "Ensuite, prends une paire d'haltères réglables, et regarde d'abord d'occasion. Tu commences léger, mais choisis un modèle qui monte jusqu'à 20 kilos par main si tu peux : tes jambes sont beaucoup plus fortes que tes bras, elles en auront besoin.",
        ],
      },
      {
        h: "La maison ou la salle ?",
        p: ["Quand tu débutes, la maison te suffit largement. Au bout d'un moment tes jambes auront besoin de plus lourd, et là tu peux faire une de tes séances en salle. Et si la salle te fait peur aujourd'hui, commence dans ton salon : le jour où tu pousses la porte, tu connais déjà les mouvements."],
        link: "premiere-fois-a-la-salle-de-sport",
      },
    ],
    next: ["programme-musculation-femme-debutante", "coach-sportif-en-ligne-femme", "musculation-combien-de-temps-resultats"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  {
    slug: "coach-sportif-en-ligne-femme",
    theme: "salle",
    h1: "Un coach en ligne, ça vaut le coup ?",
    title: "Coach sportif en ligne pour femme : ça vaut le coup ?",
    description: "Ce qu'un coach fait pour toi, ce qu'il ne fera jamais à ta place, en ligne ou à la salle, et quoi lui demander avant de payer.",
    short: "Oui, si tu ne sais pas quoi faire à la salle ou si tu t'arrêtes toujours au bout de quelques semaines. Si t'as un programme et que tu le suis, garde ton argent.",
    sections: [
      {
        h: "Ce qu'il fait pour toi",
        list: [
          "Il te construit ton programme avec tes jours, ta salle et ce que t'aimes faire.",
          "Il t'explique comment manger, sans te donner un régime tout fait.",
          "Il regarde tes mouvements en vidéo et il te dit quoi changer.",
          "Il est là chaque semaine : tu lui racontes ce qui s'est passé, et il adapte la suite.",
        ],
      },
      {
        h: "Ce qu'il ne fait pas à ta place",
        p: [
          "C'est toi qui te lèves et qui viens t'entraîner. Un coach ne t'enlève pas l'effort, il t'évite de le faire au hasard.",
          "S'il te promet un résultat pour une date précise, méfie-toi. Personne ne peut le savoir d'avance.",
          "Et une douleur, un traitement ou un rapport difficile à la nourriture, ça se voit avec un médecin.",
        ],
      },
      {
        h: "En ligne ou à la salle ?",
        table: {
          head: ["Ce qui change", "En ligne", "À la salle"],
          rows: [
            ["Pendant ta séance", "Ta séance est dans ton téléphone, tu la fais seule", "Il est à côté de toi"],
            ["Tes mouvements", "Tu te filmes, il te corrige après", "Il te corrige tout de suite"],
            ["Entre 2 séances", "Tu lui écris, et vous parlez aussi de tes repas", "Ça dépend de lui, demande-lui"],
            ["Tes horaires", "Tu t'entraînes quand tu veux", "Vous prenez rendez-vous"],
          ],
        },
        after: ["Si c'est toucher une machine toute seule qui te fait peur, prends quelques séances avec un coach à la salle. Si c'est un plan et quelqu'un qui te suit toute la semaine qui te manquent, prends plutôt en ligne."],
      },
      {
        h: "Quoi lui demander avant de payer",
        list: [
          "Où il a appris, et qui il suit d'habitude.",
          "Qui te répond, lui ou quelqu'un d'autre, et en combien de temps.",
          "Ce qui se passe quand tu rates une semaine.",
          "Comment tu t'arrêtes si ça ne te va pas.",
        ],
        after: ["Regarde aussi ce qu'il publie. Si sa façon de voir les choses ne te parle pas, son coaching ne te parlera pas non plus."],
      },
      {
        h: "Quand garder ton argent",
        p: ["T'as un programme, t'y vas chaque semaine, et tu soulèves plus lourd qu'il y a 2 mois. Continue comme ça, t'as pas besoin de payer quelqu'un. Et si c'est ton budget qui bloque, un programme simple te fait déjà avancer."],
        link: "programme-musculation-femme-debutante",
      },
    ],
    audit: true,
    next: ["premiere-fois-a-la-salle-de-sport", "musculation-2-fois-par-semaine", "musculation-combien-de-temps-resultats"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  {
    slug: "musculation-combien-de-temps-resultats",
    theme: "resultats",
    h1: "En combien de temps la musculation se voit ?",
    title: "Musculation femme : en combien de temps ça se voit ?",
    description: "Compte en général 3 à 4 mois avant que ça se voie. Ce qui change en premier, ce qui change après, et quoi corriger si rien ne bouge.",
    short: "Compte en général 3 à 4 mois avant que ça se voie sur ton physique. Les poids que tu soulèves montent bien avant, dès les premières semaines.",
    sections: [
      {
        h: "Les 3 premières semaines",
        p: [
          "Si tes cuisses te paraissent plus grosses, c'est sûrement en grande partie du gonflement. Ton muscle a pas l'habitude et il se répare. Ça s'en va, et le vrai muscle vient après.",
          "Une seule jambe qui gonfle et qui fait mal, c'est autre chose : appelle un médecin le jour même, et le 15 si tu manques de souffle en plus.",
        ],
      },
      {
        h: "Le premier mois et le deuxième",
        p: ["Ce qui bouge en premier, c'est ce que t'arrives à soulever. Tu mets 20 kilos à la machine, 2 semaines après tu mets 25. T'as pas encore pris beaucoup de muscle : tu apprends le geste, comme quand t'as appris à faire du vélo. C'est pour ça qu'il faut noter tes poids, tu vas avoir besoin de cette preuve."],
      },
      {
        h: "Vers 3 à 4 mois",
        p: ["Là, ça commence à se voir, et souvent quelqu'un d'autre le remarque avant toi. Toi tu te regardes tous les jours, et d'un jour à l'autre y'a rien qui change."],
      },
      {
        h: "Pour le voir, prends une photo aujourd'hui",
        steps: [
          "Prends-toi de face, de côté et de dos, le matin.",
          "Envoie-toi la photo par mail, programmée dans 3 mois, et efface-la de ton téléphone.",
          "Dans 3 mois, refais la même photo, au même endroit et avec la même lumière, et compare.",
        ],
        after: ["Si te prendre en photo te fait du mal, fais pareil avec un jean que tu ranges au fond du placard."],
      },
      {
        h: "4 mois et rien ne change ?",
        list: [
          "Est-ce que tu gardes les mêmes exercices ? Si tu changes à chaque vidéo que tu vois, tu peux pas savoir si tu progresses. Garde 4 ou 5 exercices pendant 2 mois.",
          `Est-ce que tu finis tes séries en pouvant en faire encore 8 ? Monte le poids jusqu'à ce qu'il t'en reste ${rir.min} ou ${rir.max}.`,
          "Est-ce que tu dors et est-ce que tu manges assez ? Avec de mauvaises nuits et peu de protéines, t'auras des résultats, mais moins.",
        ],
        link: "combien-de-proteines-femme",
      },
    ],
    next: ["aucun-resultat-musculation", "poids-qui-ne-bouge-pas", "perdre-du-gras-et-prendre-du-muscle"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  {
    slug: "perdre-du-gras-et-prendre-du-muscle",
    theme: "resultats",
    h1: "Perdre du gras et prendre du muscle en même temps",
    title: "Perdre du gras et prendre du muscle en même temps (femme)",
    description: "C'est possible quand tu débutes. Comment manger, comment t'entraîner, et comment savoir que ça marche quand ton poids ne bouge pas.",
    short: "Oui, c'est possible, surtout si tu débutes et que t'as du gras à perdre. Ton poids bougera peut-être très peu, mais ton physique va changer.",
    sections: [
      {
        h: "Pour qui ça marche",
        p: [
          "Ça marche le mieux chez quelqu'un qui n'a jamais fait de muscu. Avec les mois ça ralentit, et à ce moment-là tu choisis une direction : perdre du gras, ou prendre du muscle.",
          "Si t'es déjà mince, ne mange pas moins. Si t'es enceinte, ou si manger c'est déjà compliqué pour toi, vois ça avec un médecin.",
        ],
      },
      {
        h: "Dans ton assiette",
        p: [
          "Mange un petit peu moins que ce que tu dépenses, un écart que tu sens à peine. Le plus simple : garde tes 3 repas et enlève une seule chose qui ne te manquera pas, ce que tu grignotes devant la télé ou la 2e cuillère d'huile. Si tu coupes trop, tu manques d'énergie à la salle, tu récupères mal, et ton muscle part avec le gras.",
          `Mets une source de protéines à chaque repas. Si tu pèses ${KG} kilos, ça fait entre ${protLow} et ${protHigh} g dans la journée. Garde du riz, des pâtes ou du pain, surtout autour de ta séance. Et garde tes restos.`,
        ],
        link: "combien-de-proteines-femme",
      },
      {
        h: "À la salle",
        p: ["L'erreur, c'est de passer à des poids très légers et des séries très longues pour « sécher ». Ton muscle reste parce qu'il en a besoin. Si tu lui enlèves les séries dures au moment où tu manges un peu moins, il n'a plus aucune raison de rester. Entraîne-toi exactement comme quelqu'un qui veut prendre du muscle."],
      },
      {
        h: "Le reste de la journée",
        p: [`2 heures de salle par semaine, ça ne compense pas des journées entières assise. Marche un peu plus : regarde combien de pas tu fais aujourd'hui et ajoute ${fr(HABIT_RULES.stepsRampPer2Weeks)} pas toutes les 2 semaines, jusqu'à ${fr(HABIT_RULES.stepsTarget)} environ. Compte sur la semaine, pas sur la journée.`],
      },
      {
        h: "Comment savoir que ça marche",
        list: [
          "Tes photos, une fois par mois, au même endroit et avec la même lumière.",
          "Ton tour de taille et ton tour de hanches.",
          "Tes poids à la salle : plus de répétitions qu'il y a un mois, avec la même charge et le même geste.",
        ],
        link: "poids-qui-ne-bouge-pas",
      },
      {
        h: "Est-ce que la graisse se transforme en muscle ?",
        p: ["Non, ce sont 2 choses différentes, l'une ne devient jamais l'autre. Tu perds du gras d'un côté et tu construis du muscle de l'autre. Quand les 2 se font en même temps, on a l'impression que l'un s'est transformé."],
      },
    ],
    next: ["poids-qui-ne-bouge-pas", "programme-musculation-femme-debutante", "perdre-du-ventre-femme"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  {
    slug: "poids-qui-ne-bouge-pas",
    theme: "resultats",
    h1: "Mon poids ne bouge pas : c'est du muscle ou du gras ?",
    title: "Mon poids ne bouge pas : comment savoir si c'est du muscle",
    description: "Prends ton tour de taille avant de changer quoi que ce soit. Les 3 choses à regarder, et ce qui peut bloquer quand tu manges sain.",
    short: "Regarde ton tour de taille. S'il descend pendant plusieurs semaines alors que ton poids reste pareil, tu perds sûrement du gras en prenant du muscle : ne change rien.",
    sections: [
      {
        h: "Les 3 choses à regarder",
        list: [
          "Ton tour de taille, toutes les 2 semaines, le matin avant de manger : debout, le mètre au niveau du nombril, sans serrer, après avoir soufflé. Compare sur un mois, jamais sur 3 jours.",
          "Une photo par mois, au même endroit et avec la même lumière.",
          "Tes poids à la salle. S'ils montent, ton muscle travaille.",
        ],
      },
      {
        h: "T'as pris un kilo en une nuit",
        p: ["C'est presque sûrement pas du gras. C'est de l'eau, du sel, tes règles qui arrivent, ou le repas d'hier encore dans ton ventre. Si tu te pèses, prends la moyenne de ta semaine, jamais le chiffre d'un matin."],
      },
      {
        h: "Ton tour de taille ne bouge pas non plus",
        p: [
          "Si tu veux perdre du gras et que rien ne change depuis plusieurs semaines, regarde d'abord les aliments sains dont on ne se méfie pas. Une bonne poignée d'amandes, c'est déjà plus d'énergie qu'une canette de soda, et ça se mange sans y penser.",
          "Les 4 qui passent inaperçus : l'huile versée à la bouteille, les amandes et les graines, l'avocat, le beurre de cacahuète. Ils sont très bons pour toi, garde-les. Mets juste ta portion dans un bol et range le paquet.",
        ],
        after: ["Si ta liste d'aliments interdits s'allonge tous les mois, si une part de gâteau te gâche ton week-end, ou si tu n'arrives plus à t'arrêter quand tu manges, ne pèse rien du tout. Parles-en à ton médecin, ça n'a rien à voir avec ta volonté."],
      },
      {
        h: "Est-ce que tu dois continuer à te peser ?",
        p: ["Seulement si ça ne te fait rien. Si le chiffre du matin décide de ta journée, range le pèse-personne un moment. Un mètre de couture, une photo et tes vêtements suffisent pour savoir si tu avances."],
      },
    ],
    next: ["perdre-du-gras-et-prendre-du-muscle", "musculation-combien-de-temps-resultats", "combien-de-proteines-femme"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  {
    slug: "perdre-du-ventre-femme",
    theme: "resultats",
    h1: "Perdre du ventre : ce qui marche vraiment",
    title: "Perdre du ventre quand on est une femme : ce qui marche",
    description: "On ne choisit pas où le gras part, et les abdos n'y changent rien. Ce que tu peux faire à table et à la salle pour que ton ventre suive.",
    short: "Tu ne peux pas choisir où ton gras part. Les abdos musclent ton ventre, ils n'enlèvent pas le gras qui est devant. Il part de partout, et ton ventre finit par suivre.",
    sections: [
      {
        h: "Pourquoi les abdos n'enlèvent pas le ventre",
        p: ["Quand tu fais des abdos, le muscle travaille, mais l'énergie vient de tout ton corps, pas du gras posé dessus. L'ordre dans lequel le gras s'en va dépend de toi. Chez beaucoup de femmes le ventre n'est pas le premier à changer, et ça ne veut pas dire que tu fais mal les choses.", "Si t'as accouché il y a peu, vois d'abord ta sage-femme ou un kiné avant de faire des abdos."],
      },
      {
        h: "Ce qui fait partir le gras",
        list: [
          "Manger un petit peu moins que ce que tu dépenses, sans supprimer le pain ni les pâtes.",
          "Une source de protéines et des légumes à chaque repas, pour avoir moins faim.",
          `La muscu ${start} ou ${TRAINING_RULES.frequencyPerMuscle.max} fois par semaine, pour garder ton muscle pendant que le gras part.`,
          "Marcher un peu plus tous les jours.",
          "Dormir. Quand tu dors peu, tu as faim plus souvent, et tu risques de garder moins bien ton muscle.",
        ],
      },
      {
        h: "Au bout de combien de temps",
        p: ["Compte en mois, pas en semaines. Prends ton tour de taille toutes les 2 semaines : il bouge souvent avant que tu le voies dans le miroir."],
        link: "poids-qui-ne-bouge-pas",
      },
      {
        h: "Muscu ou cardio ?",
        p: ["C'est surtout ce que tu manges qui fait baisser le gras. La muscu garde ton muscle, et c'est lui qui donne la forme. Le cardio est très bon pour ton cœur, alors garde celui que tu fais avec plaisir."],
      },
      {
        h: "Ton ventre est plat le matin et gonflé le soir",
        p: ["C'est pas du gras, le gras n'apparaît pas en une journée. Tu as mangé et bu, et tu digères. Si ça te fait mal, ou si ton ventre reste gonflé tout le temps, va voir ton médecin."],
      },
      {
        h: "Les ceintures, les thés et les brûleurs de graisse",
        p: ["Garde ton argent. Une ceinture te fait transpirer : tu perds de l'eau, et elle revient dès que tu bois. Dans les brûleurs, y'a souvent de la caféine, et parfois des plantes qui peuvent abîmer ton foie, comme le garcinia. N'en prends pas."],
      },
    ],
    next: ["perdre-du-gras-et-prendre-du-muscle", "poids-qui-ne-bouge-pas", "programme-musculation-femme-debutante"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  {
    slug: "devenir-trop-musclee",
    theme: "resultats",
    h1: "Est-ce que je vais devenir trop musclée ?",
    title: "Musculation femme : est-ce que je vais être trop musclée ?",
    description: "Non, et voilà pourquoi. Ce qui change en 3 mois de muscu, pourquoi tes cuisses gonflent au début, et quoi faire quand ton physique te plaît.",
    short: "Non. Prendre du muscle est très lent, même pour celles qui s'entraînent très dur. Tu le verrais venir des mois à l'avance.",
    sections: [
      {
        h: "Ce qui change en 3 mois",
        p: [
          "Des chercheurs ont suivi 49 étudiantes qui faisaient de la muscu 2 fois par semaine pendant 12 semaines. En moyenne, leur poids a monté de 500 grammes à peine. Elles étaient plus fortes, et la plupart se trouvaient mieux dans leur physique qu'au début.",
          "Les femmes très musclées que t'as en tête s'entraînent très dur depuis des années, et elles mangent pour ça.",
        ],
      },
      {
        h: "Mes cuisses ont gonflé",
        p: ["C'est du gonflement pour une grande partie, et ça s'en va tout seul en quelques semaines."],
        link: "musculation-combien-de-temps-resultats",
      },
      {
        h: "Faire des séries longues pour s'affiner",
        p: ["Ça n'existe pas. Un muscle prend du volume ou il en perd, il ne s'affine pas. Ce qui t'affine, c'est de perdre du gras. Garde des séries où les dernières répétitions sont dures, qu'il y en ait 8 ou 20."],
      },
      {
        h: "Le jour où ton physique te plaît",
        p: ["Tu arrêtes de monter tes poids et tu continues avec les mêmes. Tu gardes ce que t'as construit, sans prendre plus de volume. Et si une partie te plaît déjà comme elle est, tu fais moins de séries dessus."],
      },
      {
        h: "« Tu vas finir comme un mec »",
        p: ["Tu réponds : « En 2 séances par semaine, ça risque pas d'arriver », et tu passes à autre chose. T'as rien à justifier."],
      },
    ],
    next: ["musculation-combien-de-temps-resultats", "programme-musculation-femme-debutante", "premiere-fois-a-la-salle-de-sport"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  {
    slug: "combien-de-proteines-femme",
    theme: "manger",
    h1: "Combien de protéines par jour pour une femme qui fait de la muscu ?",
    title: "Protéines par jour pour une femme qui fait de la muscu",
    description: `Entre ${fr(prot.min)} et ${fr(prot.max)} g par kilo de ton poids. Ce que ça donne dans une vraie journée, sans whey et sans tout peser.`,
    short: `Entre ${fr(prot.min)} et ${fr(prot.max)} g par kilo de ton poids. Si tu pèses ${KG} kilos, ça fait entre ${protLow} et ${protHigh} g dans la journée.`,
    sections: [
      {
        h: "Selon ton poids",
        table: {
          head: ["Ton poids", "Protéines par jour"],
          rows: [50, 60, 70, 80].map((kg) => [`${kg} kilos`, `${Math.round(prot.min * kg)} à ${Math.round(prot.max * kg)} g`]),
        },
        after: ["Si t'as beaucoup de poids à perdre, ne multiplie pas par ton poids entier, tu tomberais sur un chiffre que personne ne mange. L'appli le calcule avec ta taille."],
      },
      {
        h: "À quoi ça ressemble dans une journée",
        table: {
          head: ["Repas", "Ce que tu manges", "Protéines"],
          rows: [
            ["Matin", "250 g de skyr et un fruit", "25 g"],
            ["Midi", "Une boîte de thon, du riz, des légumes", "25 g"],
            ["Goûter", "2 œufs durs", "12 g"],
            ["Soir", "130 g de poulet cuit, des pâtes, des légumes", "40 g"],
          ],
        },
        after: ["T'es déjà à plus de 100 g, sans compter ce qu'il y a dans ton pain, ton riz et tes pâtes."],
      },
      {
        h: "Le plus simple, sans compter",
        p: ["Mets une source de protéines à chaque repas : viande, poisson, œufs, skyr, fromage blanc, tofu, lentilles ou pois chiches. Si tu fais ça matin, midi, goûter et soir, t'es tout près de la bonne zone. Sans viande ni poisson, mets du tofu, du skyr ou des œufs, et des lentilles en plus."],
      },
      {
        h: "Pourquoi autant",
        p: ["C'est avec elles que ton muscle se construit après la séance, et c'est ce qui le garde quand tu perds du gras."],
      },
      {
        h: "Est-ce qu'il te faut de la whey ?",
        p: ["Non. C'est de la protéine de lait en poudre, et une dose t'en donne à peu près autant que 80 g de poulet cuit. C'est pratique les jours où t'as pas le temps de manger. Si t'aimes pas le goût, laisse tomber."],
        link: "creatine-femme",
      },
      {
        h: "Dans quel cas demander à ton médecin",
        p: ["Si t'as une maladie des reins, si t'es enceinte, ou si compter ce que tu manges te stresse déjà. Dans ces cas-là, ces chiffres ne sont pas pour toi."],
      },
    ],
    next: ["creatine-femme", "perdre-du-gras-et-prendre-du-muscle", "poids-qui-ne-bouge-pas"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  {
    slug: "creatine-femme",
    theme: "manger",
    h1: "La créatine quand t'es une femme",
    title: "Créatine pour une femme : est-ce que ça sert vraiment ?",
    description: `Ce que la créatine change vraiment, combien en prendre, et pourquoi ton poids peut monter la première semaine.`,
    short: `Elle aide un peu, surtout pour la force, et tu n'en as pas besoin pour débuter. Si tu veux essayer : ${creatine.min} à ${creatine.max} g par jour, à n'importe quelle heure.`,
    sections: [
      {
        h: "Ce qu'elle fait vraiment",
        p: [
          "C'est un des compléments les plus étudiés. Elle t'aide à faire un peu plus de répétitions, et avec les mois ça compte. Mais on la surestime beaucoup.",
          "Dans une étude, 63 personnes ont suivi le même programme pendant 12 semaines, et la moitié prenait de la créatine. Une fois la première semaine passée, les 2 groupes ont pris à peu près autant de muscle. D'autres études trouvent un petit plus.",
        ],
      },
      {
        h: "Est-ce qu'elle fait grossir ?",
        p: ["Elle ne fait pas prendre de gras. Ton poids peut monter un peu la première semaine, parce que ton corps garde plus d'eau. C'est pas du gras, et ça veut pas dire que ça marche mal."],
      },
      {
        h: "Est-ce qu'elle fait tomber les cheveux ?",
        p: ["Rien de solide ne le montre. Des chercheurs ont compté les cheveux de 38 hommes pendant 12 semaines, avec et sans créatine : aucune différence. Cette étude-là n'a regardé que des hommes."],
      },
      {
        h: "Comment la prendre",
        list: [
          "De la créatine monohydrate, la plus simple du rayon.",
          `${creatine.min} à ${creatine.max} g par jour, avec ou sans repas, même les jours sans séance.`,
          "Pas besoin d'en prendre beaucoup la première semaine.",
        ],
        after: ["Si t'as une maladie des reins, un traitement, ou si t'es enceinte ou que tu allaites, demande d'abord à ton médecin."],
      },
      {
        h: "Et les autres compléments ?",
        list: [
          "La poudre à boire avant la séance : c'est surtout de la caféine. Un café fait l'affaire, et le soir tu vas mal dormir.",
          "Les brûleurs de graisse : n'en prends pas, certains peuvent abîmer ton foie.",
          "Le collagène : quelques essais encourageants sur les tendons, pas assez pour en acheter quand t'as mal nulle part.",
        ],
      },
      {
        h: "Par quoi commencer",
        p: [`N'achète rien pendant 3 mois. Va à la salle ${start} fois par semaine, note tes poids, mets des protéines à chaque repas et couche-toi un peu plus tôt quand tu peux. Au début, presque tout ce que tu vas gagner vient de là.`],
        link: "programme-musculation-femme-debutante",
      },
    ],
    next: ["combien-de-proteines-femme", "programme-musculation-femme-debutante", "musculation-combien-de-temps-resultats"],
    published: "2026-12-26",
    updated: "2026-12-26",
  },
  // Pour tous ceux qui vont déjà à la salle (29/12/2026) : les 3 objections qui
  // reviennent le plus dans les transcriptions et que le site ne traitait pas.
  // « Ça marche pas » (30/12/2026) : avant de changer de méthode, on regarde ensemble ce qui a été fait.
  {
    slug: "aucun-resultat-musculation",
    theme: "resultats",
    h1: "Je vais à la salle et je ne vois aucun résultat",
    title: "Aucun résultat en musculation : quoi regarder d'abord",
    description: "Tu vas à la salle, tu fais des efforts, et ton corps ne change pas. Quoi vérifier avant de changer de programme, et par où recommencer.",
    short: "Avant de tout changer, regarde ton dernier mois : tes séances, tes poids, ce que tu manges. Souvent, ce qui bloque se voit là, et une seule chose suffit pour repartir.",
    sections: [
      {
        h: "Ouvre ce que t'as noté",
        p: [
          "Quand on dit « j'ai tout fait », on se souvient surtout des semaines où on y est allé. C'est normal, tout le monde fait ça. Alors prends ton téléphone et compte tes séances des 4 dernières semaines. T'en avais prévu combien, et t'en as fait combien ?",
          "Si t'as rien noté, tu peux pas répondre, et c'est par là que tu commences. Pendant un mois, tu notes le poids et les répétitions de chaque série. Ça prend 5 secondes, pendant ton repos.",
        ],
      },
      {
        h: "Ensuite, regarde dans lequel de ces 3 cas t'es",
        table: {
          head: ["Ce que tu vois", "Ce que tu fais"],
          rows: [
            ["Il manque des séances", `Prévois-en moins. ${start} séances que tu fais vraiment valent mieux que 4 dans l'agenda.`],
            ["Les séances y sont, et tes poids montent", "Garde ton programme. Ton corps avance déjà, il met plus de temps à le montrer."],
            ["Les séances y sont, et tes poids bougent pas", `Regarde la fin de tes séries : arrête-toi quand il te reste ${rir.min} ou ${rir.max} répétitions à faire, pas 6.`],
          ],
        },
        link: "stagner-en-musculation",
      },
      {
        h: "Depuis quand tu t'y tiens ?",
        p: [
          "Sur ton physique, compte 3 à 4 mois de séances régulières. Si ça fait 5 semaines, t'as rien raté, t'es juste au début. Et si t'as changé de programme 3 fois depuis la rentrée, tu peux comparer à rien : garde le même 2 mois.",
          "Prends une photo aujourd'hui, même si t'as pas envie, et range-la. Tu te vois tous les jours, donc tu remarques rien. Dans 2 mois, tu en refais une au même endroit, avec la même lumière, et tu compares.",
        ],
        link: "musculation-combien-de-temps-resultats",
      },
      {
        h: "Et dans ton assiette",
        p: [
          "Ton prochain repas, regarde où sont les protéines : des œufs, du poulet, du poisson, du tofu, des lentilles. Si tu les cherches longtemps, commence par en mettre une source à chaque repas, et garde le reste comme c'est.",
          "Si manger te fait peur, ou que t'y penses toute la journée, laisse ça de côté et parles-en à ton médecin. Ça passe avant la salle.",
        ],
      },
      {
        h: "Change une seule chose, et regarde",
        p: ["Choisis ce qui manque le plus, une seule chose, et tiens-la un mois. Si tu changes ton programme, tes repas et tes horaires le même jour, tu sauras jamais ce qui a marché. Et si une douleur part pas, tu arrêtes l'exercice et tu vas voir un médecin ou un kiné."],
      },
    ],
    next: ["stagner-en-musculation", "musculation-2-fois-par-semaine", "seance-de-30-minutes"],
    published: "2026-12-30",
    updated: "2026-12-30",
  },
  {
    slug: "stagner-en-musculation",
    theme: "resultats",
    h1: "Je stagne en musculation, je fais quoi ?",
    title: "Je stagne en musculation : quoi changer, et dans quel ordre",
    description: "Tu mets le même poids depuis des semaines. Comment savoir si tu stagnes vraiment, quoi regarder en premier, et la seule chose à changer.",
    short: `Regarde d'abord ton sommeil et ce que tu manges. Si un exercice n'a pas bougé depuis ${stuck} séances, change une seule chose dessus, et garde tout le reste.`,
    sections: [
      {
        h: "Est-ce que tu stagnes vraiment ?",
        p: [
          "Si tu notes rien, tu peux pas le savoir. Beaucoup de gens pensent qu'ils stagnent alors qu'ils ont pris 2 répétitions en un mois, et d'autres mettent le même poids depuis l'été sans s'en rendre compte.",
          "Donc à ta prochaine séance, tu notes le poids et les répétitions de chaque série. Une séance moins bonne, ça veut rien dire : t'as mal dormi, t'as sauté un repas, ça arrive à tout le monde.",
          `Par contre, ${stuck} séances de suite sans une seule répétition en plus sur le même exercice, là tu stagnes.`,
        ],
      },
      {
        h: "Ce que tu regardes avant de toucher à ton programme",
        list: [
          `Ton sommeil : si tu dors moins de ${HABIT_RULES.sleepHoursMin} heures depuis des semaines, commence par là.`,
          "Ce que tu manges : si t'es en train de perdre du gras, c'est normal que tes poids montent moins vite. Garder les mêmes, c'est déjà bien.",
          `Ton repos entre les séries : avec une minute, ta 2e série est déjà moins bonne. Prends au moins ${rest} minutes.`,
          `La fin de tes séries : si tu t'arrêtes alors que t'aurais pu en faire encore 6, ton muscle a pas de raison de changer. Arrête-toi quand il t'en reste ${rir.min} ou ${rir.max}.`,
        ],
      },
      {
        h: "Ensuite, tu changes une seule chose",
        steps: [
          "Le nombre de répétitions : t'étais entre 8 et 12, tu mets un peu moins lourd et tu passes entre 12 et 15.",
          "Ou l'exercice : tu prends une autre machine qui travaille le même muscle, par exemple le tirage horizontal à la place du tirage vertical.",
          `Tu gardes ça ${stuck} séances, tu notes, et tu regardes.`,
        ],
        after: ["Si tu changes tout en même temps, ça va peut-être marcher, mais tu sauras jamais pourquoi. Et la prochaine fois que tu stagnes, tu sauras pas quoi faire non plus."],
      },
      {
        h: "Pourquoi rajouter des exercices ne règle pas le problème",
        p: [
          `C'est le premier réflexe : ça bouge pas, donc j'en rajoute. Mais au-delà de ${perSession.min} à ${perSession.max} séries sur le même muscle dans une séance, tu te fatigues plus vite que tu progresses.`,
          "Souvent, c'est même l'inverse qu'il faut faire : enlever 2 exercices, et faire les autres à fond, avec un vrai repos.",
        ],
        link: "musculation-2-fois-par-semaine",
      },
      {
        h: "Quand demander de l'aide",
        p: ["Si t'as une douleur qui part pas sur cet exercice, tu l'arrêtes et tu vas voir un médecin ou un kiné. Et si t'as tout regardé, que tu notes depuis 2 mois et que rien ne bouge, montre tes notes à quelqu'un dont c'est le métier. De l'extérieur, ça se voit souvent en 5 minutes."],
        link: "coach-sportif-en-ligne-femme",
      },
    ],
    next: ["musculation-combien-de-temps-resultats", "seance-de-30-minutes", "programme-de-quelqu-un-d-autre"],
    published: "2026-12-29",
    updated: "2026-12-29",
  },
  {
    slug: "seance-de-30-minutes",
    theme: "salle",
    h1: "Une séance de 30 minutes, ça vaut le coup ?",
    title: "Séance de musculation de 30 minutes : est-ce que ça suffit ?",
    description: "Oui, à condition de garder les bons exercices. Quoi faire en 30 minutes, quoi enlever, et pourquoi il ne faut rien rattraper le lendemain.",
    short: "Oui. Fais les 2 premiers exercices de ta séance, avec ton repos normal, et rentre chez toi. Le reste peut attendre la prochaine fois.",
    sections: [
      {
        h: "Ce qui rentre vraiment en 30 minutes",
        p: [
          `Une série, avec ${rest} minutes de repos derrière, ça prend environ 4 minutes. En 30 minutes, avec l'échauffement, tu peux donc faire 5 ou 6 vraies séries. C'est 2 exercices.`,
          "Ça paraît rien. Mais ton programme commence par ce qui compte le plus pour toi, donc avec ces 2 exercices, t'as fait la partie la plus importante de ta séance.",
        ],
      },
      {
        h: "La séance, minute par minute",
        table: {
          head: ["Quoi", "Combien de temps"],
          rows: [
            ["Échauffement : une série très légère, puis une un peu plus lourde", "5 minutes"],
            ["Ton 1er exercice, 3 séries", "12 minutes"],
            ["Ton 2e exercice, 3 séries", "12 minutes"],
          ],
        },
        after: ["Et tu notes tes poids pendant ton repos, comme d'habitude."],
      },
      {
        h: "Ce que t'enlèves, et ce que tu gardes",
        list: [
          "Tu enlèves les exercices de la fin de ta séance. Une fois, ça change rien.",
          "Tu gardes tes temps de repos. Si tu les coupes pour tout faire rentrer, tu fais 4 exercices à moitié.",
          "Tu gardes l'échauffement, même court.",
        ],
      },
      {
        h: "Est-ce qu'il faut rattraper le reste ?",
        p: ["Non. Tu fais la séance d'après normalement. Mettre 2 séances en une, ça te fait surtout 2 heures à la salle et 3 jours de courbatures."],
      },
      {
        h: "Et si t'as jamais plus de 30 minutes ?",
        p: [
          "Alors c'est ton programme qu'il faut changer, pas ta semaine. Fais 3 séances de 30 minutes, avec 2 exercices à chaque fois et des muscles différents. Dans la semaine, ça te fait autant de séries que 2 séances de 45 minutes.",
          "Un programme qui rentre dans ta vie, tu le fais encore dans 6 mois. Celui qui demande une heure et demie, tu le lâches à la première grosse semaine au boulot.",
        ],
        link: "musculation-2-fois-par-semaine",
      },
    ],
    next: ["musculation-2-fois-par-semaine", "stagner-en-musculation", "premiere-fois-a-la-salle-de-sport"],
    published: "2026-12-29",
    updated: "2026-12-29",
  },
  {
    slug: "programme-de-quelqu-un-d-autre",
    theme: "salle",
    h1: "Je peux faire le programme de quelqu'un d'autre ?",
    title: "Copier le programme de quelqu'un : ce qu'il faut changer",
    description: "Tu as enregistré le programme d'un influenceur ou d'un ami. 4 choses à vérifier avant de le faire, et comment en faire le tien.",
    short: "Oui, si tu peux le tenir. Regarde combien de jours il demande, combien de temps dure la séance, et si ta salle a les machines. Ensuite, enlève ce que tu ne peux pas faire.",
    sections: [
      {
        h: "Pourquoi ça marche sur lui et pas sur toi",
        p: [
          "La personne que tu suis s'entraîne peut-être depuis 10 ans, 5 fois par semaine, dans une salle où y'a tout. Elle dort, elle mange pour ça, et des fois c'est son métier.",
          "Son programme est pas mauvais. Il est fait pour sa vie, et toi t'as la tienne. Quand t'arrives pas à le suivre, tu crois que c'est toi le problème, alors que t'as juste pris un programme trop gros pour ta semaine.",
        ],
      },
      {
        h: "4 choses à regarder avant de commencer",
        steps: [
          "Combien de jours ? Regarde tes 4 dernières semaines, pas celle dont tu rêves. Si t'y vas 2 fois par semaine, il te faut un programme de 2 jours.",
          "Combien de temps ? Compte 4 minutes par série, repos compris. 20 séries, ça fait déjà 1 heure 20.",
          "Est-ce que ta salle a les machines ? Si y'en a la moitié que tu connais pas, tu vas passer ta séance à chercher.",
          "Est-ce qu'un exercice te fait mal ? Tu l'enlèves tout de suite, et si la douleur reste, tu vas voir un médecin ou un kiné.",
        ],
      },
      {
        h: "Comment en faire le tien",
        list: [
          "Garde un ou 2 exercices par muscle, ceux que tu peux faire dans ta salle.",
          "Mets en premier le muscle que tu veux le plus développer.",
          `Si t'as moins de jours que lui, mets tout le corps dans chaque séance, ${start} fois par semaine.`,
          "Enlève les techniques compliquées de la fin. T'en as pas besoin pour progresser.",
        ],
        link: "programme-musculation-femme-debutante",
      },
      {
        h: "Et après, tu le gardes",
        p: [
          "Le vrai problème, c'est souvent d'en avoir 12 enregistrés et d'en changer toutes les 2 semaines. Chaque fois, tu réapprends des gestes, tu notes de nouveaux poids, et tu peux comparer à rien.",
          "Prends-en un, même moyen. Note tes poids, garde-le au moins 2 mois, et change un exercice seulement s'il te fait mal, s'il bloque ou s'il t'ennuie. Au bout de 2 mois, c'est plus le sien, c'est le tien.",
        ],
        link: "stagner-en-musculation",
      },
    ],
    next: ["programme-musculation-femme-debutante", "seance-de-30-minutes", "stagner-en-musculation"],
    published: "2026-12-29",
    updated: "2026-12-29",
  },
];

export const answerPage = (slug: string) => ANSWER_PAGES.find((x) => x.slug === slug);

/** Questions de l'appli qui ont déjà leur page : la liste ne les répète pas. */
export const QUESTIONS_WITH_PAGE = new Set([
  "trop-musclee", "combien-seances", "quand-ca-se-voit", "ventre", "quel-poids", "quand-monter", "series-longues", "muscu-ou-cardio",
  "proteines", "kilo-pris", "poids-bouge-pas", "se-peser", "regard", "creatine", "whey", "bruleurs",
  "rien-ne-change", "stagne", "plus-exercices", "peu-de-temps", "programme-des-autres",
]);

/** Nombre de mots lus sur la page. */
export function answerWords(x: AnswerPage): number {
  const parts = [x.short, ...x.sections.flatMap((s) => [s.h, ...(s.p ?? []), ...(s.steps ?? []), ...(s.list ?? []), ...(s.after ?? []), ...(s.table?.rows.flat() ?? [])])];
  return parts.join(" ").split(/\s+/).length;
}
