// Les formats du compte (23/12/2026). Trois créateurs de la base disent la même
// chose : on grandit quand on trouve SON format et qu'on le répète, et ce format
// se trouve en postant. 96 reels prêts sans format commun, c'est un compte que
// personne ne reconnaît. Cinq formats en test, puis on garde ceux qui amènent
// des abonnés et des leads.
// Le format est rangé dans coach_scripts.pillar (son libellé). Fichier pur, testé.

// 24/12/2026 : sixième format, « Ce que je pense ». Emmanuel : « Marvin, ses vidéos
// où il parle de ce qu'il pense, de ses valeurs, ba je veux ça aussi ».
// 25/12/2026 : septième format, « Argent et travail ». Emmanuel : « je veux aussi
// partager du contenu exactement comme son créateur préféré sur comment gagner de l'argent ».
// 29/12/2026 : resserré, le client d'un autre « c'est pas du bon contenu pour moi, coach sportif ».

export const REEL_SERIES = [
  { id: "ce_que_je_pense", label: "Ce que je pense", role: "Se faire connaître", shape: "ton avis sur un sujet de sa vie, dit cash dès la première phrase, avec lequel on peut être en désaccord. Tu dis pourquoi, avec un exemple ordinaire, tu reconnais ce qui est vrai en face, et tu restes sur ta position. Tu t'en prends à une idée ou à ceux qui la vendent, jamais à celle qui regarde." },
  { id: "sous_tes_yeux", label: "Sous tes yeux", role: "Se faire découvrir", shape: "un aliment, une machine ou un moment de sa journée qu'elle croit connaître, et ce que personne lui a dit dessus. Tu le tiens ou tu le montres à l'image." },
  { id: "on_te_le_vend", label: "Ce qu'on te vend", role: "Se faire découvrir", shape: "une promesse, un prix, une pub ou un régime. Tu dis ce qu'on te raconte, puis ce qu'il y a derrière, puis comment vérifier toi-même." },
  { id: "histoire_vraie", label: "Histoire vraie", role: "Donner envie de rester", shape: "une histoire que tout le monde peut vérifier (une marque, un sportif, une invention, un fait d'actualité), ou ce qui t'arrive à toi qui regardes, raconté à « tu ». Jamais la vie d'un inconnu ou d'un créateur. Tu gardes ce qui s'est passé pour la fin." },
  { id: "ca_t_est_arrive", label: "Ça t'est arrivé", role: "Donner envie de rester", shape: "un moment gênant ou une habitude que tout le monde connaît, pourquoi on le fait, et quoi dire ou quoi faire la prochaine fois." },
  { id: "on_fait_le_point", label: "On fait le point", role: "Aider et vendre", shape: "une situation précise à la salle ou dans l'assiette, dite à « tu ». Tu fais le point comme en audit : ce qui bloque, pourquoi, et la première chose à faire. Jamais présentée comme un vrai client." },
  { id: "argent_et_travail", label: "Argent et travail", role: "Se faire connaître", shape: "ce qu'un coach sportif pense du travail, de l'argent ou de se lancer, dit cash dès la première phrase. Le lien avec la salle est vrai et on l'entend dès le début : tenir, répéter, progresser lentement, payer pour être aidé. Ou c'est ce que tu vis en ce moment, à lancer ton coaching tout seul. Tu finis sur ce qu'il y a à faire." },
] as const;

export type ReelSeriesId = (typeof REEL_SERIES)[number]["id"];

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();

/** Format d'un reel, depuis son identifiant ou son libellé. */
export function reelSeriesOf(value: string | null | undefined): (typeof REEL_SERIES)[number] | null {
  const v = norm(value ?? "");
  return v ? REEL_SERIES.find((s) => norm(s.id) === v || norm(s.label) === v) ?? null : null;
}

export function reelSeriesRefusal(platform: string | null | undefined, value: unknown): string | null {
  if (platform !== "reel" || reelSeriesOf(typeof value === "string" ? value : null)) return null;
  return `Refusé : range ce reel dans un des formats du compte (champ pilier). ${REEL_SERIES.map((s) => `${s.label} : ${s.shape}`).join(" ")} S'il n'entre dans aucun, le sujet n'est pas pour ce compte. Rien n'a été enregistré.`;
}

/**
 * 25/12/2026 : les rendez-vous du compte. Un créateur de la base refait au moins 4 fois
 * la même vidéo (« Je te traduis ce que dit vraiment… ») en changeant de métier : c'est
 * à ça qu'on le reconnaît. Le Studio n'en avait aucun. La première phrase revient mot
 * pour mot, exprès : elle ne compte pas comme une phrase recopiée.
 * Une créatrice a compté : 2 vidéos aux vues proches, 100 000 abonnés pour celle qui était
 * l'épisode 3 d'une série, 16 000 pour l'autre. D'où la fin qui ouvre le suivant.
 */
export const REEL_RITUALS = [
  { start: "Je te traduis ce que dit vraiment", topic: "ceux qui lui vendent du rêve : une pub pour maigrir, une salle, un thé minceur, un programme gratuit. Leur phrase, puis ce qu'elle veut dire. Jamais une phrase de quelqu'un qui commence." },
  { start: "Vrai ou faux version", topic: "5 ou 6 choses qu'elle entend partout. Au moins une est vraie, une autre « ça dépend »." },
  { start: "Pourquoi je te ferai jamais", topic: "ce qu'Emmanuel refuse de faire à quelqu'un qu'il coache, et pourquoi. 3 raisons, la plus forte à la fin." },
  { start: "Même question, 2 réponses", topic: "3 ou 4 questions posées en commentaire. Le coach répond, puis la meilleure pote, plus courte et plus drôle. La pote a le dernier mot." },
] as const;

/** La phrase ouvre-t-elle un des rendez-vous du compte ? */
export function isRitualLine(sentence: string): boolean {
  const s = norm(sentence);
  return REEL_RITUALS.some((r) => s.startsWith(norm(r.start)));
}

/**
 * Ce qu'un contenu sur l'argent ne fait jamais. Le créateur suivi le dit lui-même : on
 * n'enseigne pas ce qu'on n'a pas vécu. Emmanuel donne donc son avis et ses valeurs,
 * jamais une méthode qui promet un montant.
 */
export const MONEY_RULE =
  "Dans « Argent et travail », tu donnes ton avis et tes valeurs : aucune promesse de gain, aucun montant que tu gagnes, aucun résultat de client, aucun conseil de placement, de crypto ou de trading. Tu ne racontes pas une boîte que tu n'as pas eue : les chiffres, les clients et les histoires du créateur restent chez lui, même changés en « imagine, t'as une boîte ». Test : si un vendeur de n'importe quoi peut le poster, ce n'est pas un reel de coach sportif. Son idée, tu la redis avec ton avis et ton exemple. « Tu » pour tout le monde, sans féminin ni masculin quand la phrase le permet.";

export const REEL_SERIES_RULE =
  "Chaque reel appartient à un des 7 formats du compte (champ pilier) : " +
  REEL_SERIES.map((s) => `${s.label} (${s.role.toLowerCase()}) = ${s.shape}`).join(" ") +
  " " + MONEY_RULE + " Quatre rendez-vous reviennent avec la même première phrase, 1 par semaine au plus chacun : " +
  REEL_RITUALS.map((r) => `« ${r.start}… » (${r.topic})`).join(" ; ") +
  ". Un rendez-vous finit en ouvrant le suivant (« écris la phrase en commentaire, je la traduis dans le prochain ») : on s'abonne quand on sait qu'il y en aura un autre. Hors de ces 4 là aussi, une phrase ou un début qui a marché revient : c'est voulu. Avant d'écrire, choisis où en est celle qui regarde : elle ne sait pas qu'elle a ce problème (montre-le), elle le sait mais pas quoi faire (décris-le mieux qu'elle), elle connaît des solutions (montre pourquoi celle-ci), elle te connaît (montre comment tu travailles), elle est prête (propose l'audit, sans urgence inventée). Un seul niveau par reel. Parle d'elle dès la première phrase, avec « tu » et « quand » plutôt que « si ». La première phrase dite est simple et nomme pour qui c'est ou de quoi on parle. Un guide (lister_guides, jamais dit « gratuit » : on commente son numéro et le lien part en DM) quand il répond au problème du reel. Pas de lien naturel, pas de guide : on finit sur une question.";
