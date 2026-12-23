// Un bouton dit ce qu'il fait : « Supprimer », pas « Confirmer ». Les questions
// de l'appli commencent presque toutes par leur verbe (« Supprimer ce post ? »)
// ou finissent par « Continuer ? » : le libellé et la couleur en découlent,
// sauf si l'appelant les donne.
const DESTRUCTIVE = new Set(["Supprimer", "Vider", "Annuler", "Effacer", "Retirer", "Désactiver"]);

export interface ConfirmWording {
  confirm: string;
  cancel: string;
  danger: boolean;
}

export function confirmWording(message: string): ConfirmWording {
  const verb = /^([A-ZÀ-Ý][a-zà-ÿ]+(?:er|ir|re))(?=\s)/.exec(message.trim())?.[1] ?? null;
  if (/Continuer \?$/.test(message.trim())) return { confirm: "Continuer", cancel: "Annuler", danger: false };
  // « Annuler » en face de « Annuler » : on ne sait plus lequel ferme.
  if (verb === "Annuler") return { confirm: "Oui, annuler", cancel: "Revenir", danger: true };
  if (verb) return { confirm: verb, cancel: "Annuler", danger: DESTRUCTIVE.has(verb) };
  return { confirm: "Confirmer", cancel: "Annuler", danger: true };
}
