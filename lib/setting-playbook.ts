// Setting : de la première réponse à l'appel réservé (playbook « DM vers
// appel » du Notion). On filtre, on ne vend pas par message, on ne force
// jamais ; un message = une question. Fichier pur.

import { TRAINING_RULES } from "./coaching-knowledge";
import { FREE_TIER_DAYS } from "./free-tier";
import { AUDIT_BOOKING_URL } from "./source-links";

export interface SettingStep {
  id: string;
  label: string;
  messages: string[];
  /** Ce qu'elle vient d'écrire, message par message (étape « On te demande »). */
  says?: string[];
}

/** L'agenda d'Emmanuel, tout simple : plus de lien avec « /s/instagram » au bout (Emmanuel, 25/12/2026). */
export const SETTING_BOOKING_LINK = AUDIT_BOOKING_URL;

export const SETTING_STEPS: SettingStep[] = [
  {
    id: "engager",
    label: "Engager",
    messages: [
      "[prénom] !",
      "J'ai vu ton message, merci d'avoir écrit. T'es plutôt en train de te remettre au sport, ou tu t'entraînes déjà souvent en ce moment ?",
      // Un message d'un seul mot, souvent écrit sur un coup de tête, un soir (transcription, 01/01/2027).
      "Hey, bien reçu. Tu m'écris aujourd'hui, il s'est passé un truc ?",
      "Merci pour ton commentaire. C'est quoi qui t'a parlé là-dedans ?",
      "J'ai vu que [ce que t'as remarqué sur son profil]. Ça fait longtemps ?",
      "C'est quoi le truc que t'aimerais voir changer en premier ?",
      "C'est plutôt la prise de muscle ou la perte de gras qui t'intéresse ?",
    ],
  },
  {
    id: "qualifier",
    label: "Qualifier",
    messages: [
      "T'as déjà essayé quoi jusqu'ici ?",
      "C'est super fréquent, et c'est presque jamais une question de volonté. Tu dirais que tu reprends après combien de temps en général ?",
      "Et pourquoi maintenant, il s'est passé un truc ?",
      "Ça fait combien de temps que t'as ça dans la tête ?",
      // La vidéo conseille « des questions qui font mal ». On garde la mesure
      // (dans 1 an), on enlève le mal : la même question, une fois que c'est réglé.
      "Imagine, dans 1 an c'est réglé. Tu fais quoi, que tu fais pas aujourd'hui ?",
      "Si un pote te racontait la même semaine que la tienne, tu lui dirais de faire quoi ?",
      "T'as combien de temps dans ta semaine, en vrai ?",
      "T'as une blessure ou un truc de santé que je dois savoir ?",
      "De quoi t'aurais le plus besoin, là, tout de suite ?",
    ],
  },
  {
    id: "confirmer",
    label: "Confirmer",
    messages: [
      "Tu veux un coup de main ?",
      "Le conseil est bon, il reste à le caler sur ta semaine. Tu t'entraînes quels jours ?",
      "Si je résume : tu veux [objectif], tu t'entraînes déjà un peu, et ce qui bloque c'est surtout [blocage]. C'est ça ?",
      "Y'a 3 façons de faire. Avec des vidéos, c'est toi qui tries. Avec l'appli, ta séance est prête et tu notes. Avec moi, je regarde chaque semaine et je corrige. Tu te vois où ?",
      "Ça se règle, mais pas en 2 messages. Le plus simple, c'est qu'on en parle au téléphone. On regarde où t'en es et par quoi commencer. Ça te dit ?",
    ],
  },
  {
    // Ce qui revient avant même l'appel. On répond pour de vrai, on ne « casse »
    // rien : si c'est non, c'est non.
    id: "demande",
    label: "On te demande",
    says: ["Je sais pas par où commencer", "C'est combien ?", "C'est quoi, ton appel ?", "J'ai pas le temps", "J'ai déjà tout essayé", "J'ose pas aller à la salle", "C'est encore une arnaque ?", "T'auras le temps pour moi ?", "On m'a dit que ça servait à rien", "T'es un mec, tu coaches des femmes ?", "Chez moi, ils sont pas pour", "Tu coaches en salle ?", "Désolé, j'avais pas répondu", "Ton truc marche pas chez moi"],
    messages: [
      "On fait simple. Cette semaine, tu choisis 1 jour, tu y vas, et tu fais 3 machines : une pour les jambes, une où tu tires, une où tu pousses. 2 séries de chaque, tranquille. Raconte-moi après comment c'était.",
      `Je te le dis à l'appel, une fois que je sais si je peux t'aider. L'appel est sans frais. Et si tu préfères commencer de ton côté, l'appli est à toi ${FREE_TIER_DAYS} jours, sans mettre ta carte.`,
      "30 minutes en visio avec moi. Tu me racontes où t'en es, je te dis ce que je ferais à ta place, et tu repars avec, même si tu continues de ton côté.",
      `Avec ${TRAINING_RULES.frequencyPerMuscle.start} séances par semaine, tu avances déjà. T'as quels jours où t'es à peu près tranquille ?`,
      "C'était quoi, le dernier truc que t'as essayé, et ça a lâché à quel moment ?",
      "C'est plutôt les gens, ou pas savoir quelle machine prendre ?",
      `Je comprends que tu te méfies. Regarde mes vidéos, essaie l'appli ${FREE_TIER_DAYS} jours sans mettre ta carte, et on s'appelle seulement si t'en as envie.`,
      "Oui. Je démarre, tu ferais partie des premières personnes que j'accompagne, et c'est moi qui te réponds, personne d'autre.",
      "Qui t'a dit ça, quelqu'un qui s'entraîne ? Raconte-moi, et je te dis franchement ce que j'en pense.",
      "Oui. Y'a des choses que je vis pas, alors je te pose la question au lieu de deviner. Et si tu te sens mieux avec une femme, je le comprends, t'as pas à te justifier.",
      "C'est normal qu'ils se posent des questions, ils me connaissent pas. Montre-leur mes vidéos, et s'ils veulent, ils peuvent être là pendant l'appel. Après, c'est toi qui décides.",
      "Non, je coache en ligne. Si tu veux quelqu'un à côté de toi pour apprendre les gestes, prends un coach de ta salle pour 2 ou 3 séances, c'est une bonne idée. Après, pour savoir quoi faire chaque semaine, je suis là.",
      "T'inquiète, t'as rien à expliquer. T'en es où, là, en ce moment ?",
      "Merci de me le dire, la plupart des gens partent sans rien dire. Ça coince à quel moment ?",
    ],
  },
  {
    id: "reserver",
    label: "Réserver",
    messages: [
      "Demain, t'es plutôt tranquille le midi ou le soir ?",
      `Parfait. Voilà mon agenda, prends le créneau qui t'arrange : ${SETTING_BOOKING_LINK}`,
      "Dis-moi juste quand c'est fait, j'ai une dernière question à te poser avant l'appel.",
      "C'est quoi la chose que t'aimerais avoir réglée en raccrochant ?",
    ],
  },
  {
    id: "relancer",
    label: "Relancer",
    messages: [
      "T'as toujours envie qu'on se parle ?",
      "T'as réussi à trouver un créneau ?",
      "Bien sûr, c'est normal. Juste pour comprendre : c'est plutôt le moment, le budget, ou tu te demandes si ça va marcher pour toi ?",
      "Je comprends totalement, merci de ta franchise. La porte reste ouverte, écris-moi quand ce sera le moment.",
    ],
  },
  {
    // Relation difficile avec la nourriture ou gros passé médical : on ne vend
    // rien et on ne donne aucun chiffre.
    id: "sante",
    label: "Santé",
    messages: [
      "Là, c'est pas moi qu'il te faut en premier. T'as mal, donc tu vois un médecin ou un kiné, et tu me racontes ce qu'on t'a dit. Je construis ta séance autour, après.",
      "Merci de me le dire, c'est pas facile à partager. Ce que tu décris mérite d'être accompagné par un professionnel de santé, c'est vraiment le bon réflexe. Mon rôle de coach ne remplace pas ça, et je préfère être honnête avec toi là-dessus.",
    ],
  },
];

/** Le message prêt à coller : prénom rempli, ou retiré proprement. */
export function fillMessage(text: string, firstName?: string | null): string {
  const name = firstName?.trim();
  if (name) return text.replaceAll("[prénom]", name);
  return text.replace(/^\[prénom\] !$/, "Salut !").replaceAll(/\s*\[prénom\],?/g, "").trim();
}

/** Étape où reprendre la conversation, d'après l'avancée du lead. */
export function stepForStatus(status: string | null | undefined): string {
  if (!status || status === "nouveau") return "engager";
  if (status === "interesse") return "confirmer";
  return "qualifier";
}
