// Les formats du compte (23/12/2026). Trois créateurs de la base disent la même
// chose : on grandit quand on trouve SON format et qu'on le répète, et ce format
// se trouve en postant. 96 reels prêts sans format commun, c'est un compte que
// personne ne reconnaît. Cinq formats en test, puis on garde ceux qui amènent
// des abonnés et des leads. On répète la FORME, jamais une phrase signature.
// Le format est rangé dans coach_scripts.pillar (son libellé). Fichier pur, testé.

// 24/12/2026 : sixième format, « Ce que je pense ». Emmanuel : « Marvin, ses vidéos
// où il parle de ce qu'il pense, de ses valeurs, ba je veux ça aussi ».

export const REEL_SERIES = [
  { id: "ce_que_je_pense", label: "Ce que je pense", role: "Se faire connaître", shape: "ton avis sur un sujet de sa vie, dit cash dès la première phrase, avec lequel on peut être en désaccord. Tu dis pourquoi, avec un exemple ordinaire, tu reconnais ce qui est vrai en face, et tu restes sur ta position. Tu t'en prends à une idée ou à ceux qui la vendent, jamais à celle qui regarde." },
  { id: "sous_tes_yeux", label: "Sous tes yeux", role: "Se faire découvrir", shape: "un aliment, une machine ou un moment de sa journée qu'elle croit connaître, et ce que personne lui a dit dessus. Tu le tiens ou tu le montres à l'image." },
  { id: "on_te_le_vend", label: "Ce qu'on te vend", role: "Se faire découvrir", shape: "une promesse, un prix, une pub ou un régime. Tu dis ce qu'on te raconte, puis ce qu'il y a derrière, puis comment vérifier toi-même." },
  { id: "histoire_vraie", label: "Histoire vraie", role: "Donner envie de rester", shape: "une personne qui vit la même chose qu'elle (la salle, son poids, son corps, le regard des autres). Tu gardes ce qui s'est passé pour la fin." },
  { id: "ca_t_est_arrive", label: "Ça t'est arrivé", role: "Donner envie de rester", shape: "un moment gênant ou une habitude que tout le monde connaît, pourquoi on le fait, et quoi dire ou quoi faire la prochaine fois." },
  { id: "on_fait_le_point", label: "On fait le point", role: "Aider et vendre", shape: "une débutante avec une situation précise. Tu fais le point avec elle comme en audit : ce qui coince, pourquoi, et la première chose à faire. Jamais présentée comme une vraie cliente." },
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

export const REEL_SERIES_RULE =
  "Chaque reel appartient à un des 6 formats du compte (champ pilier) : " +
  REEL_SERIES.map((s) => `${s.label} (${s.role.toLowerCase()}) = ${s.shape}`).join(" ") +
  " On répète la forme, jamais une phrase. Avant d'écrire, choisis où en est celle qui regarde : elle ne sait pas qu'elle a ce problème (montre-le), elle le sait mais pas quoi faire (décris-le mieux qu'elle), elle connaît des solutions (montre pourquoi celle-ci), elle te connaît (montre comment tu travailles), elle est prête (propose l'audit, sans urgence inventée). Un seul niveau par reel. Parle d'elle dès la première phrase, avec « tu » et « quand » plutôt que « si ». L'accroche pose une question dont la réponse arrive après la moitié du reel. Elle se construit en trois temps : le contexte (la première phrase dite est courte et simple, elle nomme pour qui c'est ou de quoi on parle ; le titre à l'écran dit la même chose, jamais une étiquette lue puis un point), la curiosité (un détail précis ou inattendu), puis le contre-pied (elle croit deviner la suite, et ça part ailleurs, avec un fait vrai). Un guide gratuit (lister_guides) quand il répond au problème du reel. Pas de lien naturel, pas de guide : on finit sur une question.";
