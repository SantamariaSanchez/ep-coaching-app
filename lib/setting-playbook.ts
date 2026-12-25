// Setting : de la première réponse à l'appel réservé (playbook « DM vers
// appel » du Notion). On filtre, on ne vend pas par message, on ne force
// jamais ; un message = une question. Fichier pur.

import { AUDIT_BOOKING_URL } from "./source-links";

export interface SettingStep { id: string; label: string; messages: string[] }

/** L'agenda d'Emmanuel, tout simple : plus de lien avec « /s/instagram » au bout (Emmanuel, 25/12/2026). */
export const SETTING_BOOKING_LINK = AUDIT_BOOKING_URL;

export const SETTING_STEPS: SettingStep[] = [
  {
    id: "engager",
    label: "Engager",
    messages: [
      "[prénom] !",
      "J'ai vu ton message, merci d'avoir écrit. T'es plutôt en train de te remettre au sport, ou t'es déjà régulière en ce moment ?",
      "Merci pour ton commentaire. C'est quoi ton objectif principal en ce moment ?",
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
      "Si je résume : tu veux [objectif], tu t'entraînes déjà un peu, et ce qui coince c'est surtout [blocage]. C'est ça ?",
      "Ça se règle, mais pas en 2 messages. Le plus simple, c'est qu'on en parle au téléphone. On regarde où t'en es et par quoi commencer. Ça te dit ?",
    ],
  },
  {
    id: "reserver",
    label: "Réserver",
    messages: [
      `Parfait. Voilà mon agenda, prends le créneau qui t'arrange : ${SETTING_BOOKING_LINK}`,
      "Dis-moi juste quand c'est fait, j'ai une dernière question à te poser avant l'appel.",
      "C'est quoi la chose que t'aimerais avoir réglée en raccrochant ?",
    ],
  },
  {
    id: "relancer",
    label: "Relancer",
    messages: [
      "Toujours partante de ton côté ?",
      "T'as réussi à trouver un créneau ?",
      "Bien sûr, c'est normal. Juste pour comprendre : c'est plutôt le moment, le budget, ou t'es pas sûre que ça marche pour toi ?",
      "Je comprends totalement, merci de ta franchise. La porte reste ouverte, écris-moi quand ce sera le moment.",
    ],
  },
  {
    // Relation difficile avec la nourriture ou gros passé médical : on ne vend
    // rien et on ne donne aucun chiffre.
    id: "sante",
    label: "Santé",
    messages: [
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
