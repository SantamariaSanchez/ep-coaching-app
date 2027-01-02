import { HABIT_RULES, NUTRITION_RULES, PROGRESSION_RULES, SUPPLEMENT_RULES, TRAINING_RULES } from "@/lib/coaching-knowledge";
import { frNumber } from "./fr-number";

// « Réponses » (24/12/2026) : les questions que se posent les gens qui vont à la
// salle, avec une réponse qu'on comprend en 10 secondes. Remplace, côté membre,
// la bibliothèque d'études (554 titres en anglais, sans résumé lisible).
//
// - La réponse courte d'abord (« Non. », « Oui. »), puis quoi faire.
// - Aucune source affichée : les vérifications sont dans Notion, page « Base de
//   connaissances Mastermind », partie « Réponses de l'appli ».
// - Aucun chiffre de déficit ni de vitesse de perte : la page est lue par tout le
//   monde, y compris par quelqu'un qui a une relation difficile à la nourriture.
// - Une douleur, un traitement, une grossesse : on envoie vers un médecin.

export type QuestionTheme = "salle" | "manger" | "poids" | "tete" | "complements" | "forme";

export interface MemberQuestion {
  id: string;
  theme: QuestionTheme;
  q: string;
  /** Un ou deux mots qui répondent tout de suite. */
  short: string;
  a: string;
  /** Écran de l'appli où elle peut le faire, sous /dashboard/client/. */
  link?: { path: string; label: string };
  /** Question de femme : un homme ne la voit pas. */
  her?: true;
  /** Ce qui change pour un homme. */
  him?: { q?: string; a?: string };
}

export const QUESTION_THEMES: { id: QuestionTheme; label: string }[] = [
  { id: "salle", label: "À la salle" },
  { id: "manger", label: "Manger" },
  { id: "poids", label: "Ton poids" },
  { id: "tete", label: "Dans ta tête" },
  { id: "complements", label: "Compléments" },
  { id: "forme", label: "Pas et sommeil" },
];

/** Réponse à une question tapée dans la recherche : question, réponse et mots voisins. */
export function questionText(x: MemberQuestion): string[] {
  return [x.q, x.short, x.a];
}

/** Perdre, compter, sauter un repas, se peser : pas à quelqu'un qui a signalé une
 * relation difficile à la nourriture, même avec une bonne réponse. */
const NOT_WHEN_QUIET = new Set(["muscu-ou-cardio", "ventre", "series-longues", "proteines", "manger-plus-muscle", "compter", "sauter-repas", "petit-dejeuner", "jeune"]);

/** Les questions de cette personne. `quiet` : relation à la nourriture signalée
 * (useQuietFood) ; celle qui oriente vers son médecin passe alors en premier. */
export function questionsFor(gender: string | null | undefined, quiet = false): MemberQuestion[] {
  const mine = gender === "Homme" ? MEMBER_QUESTIONS.filter((x) => !x.her).map((x) => ({ ...x, ...x.him })) : MEMBER_QUESTIONS;
  if (!quiet) return mine;
  const kept = mine.filter((x) => x.theme !== "poids" && !NOT_WHEN_QUIET.has(x.id));
  return [...kept.filter((x) => x.id === "culpabilite"), ...kept.filter((x) => x.id !== "culpabilite")];
}

const fr = (n: number) => frNumber(n);
const minutes = (s: number) => Math.round(s / 60);
const prot = NUTRITION_RULES.proteinGPerKg;
const rir = TRAINING_RULES.rirBeginner;
const rest = TRAINING_RULES.restSeconds;
const reps = TRAINING_RULES.repRangeViable;
const perSession = TRAINING_RULES.sessionHardSetsPerMuscle;
const EXAMPLE_KG = 60;

export const MEMBER_QUESTIONS: MemberQuestion[] = [
  // ── À la salle ──
  {
    id: "trop-musclee", her: true, theme: "salle", q: "Je vais devenir trop musclée ?", short: "Non.",
    a: "Prendre du muscle est lent, même pour celles qui s'entraînent très dur et qui mangent pour ça. Tu le verras venir des mois à l'avance. Et le jour où une partie de toi te plaît comme elle est, tu fais moins de séries dessus.",
  },
  {
    id: "combien-seances", theme: "salle", q: "Combien de séances par semaine ?", short: `${TRAINING_RULES.frequencyPerMuscle.start} pour commencer.`,
    a: `Avec ${TRAINING_RULES.frequencyPerMuscle.start} séances qui font travailler tout le corps, tu progresses déjà. Une 3e si tu aimes ça et que tu récupères bien. Le bon nombre, c'est celui que tu fais encore dans 3 mois.`,
    link: { path: "program", label: "Voir mon programme" },
  },
  {
    id: "quand-ca-se-voit", theme: "salle", q: "En combien de temps ça se voit ?", short: "Compte 3 à 4 mois.",
    a: "Tu mets plus lourd dès les premières semaines, et tu te sens mieux dans la salle. Sur ton physique, laisse-toi 3 à 4 mois de séances régulières. Ça change beaucoup d'une personne à l'autre, alors compare-toi à ta photo du mois dernier.",
    link: { path: "photos", label: "Mes photos" },
  },
  {
    id: "quel-poids", theme: "salle", q: "Quel poids je mets quand je débute ?", short: `Celui qui te laisse ${rir.min} ou ${rir.max} répétitions.`,
    a: `À la fin de ta série, tu dois sentir que tu aurais pu en faire encore ${rir.min} ou ${rir.max}. S'il t'en restait 8, mets un peu plus lourd. Si ta technique change ou que tu donnes des coups, mets un peu moins lourd.`,
  },
  {
    id: "quand-monter", theme: "salle", q: "Quand est-ce que je monte mes poids ?", short: "Quand t'arrives en haut de ta fourchette.",
    a: "Si ton programme dit 8 à 12 et que tu fais 12 sur toutes tes séries avec une bonne technique, tu mets un peu plus lourd. Tu vas redescendre à 8 ou 9, c'est normal, et tu recommences à monter.",
  },
  {
    id: "changer-programme", theme: "salle", q: "Je change de programme tous les combien ?", short: "Tant que tu avances, tu le gardes.",
    a: "Au début d'un nouvel exercice, tu progresses vite parce que tu apprends le geste. Le muscle vient surtout après, alors reste assez longtemps pour en profiter. Change un exercice s'il te fait mal, s'il bloque alors que tu manges et que tu dors bien, ou si tu t'ennuies dessus. Un seul à la fois, et tu gardes les autres.",
    link: { path: "program", label: "Voir mon programme" },
  },
  {
    id: "geste", theme: "salle", q: "Comment je sais si je fais bien le geste ?", short: "Filme une série, de côté.",
    a: "Pose ton téléphone et regarde 3 choses : tu contrôles le poids au retour, il retombe jamais tout seul, ton dos garde la même forme du début à la fin, et ta dernière répétition va aussi loin que la première. Si ça change en cours de série, mets un peu moins lourd. Tu remettras plus lourd quand ta technique est bonne.",
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "regler-machine", theme: "salle", q: "Je sais pas régler la machine, je fais quoi ?", short: "Regarde le dessin, puis essaie léger.",
    a: "Pour pousser, les poignées arrivent à hauteur de ta poitrine. Pour tendre ou plier la jambe, ton genou est en face de l'axe qui tourne. Fais 5 répétitions très légères : si ça tire à un endroit bizarre, change le siège. Note son numéro pour la prochaine fois. Et demande à l'accueil, ils sont là pour ça.",
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    // Regarder vers le bas plie plus les hanches au squat (Donnelly 2006).
    id: "ou-regarder", theme: "salle", q: "Je regarde où pendant un exercice ?", short: "Droit devant toi, pas tes pieds.",
    a: "Au squat, un point fixe devant toi, à la hauteur de tes yeux : regarder tes pieds te penche en avant. Au hip thrust, tes genoux, jamais le plafond. Quand tu te penches avec tes haltères, le sol à 1 mètre devant toi. Sur une machine avec un dossier, pose ta tête dessus. Entre 2 séries, ton téléphone, pour noter ta charge.",
  },
  {
    id: "mains-lachent", theme: "salle", q: "Mes mains lâchent avant mon dos ?", short: "Prends des sangles de tirage.",
    a: "C'est 2 bandes en tissu, on dit aussi straps. Tu en enroules une par main autour de la barre, et elles aident tes mains à tenir. Comme ça, ta série s'arrête quand ton dos ou tes fessiers ont fini, plus quand tes doigts s'ouvrent. Tant que ta prise tient jusqu'au bout, tu n'en as pas besoin.",
  },
  {
    id: "materiel", theme: "salle", q: "Il me faut quoi comme matériel pour débuter ?", short: "Des baskets, et c'est tout.",
    a: "Une serviette et de l'eau en plus, et t'as tout ce qu'il faut. La ceinture et les gants, ça peut attendre, tu peux très bien progresser sans. Le premier truc utile, ce sera des sangles, le jour où tes mains lâchent avant ton dos.",
    him: { a: "Une serviette et de l'eau en plus, et tu es prêt. La ceinture et les gants, ça peut attendre, tu peux très bien progresser sans. Le premier truc utile, ce sera des sangles, le jour où tes mains lâchent avant ton dos." },
  },
  {
    id: "repos", theme: "salle", q: "Je me repose combien de temps entre 2 séries ?", short: `${minutes(rest.isolation.min)} à ${minutes(rest.compound.max)} minutes.`,
    a: `Le plus long, c'est pour les gros exercices comme la presse. ${minutes(rest.isolation.min)} minutes te suffisent sur une petite machine. Ça paraît long au début, mais c'est ce qui te permet de refaire une vraie série derrière.`,
  },
  {
    id: "pas-de-courbatures", theme: "salle", q: "J'ai pas de courbatures, ma séance a servi à rien ?", short: "Si, elle a servi.",
    a: "Une courbature te dit surtout que l'exercice était nouveau. Quand tu fais le même toutes les semaines, tu en as de moins en moins, et tu continues de progresser. Regarde plutôt si tu fais plus qu'il y a un mois.",
  },
  {
    id: "mal", theme: "salle", q: "J'ai mal, j'y vais quand même ?", short: "Ça dépend de la douleur.",
    a: "Un muscle raide qui se détend en bougeant : tu peux y aller, en commençant plus léger. Une douleur vive, dans une articulation, ou qui revient à chaque séance : tu arrêtes cet exercice et tu montres ça à un médecin ou à un kiné.",
  },
  // « Je suis en béquilles, qu'est-ce que je peux faire ? » (transcription, 01/01/2027).
  {
    id: "blessure", theme: "salle", q: "J'ai une blessure, j'arrête tout ?", short: "Demande ce que t'as le droit de faire.",
    a: "Pose cette question-là à ton médecin ou à ton kiné, et note la réponse : ce qui est interdit, et aussi ce qui est permis. Tant que t'as pas leur accord, tu laisses la salle. Touche « Je pars » et choisis la date qu'ils t'ont donnée. Tes charges restent notées, et tu reprendras plus léger.",
    link: { path: "parametres#notifications", label: "Choisir ma date" },
  },
  {
    id: "regles", her: true, theme: "salle", q: "Je peux m'entraîner pendant mes règles ?", short: "Oui, si t'en as envie.",
    a: "En moyenne la force change très peu pendant le cycle, et ça varie beaucoup d'une femme à l'autre. Les jours où ça va pas, tu mets moins lourd ou tu décales. Si tu as très mal tous les mois, ou si tes règles ont disparu depuis 3 mois, parles-en à ton médecin.",
  },
  {
    id: "programme-cycle", her: true, theme: "salle", q: "Il me faut un programme adapté à mon cycle ?", short: "Non.",
    a: "Rien ne prouve que ça marche mieux, et chaque femme vit son cycle autrement. Note comment tu te sens après tes séances, pendant 3 mois. Si la même semaine est dure à chaque fois, fais une série de moins cette semaine-là, et garde le reste.",
  },
  {
    id: "muscu-ou-cardio", theme: "salle", q: "Muscu ou cardio pour perdre du gras ?", short: "La muscu, et le cardio que tu aimes.",
    a: "C'est surtout ce que tu manges qui fait baisser le gras. Pendant ce temps, la muscu t'aide à garder ton muscle, et c'est lui qui donne la forme. Le cardio est très bien pour ton cœur : garde celui que tu fais avec plaisir.",
  },
  {
    id: "ventre", theme: "salle", q: "Je peux perdre juste du ventre ?", short: "Non, ça se choisit pas.",
    a: "Les abdos musclent ton ventre, mais ils n'enlèvent pas le gras qui est devant. Il part de partout, dans un ordre qui dépend de toi. Ton ventre finit par suivre, même si c'est pas lui le premier.",
  },
  {
    id: "series-longues", theme: "salle", q: "Il faut faire des séries longues pour affiner ?", short: "Non, un muscle s'affine pas.",
    a: `Il prend du volume ou il en perd, c'est tout. Ce qui t'affine, c'est de perdre du gras. De ${reps.min} à ${reps.max} répétitions, tout marche, tant que les dernières sont dures. Garde la fourchette de ton programme.`,
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "semaine-ratee", theme: "salle", q: "J'ai raté 2 semaines, j'ai tout perdu ?", short: "Non.",
    a: "2 semaines sans salle, tu perds très peu. Même après une longue pause, ça revient beaucoup plus vite que la première fois. Reprends un peu plus léger, et laisse-toi 2 ou 3 séances pour retrouver tes marques. Après 3 semaines sans un exercice, ta séance baisse la charge pour toi.",
    link: { path: "program", label: "Reprendre ma séance" },
  },
  // Les objections qui reviennent le plus dans les transcriptions (29/12/2026).
  {
    id: "premier-jour", theme: "salle", q: "C'est mon premier jour à la salle, je dis quoi ?", short: "« J'y connais rien, tu me montres ? »",
    a: "Dis-le à l'accueil dès que t'arrives : c'est leur travail, et t'as plus rien à cacher. Demande où sont les vestiaires et comment se règle ta première machine. Fais 2 ou 3 exercices légers, puis rentre chez toi. Aujourd'hui, tu viens surtout repérer les lieux.",
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "salle-pleine", theme: "salle", q: "Y'a trop de monde à la salle, je fais quoi ?", short: "Passe à l'exercice d'après.",
    a: "Tu reviendras à celui-là quand la machine sera libre, l'ordre peut changer un jour. Tu peux aussi demander à la personne combien de séries il lui reste. Et si ça se libère pas, touche « Occupée » dans ta séance : l'appli te propose un exercice qui travaille le même muscle.",
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "demander", theme: "salle", q: "J'ose pas demander un truc à quelqu'un, je dis quoi ?", short: "Une phrase courte, ça suffit.",
    a: "Pour une machine : « Il te reste combien de séries ? » Pour vous mettre à 2 dessus : « On peut tourner ? », tu fais ta série pendant que l'autre se repose. Quand c'est lourd : « Tu peux m'assurer ? », la personne reste à côté et t'aide si ça remonte pas. On te dit non ? Tu passes à l'exercice d'après, c'est tout.",
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "on-attend", theme: "salle", q: "Quelqu'un attend ma machine, je me dépêche ?", short: "Non, finis ton repos.",
    a: "T'as payé ton abonnement comme tout le monde, t'as pas à rendre ta place. Dis juste combien il te reste : « Encore 2 séries ». La personne peut aussi tourner avec toi, et faire sa série pendant que tu te reposes. Si tu coupes tes repos pour aller plus vite, tu fais moins de répétitions derrière.",
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "peu-de-temps", theme: "salle", q: "J'ai que 30 minutes, ça vaut le coup ?", short: "Oui, fais tes 2 premiers exercices.",
    a: "C'est eux qui comptent le plus, c'est pour ça qu'ils sont en premier. Échauffe-toi un peu, garde ton repos normal, et rentre chez toi. Le reste, t'as pas besoin de le rattraper le lendemain. Dans ta séance, touche « J'ai peu de temps », l'appli te dit quoi garder.",
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "noter", theme: "salle", q: "Je dois vraiment noter mes séances ?", short: "Oui, le poids et les répétitions.",
    a: "C'est comme ça que tu sais si tu progresses. La semaine d'après, tu regardes ce que t'as fait, et t'essaies de faire une répétition de plus. Sinon tu peux mettre le même poids pendant 3 mois sans t'en rendre compte. Fais-le pendant ton repos, ça prend 5 secondes.",
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "rien-ne-change", theme: "salle", q: "Je vais à la salle et rien ne change ?", short: "Ouvre ton logbook avant de tout changer.",
    a: "Regarde ton dernier mois. Il te manque des séances ? Mets-en moins, mais que tu fais vraiment. Elles y sont toutes et tes poids montent ? Alors ça avance, ton corps a juste besoin de plus de temps pour le montrer. Et si tes poids bougent pas non plus, change une seule chose à la fois.",
    link: { path: "logbook", label: "Mon logbook" },
  },
  {
    id: "stagne", theme: "salle", q: "Je stagne à la salle, je fais quoi ?", short: "Change une seule chose.",
    a: `Regarde d'abord si tu dors et si tu manges assez. Si ça fait ${PROGRESSION_RULES.stagnationSessions} séances que t'as pas gagné une répétition sur un exercice, change un seul truc : le nombre de répétitions, ton temps de repos, ou l'exercice. Si tu changes tout d'un coup, tu sauras jamais ce qui a marché.`,
    link: { path: "logbook", label: "Mes records" },
  },
  {
    id: "plus-exercices", theme: "salle", q: "Si je rajoute des exercices, ça va plus vite ?", short: "Pas forcément.",
    a: `Au-delà de ${perSession.min} à ${perSession.max} séries sur le même muscle dans une séance, tu te fatigues plus que tu progresses. Fais d'abord les tiennes à fond, avec un vrai repos. Et si tu récupères bien, rajoute une série, sur un autre jour.`,
  },
  {
    id: "programme-des-autres", theme: "salle", q: "Je peux faire le programme de quelqu'un d'autre ?", short: "Oui, si tu peux le tenir.",
    a: "Regarde 3 choses : combien de jours ça demande, si ta salle a les machines, et combien de temps dure la séance. S'il demande 5 jours et que t'en as 2, tu vas lâcher. Garde les exercices que tu peux faire, enlève les autres, et reste dessus assez longtemps pour voir si ça marche sur toi.",
    link: { path: "program", label: "Voir mon programme" },
  },
  {
    id: "moins-lourd", theme: "salle", q: "J'ai dû mettre moins lourd, je régresse ?", short: "Non, pas sur une séance.",
    a: "Une mauvaise nuit, pas assez mangé ou moins de repos que d'habitude, et ton poids normal paraît plus lourd. Tu mets moins lourd ce jour-là, tu gardes ta technique, et c'est tout. Si ça dure depuis plusieurs semaines, regarde ton sommeil et ce que tu manges.",
  },
  {
    id: "metier-physique", theme: "salle", q: "Je porte toute la journée au travail, la salle me sert à quoi ?", short: "À choisir ce que tu travailles.",
    a: "Ton métier te fait faire toujours les mêmes gestes. À la salle, tu prends ceux qu'il te fait jamais faire, tu t'assois, et tu montes un peu avec le temps. 2 séances par semaine suffisent, les jours où tu portes moins. Une douleur au travail, montre-la d'abord à un médecin ou à un kiné.",
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "vacances", theme: "salle", q: "Je pars en vacances, je fais quoi ?", short: "Tu profites.",
    a: "2 semaines sans salle, tu perds très peu. Marche si t'en as envie, et garde une séance si tu trouves une salle. Dans les réglages, touche « Je pars » : aucun rappel jusqu'à ton retour. Tu reprends un peu plus léger, et c'est tout.",
    link: { path: "parametres#notifications", label: "Dire que je pars" },
  },
  // ── Manger ──
  {
    id: "glucides", theme: "manger", q: "Le pain et les pâtes font grossir ?", short: "Pas tout seuls.",
    a: "C'est tout ce que tu manges dans la journée qui compte, pas un aliment. Et c'est eux qui te donnent de l'énergie pour pousser à la salle. Garde-les, avec une source de protéines et des légumes à côté.",
  },
  {
    id: "proteines", theme: "manger", q: "Combien de protéines par jour ?", short: `${fr(prot.min)} à ${fr(prot.max)} g par kilo de ton poids.`,
    a: `Si tu pèses ${EXAMPLE_KG} kilos, ça fait entre ${Math.round(prot.min * EXAMPLE_KG)} et ${Math.round(prot.max * EXAMPLE_KG)} g dans la journée. Le plus simple : une source de protéines à chaque repas, viande, poisson, œufs, skyr, tofu ou lentilles. Avec beaucoup de poids à perdre, il en faut moins par kilo.`,
    link: { path: "nutrition", label: "Voir ma journée" },
  },
  {
    id: "manger-plus-muscle", theme: "manger", q: "Je dois manger plus pour prendre du muscle ?", short: "Rarement, quand tu débutes.",
    a: "C'est ta séance qui construit le muscle : les mêmes exercices, et un peu plus lourd avec le temps. À côté, mange à ta faim, avec des protéines à chaque repas. Si tu es très mince ou que t'as pas d'énergie le soir, là oui, mange un peu plus.",
  },
  {
    id: "compter", theme: "manger", q: "Je dois compter mes calories ?", short: "Non, c'est pas obligé.",
    a: "Tu peux déjà beaucoup avancer avec une source de protéines, des légumes et une portion de riz, de pâtes ou de pain à chaque repas. Compter aide quand t'aimes que ce soit précis. Si ça te stresse, laisse tomber.",
  },
  {
    id: "trop-mange", theme: "manger", q: "J'ai trop mangé hier, je fais quoi ?", short: "Rien de spécial.",
    a: "Tu reprends tes repas comme d'habitude, dès le prochain. Ne saute pas de repas et ne va pas à la salle pour te punir. Une soirée ne change rien à ton mois.",
  },
  {
    id: "resto", theme: "manger", q: "J'ai un resto ou un repas de famille, je fais quoi ?", short: "Tu y vas.",
    a: "Les repas de famille, les restos et les anniversaires, il y en aura toute ta vie, donc ils font partie du plan. Mange normalement avant, choisis ce qui te fait envie, et ressers-toi si t'as encore faim. Au repas suivant, tu reprends comme d'habitude. Si ces repas te font peur, parles-en à ton médecin.",
  },
  {
    id: "alcool", theme: "manger", q: "Je sors ce soir, je peux boire un verre ?", short: "Un verre ne gâche pas ta semaine.",
    a: "Et si t'as pas envie de boire, prends un truc sans alcool et profite de la soirée. Mange un vrai repas avant. L'alcool donne plus faim et on dort moins bien après, alors garde ta séance pour un jour où t'es reposée. Si t'as bu, tu conduis pas. Enceinte ou avec un traitement, c'est sans alcool, demande à ton médecin.",
    him: { a: "Et si t'as pas envie de boire, prends un truc sans alcool et profite de la soirée. Mange un vrai repas avant. L'alcool donne plus faim et on dort moins bien après, alors garde ta séance pour un jour où t'es reposé. Si t'as bu, tu conduis pas. Avec un traitement, demande à ton médecin avant de boire." },
  },
  {
    id: "sauter-repas", theme: "manger", q: "Sauter un repas, ça aide à maigrir ?", short: "Rarement.",
    a: "Y'a des gens à qui ça va très bien. Beaucoup d'autres ont trop faim le soir et mangent tout ce qui traîne. Si c'est ton cas, remets un vrai repas à midi et regarde comment se passent tes soirées.",
  },
  {
    id: "petit-dejeuner", theme: "manger", q: "Le petit-déjeuner, c'est obligatoire ?", short: "Non.",
    a: "Si t'as pas faim le matin, tu manges plus tard et c'est très bien. Par contre, si tu t'entraînes tôt et que tu te sens vide, essaie une banane ou une tartine avant d'y aller.",
  },
  {
    id: "jeune", theme: "manger", q: "Le jeûne marche mieux ?", short: "Non, pas mieux.",
    a: "En moyenne, ça donne à peu près le même résultat que manger un peu moins sans jeûner. Si manger plus tard te va bien, garde-le. Si tu passes ta matinée à penser à midi, oublie.",
  },
  {
    id: "conserves", theme: "manger", q: "Les légumes surgelés ou en conserve, c'est bien ?", short: "Oui, vas-y.",
    a: "Côté vitamines, les surgelés valent souvent les frais. Les conserves, égoutte-les et rince-les, ça enlève une partie du sel. Des haricots verts en boîte, du riz déjà cuit au micro-ondes et du thon, c'est un vrai repas, prêt en 5 minutes, même le soir où t'as pas envie de cuisiner.",
  },
  {
    id: "ventre-gonfle", theme: "manger", q: "J'ai le ventre gonflé depuis que je mange mieux ?", short: "Souvent, c'est trop de légumes d'un coup.",
    a: "Doubler les légumes, les lentilles ou les pois chiches du jour au lendemain, ton ventre a du mal à suivre. Reviens à ta quantité d'avant, puis rajoutes-en un peu chaque semaine, et bois assez. Si ça dure, si t'as mal ou si tu vois du sang, va voir ton médecin.",
  },
  {
    id: "faim", theme: "manger", q: "J'ai tout le temps faim, c'est normal ?", short: "Un peu oui, tout le temps non.",
    a: "Si tu y penses du matin au soir, tu manges trop peu : remets-en. Commence par une protéine à chaque repas, des légumes et des patates. Et regarde ton sommeil, parce que quand tu dors mal, tu as plus faim.",
  },
  {
    id: "penser-manger", theme: "manger", q: "Je pense à manger toute la journée ?", short: "Regarde d'abord si tu manges assez.",
    a: "Un midi trop léger, et tu y penses jusqu'au soir : mange plus le midi. Si tu as bien mangé, c'est parfois juste une journée où il ne se passe rien : prévois un truc qui te plaît. Et si ça te prend toute la tête, parles-en à ton médecin.",
  },
  {
    id: "culpabilite", theme: "manger", q: "Je culpabilise dès que je mange, que faire ?", short: "En parler, vraiment.",
    a: "Aucun aliment ne mérite que tu te sentes mal après. Si ça t'arrive souvent, si tu perds le contrôle ou si manger te fait peur, parles-en à ton médecin. Ça n'a rien à voir avec la volonté, et ça se soigne.",
  },
  // ── Ton poids ──
  {
    id: "kilo-pris", theme: "poids", q: "J'ai pris un kilo depuis hier, c'est du gras ?", short: "Presque sûrement pas.",
    a: "C'est de l'eau, du sel, tes règles qui arrivent ou le repas d'hier encore dans ton ventre. Regarde la moyenne de ta semaine, jamais un seul matin.",
    him: { a: "C'est de l'eau, du sel ou le repas d'hier encore dans ton ventre. Regarde la moyenne de ta semaine, jamais un seul matin." },
    link: { path: "progress", label: "Ma courbe" },
  },
  {
    id: "premiere-semaine", theme: "poids", q: "Ça fait une semaine et mon poids bouge pas ?", short: "Une semaine, c'est trop court.",
    a: "Au début, il peut même monter : un repas salé, tes règles qui arrivent, plus de légumes que d'habitude. Garde le même plan encore une semaine, sans manger moins, puis compare la moyenne de tes 2 semaines. Et si tu te sens vidée, mange plus.",
    him: { a: "Au début, il peut même monter : un repas salé, plus de légumes que d'habitude, une mauvaise nuit. Garde le même plan encore une semaine, sans manger moins, puis compare la moyenne de tes 2 semaines. Et si tu te sens vidé, mange plus." },
    link: { path: "progress", label: "Ma courbe" },
  },
  {
    id: "mange-peu", theme: "poids", q: "Je mange peu et mon poids bouge pas ?", short: "Note tout 3 jours, sans rien changer.",
    a: "On oublie tous des trucs : l'huile dans la poêle, le bonbon d'un collègue, la fin d'une assiette. Note-les quand tu les manges, sans compter. Si tu manges vraiment très peu, que tu es épuisée ou que tes règles ont disparu, ne baisse rien et parles-en à ton médecin.",
    him: { a: "On oublie tous des trucs : l'huile dans la poêle, le bonbon d'un collègue, la fin d'une assiette. Note-les quand tu les manges, sans compter. Si tu manges vraiment très peu ou que tu es épuisé, ne baisse rien et parles-en à ton médecin." },
  },
  {
    id: "poids-bouge-pas", theme: "poids", q: "Mon poids bouge pas, mais mes jeans tombent mieux ?", short: "C'est bon signe.",
    a: "Quand tu débutes, tu peux perdre du gras et prendre du muscle en même temps. Ton poids reste pareil et ton physique change. Mesure ton tour de taille et prends une photo par mois, tu le verras là.",
    link: { path: "progress", label: "Mes mesures" },
  },
  {
    id: "vitesse", theme: "poids", q: "Je perds trop lentement ?", short: "Lentement, c'est bien.",
    a: "Si ça descend un peu chaque mois, que t'as de l'énergie à la salle et que tu dors bien, garde ce rythme. Quand ça descend très vite, tu perds aussi du muscle, et tu as beaucoup plus de mal à tenir.",
  },
  {
    id: "perdre-fessiers", theme: "poids", q: "Je perds du ventre et des fessiers en même temps ?", short: "C'est normal, et ça se reconstruit.",
    a: "On ne choisit pas où le gras part. Garde tes séances pendant ce temps, avec du hip thrust ou de la presse, et essaie de mettre un peu plus lourd. C'est ce qui protège tes fessiers, et quand on débute, on peut construire du muscle en même temps.",
  },
  {
    id: "cellulite", her: true, theme: "poids", q: "Comment enlever ma cellulite ?", short: "On peut pas l'enlever, et c'est normal.",
    a: "La plupart des femmes en ont, même minces. Une crème change très peu de choses. La muscu ne l'enlève pas non plus, mais tu prends du muscle en dessous. Ne te lance pas dans une diète juste pour ça : perdre du gras aide beaucoup de femmes, et chez certaines elle se voit plus. Si ça te prend la tête, parles-en à ton médecin.",
  },
  {
    id: "apres-perte", theme: "poids", q: "J'ai fini de perdre du gras, et après ?", short: "Tu remanges un peu plus, doucement.",
    a: "Après une longue perte de gras, fais-le sur quelques semaines : un peu plus de riz, de pâtes ou de pain. Si tu avais juste baissé un peu, remonte d'un coup. Ton poids monte un peu au début, c'est de l'eau et ce que tu viens de manger, pas du gras. Garde tes séances et tes protéines, c'est ce qui fait tenir ton résultat.",
    link: { path: "progress", label: "Ma courbe" },
  },
  {
    id: "se-peser", theme: "poids", q: "Il faut que je me pèse tous les jours ?", short: "Seulement si ça te fait rien.",
    a: "Se peser souvent donne une moyenne plus juste. Mais si le chiffre décide de ta journée, arrête un moment : un mètre de couture, une photo et tes vêtements suffisent pour voir si tu avances.",
  },
  // ── Dans ta tête ──
  {
    id: "jamais-sportive", theme: "tete", q: "J'ai jamais été sportive, je peux m'y mettre ?", short: "Oui, comme tu es là.",
    a: "Si c'est l'école qui te l'a fait croire, c'est du passé. T'as juste pas l'habitude. Les premières séances sont inconfortables, puis ton corps s'y fait. Commence avec des poids légers et une séance assez courte pour avoir envie de la refaire. Si t'as un problème de santé ou des douleurs, demande d'abord à ton médecin.",
    link: { path: "program", label: "Voir ma séance" },
    him: {
      q: "J'ai jamais été sportif, je peux m'y mettre ?",
    },
  },
  {
    id: "regard", theme: "tete", q: "Tout le monde me regarde à la salle ?", short: "Un peu, 2 secondes, et ça passe.",
    a: "Ça arrive, comme toi quand quelqu'un passe devant toi. Puis la personne retourne à ses répétitions ou à son téléphone. Pour les premières fois, choisis une heure calme, et décide de tes 3 premières machines avant d'arriver : quand tu sais où tu vas, t'y penses beaucoup moins.",
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "mal-recu", theme: "tete", q: "On m'a mal parlé à la salle, j'ose plus y aller ?", short: "T'as le droit d'être en colère.",
    a: "Et ta séance, elle est à toi. Reviens à une autre heure, mets tes écouteurs, ou prends une autre machine. Si ça recommence, ou si quelqu'un te met mal à l'aise, dis-le à l'accueil : ils doivent s'en occuper. Et si rien ne change, change de salle. Ce que t'as déjà appris vient avec toi.",
  },
  {
    id: "pas-envie", theme: "tete", q: "J'ai pas envie d'y aller, je fais quoi ?", short: "Vas-y 10 minutes.",
    a: "Fais ton premier exercice. Si au bout de 10 minutes t'as toujours pas envie, tu rentres, et t'as quand même bougé. L'envie arrive souvent une fois que t'as commencé. Et si t'as plus envie depuis 2 semaines, allège ton programme.",
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "flemme-ou-fatigue", theme: "tete", q: "C'est la flemme ou je suis vraiment fatiguée ?", short: "Regarde tes dernières nuits.",
    a: "T'as dormi normalement et t'as juste la flemme en sortant du boulot : commence par 10 minutes. T'as mal dormi plusieurs nuits et tes poids habituels te paraissent très lourds : mets moins lourd. T'es malade : repose-toi, ta séance attend. Et si t'es épuisée depuis des semaines, parles-en à ton médecin.",
    link: { path: "program", label: "Voir ma séance" },
    him: { q: "C'est la flemme ou je suis vraiment fatigué ?", a: "T'as dormi normalement et t'as juste la flemme en sortant du boulot : commence par 10 minutes. T'as mal dormi plusieurs nuits et tes poids habituels te paraissent très lourds : mets moins lourd. T'es malade : repose-toi, ta séance attend. Et si t'es épuisé depuis des semaines, parles-en à ton médecin." },
  },
  {
    id: "jour-de-repos", theme: "tete", q: "Je culpabilise les jours où je me repose ?", short: "Ton muscle se construit ces jours-là.",
    a: "Pendant ta séance, tu donnes le signal. Ton muscle se construit après, dans les 2 jours qui suivent. Un jour sans salle fait donc partie du programme. Mange normalement, marche si t'en as envie. T'as rien à rattraper.",
    link: { path: "program", label: "Voir mon programme" },
  },
  {
    id: "miroir", theme: "tete", q: "Je me vois toujours pareille dans le miroir ?", short: "C'est normal, tu te vois tous les jours.",
    a: "Tu remarques pas un changement qui se fait un peu chaque jour. Prends une photo par mois, même endroit, même lumière, et pas juste après ta séance : tes muscles sont gonflés, ça fausse tout. Compare avec celle d'il y a 3 mois. Regarde aussi tes poids à la salle, eux ils bougent avant.",
    link: { path: "photos", label: "Mes photos" },
  },
  {
    id: "comparer", her: true, theme: "tete", q: "Je me compare aux filles sur Instagram ?", short: "Coupe celles qui te font du mal.",
    a: "Tu vois leur meilleure photo, avec la bonne lumière et la bonne pose. Arrête de suivre les comptes après lesquels tu te sens moins bien, ça prend 2 minutes. Si ton physique t'occupe la tête toute la journée, parles-en à ton médecin ou à quelqu'un en qui tu as confiance.",
  },
  {
    id: "remarques", theme: "tete", q: "On commente ce que je mange, je réponds quoi ?", short: "« J'aime bien manger comme ça. »",
    a: "Et tu changes de sujet. T'as pas à expliquer ton assiette ni à dire que tu fais attention. Plus tu te justifies, plus ça devient une discussion. Avec tes proches, dis-leur une fois, au calme, que ces remarques te gênent.",
  },
  {
    id: "trop-tard", theme: "tete", q: "C'est trop tard pour commencer ?", short: "Non.",
    a: `Tu peux prendre du muscle et de la force à n'importe quel âge. Tu commences léger, ${TRAINING_RULES.frequencyPerMuscle.start} fois par semaine, et tu montes petit à petit. Si t'as un problème de santé, un traitement, ou si t'as rien fait depuis des années, demande d'abord à ton médecin.`,
    link: { path: "program", label: "Voir ma séance" },
  },
  {
    id: "tout-et-son-contraire", theme: "tete", q: "On me dit tout et son contraire, je crois qui ?", short: "Teste un seul conseil à la fois.",
    a: "Tu gardes tout le reste pareil, tu notes, et tu regardes au bout de quelques semaines. Tes poids montent : tu gardes. Ça bouge pas : tu changes. Et si quelqu'un te promet un physique en 2 semaines, t'as même pas besoin de tester.",
  },
  {
    id: "proches", theme: "tete", q: "On se moque de moi parce que je vais à la salle ?", short: "T'as pas besoin de leur accord.",
    a: "Dis-leur une fois que ça te gêne, et après t'en parles plus. Tu gardes tes jours, et t'y vas. Si ça te touche beaucoup, parles-en à quelqu'un en qui t'as confiance.",
  },
  // « C'était mieux avant » : ceux qui regrettent l'ancienne version (transcription du 23/12/2026).
  {
    id: "mieux-avant", theme: "tete", q: "On me dit que j'étais plus drôle avant ?", short: "« Je viens, garde-moi une place. »",
    a: "Souvent, la personne a surtout peur de te voir moins. Dis-lui quel jour t'es là, viens vraiment, et mange avec tout le monde. Ta séance est un autre jour. Si elle continue après ça, dis-lui une fois que ça te blesse.",
  },
  {
    id: "abandon", theme: "tete", q: "J'abandonne toujours au bout d'un mois ?", short: "Ton plan est sûrement trop lourd.",
    a: "On commence souvent avec 5 séances, un menu et plus aucun resto, et ça tient jusqu'à la première grosse semaine. Garde 2 séances et une seule habitude pendant 14 jours. Quand ça se fait tout seul, tu ajoutes la suite.",
    link: { path: "mindset", label: "Choisir une habitude" },
  },
  // Préparer la semaine difficile un jour calme (transcription « Préparez votre divorce », 31/12/2026).
  {
    id: "semaine-nulle", theme: "tete", q: "Je tiens, puis une grosse semaine arrive et j'arrête ?", short: "Prépare-la avant qu'elle arrive.",
    a: "Un jour calme, écris dans ton téléphone la seule chose que tu feras quand même : une séance, tes 2 premiers exercices, et tu rentres. Le jour où tout part de travers, t'as plus rien à décider. Dans ta séance, touche « J'ai peu de temps », l'appli te dit quoi garder. La semaine d'après, tu reprends ton programme normal.",
    link: { path: "program", label: "Voir ma séance" },
  },
  // « On a fermé proprement » : une pause choisie, avec une date, fait revenir (transcription, 01/01/2027).
  {
    id: "pause-choisie", theme: "tete", q: "Je vais devoir arrêter quelques semaines ?", short: "Alors choisis ton retour maintenant.",
    a: "Un déménagement, des examens, un gros mois au travail : tu le sais déjà, alors décide-le. À ta dernière séance, note bien tes charges. Puis touche « Je pars » et choisis ta date : aucun rappel jusque-là. Tu perds peu, et tu reprends un peu plus léger.",
    link: { path: "parametres#notifications", label: "Choisir ma date" },
  },
  {
    id: "que-du-tapis", theme: "tete", q: "Je fais que du tapis, les machines me font peur ?", short: "Commence par une machine, le tapis après.",
    a: "Le tapis, tu sais faire, alors t'y vas en premier, et tu rentres sans avoir touché une machine. Fais l'inverse : une seule machine en arrivant, 2 séries avec un poids léger, puis ton tapis. La fois d'après, tu gardes celle-là et t'en ajoutes une. Dans ta séance, chaque exercice a ses conseils pour le geste.",
    link: { path: "program", label: "Voir ma séance" },
  },
  // ── Compléments ──
  {
    id: "creatine", theme: "complements", q: "La créatine, c'est aussi pour les filles ?", short: "Oui.", him: { q: "Je prends de la créatine ?" },
    a: `${SUPPLEMENT_RULES.creatineGPerDay.min} à ${SUPPLEMENT_RULES.creatineGPerDay.max} g par jour, à n'importe quelle heure, même les jours sans séance. Ça aide à faire 1 ou 2 répétitions de plus. Ton poids peut monter un peu au début, c'est de l'eau, pas du gras. Enceinte, si tu allaites, malade des reins ou sous traitement : demande d'abord à ton médecin.`,
  },
  {
    id: "whey", theme: "complements", q: "Il me faut de la whey ?", short: "Non.",
    a: "C'est pratique quand t'as pas le temps, et c'est tout. 200 g de skyr ou une boîte de thon font le même travail.",
  },
  {
    id: "shake-apres", theme: "complements", q: "Je dois boire mon shake juste après la séance ?", short: "Non.",
    a: `T'as pas 30 minutes pour le boire, ton muscle en profite encore le lendemain. Ce qui compte, c'est tes protéines sur toute la journée, en ${NUTRITION_RULES.proteinMeals.min} à ${NUTRITION_RULES.proteinMeals.max} fois. Tu rentres, tu manges normalement, et c'est bon.`,
  },
  {
    id: "bruleurs", theme: "complements", q: "Les brûleurs de graisse, ça marche ?", short: "Garde ton argent.",
    a: "Ça ne fait pas fondre le gras. Dedans y'a souvent de la caféine, et parfois des plantes qui peuvent abîmer ton foie, comme le garcinia. N'en prends pas.",
  },
  // ── Pas et sommeil ──
  {
    id: "pas", theme: "forme", q: "Il faut que je fasse 10 000 pas ?", short: "Non.",
    a: `Autour de ${fr(HABIT_RULES.stepsTarget)} c'est déjà très bien. Regarde ta moyenne de la semaine et ajoute ${fr(HABIT_RULES.stepsRampPer2Weeks)} pas toutes les 2 semaines, en les glissant dans un trajet que tu fais déjà.`,
    link: { path: "steps", label: "Mes pas" },
  },
  {
    id: "marche-course", theme: "forme", q: "Marcher ou courir ?", short: "Marcher, si tu débutes la muscu.",
    a: "Courir dépense plus sur une heure, mais ça fatigue plus, et ta séance de jambes s'en ressent. Marcher, tu peux le faire en plusieurs fois dans ta journée. Si t'adores courir, continue. Si tu détestes ça, t'as pas à te forcer.",
    link: { path: "steps", label: "Mes pas" },
  },
  {
    id: "sommeil", theme: "forme", q: "Mal dormir, ça change quelque chose ?", short: "Oui, beaucoup.",
    a: `Quand tu dors peu, t'as plus faim, et si tu perds du gras tu gardes moins bien ton muscle. Vise au moins ${HABIT_RULES.sleepHoursMin} heures. Et après une mauvaise nuit, fais ta séance un peu plus léger au lieu de l'annuler.`,
    link: { path: "tracking", label: "Mon sommeil" },
  },
  {
    id: "matin-soir", theme: "forme", q: "M'entraîner le matin ou le soir ?", short: "Quand t'y vas vraiment.",
    a: "Pour tes résultats, ça change presque rien. Choisis le moment où tu annules le moins. Si tu passes au matin, tu auras un peu moins de force les premières fois, et ça revient en quelques semaines.",
  },
];
