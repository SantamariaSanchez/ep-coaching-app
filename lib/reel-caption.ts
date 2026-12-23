import { reelSeriesOf, type ReelSeriesId } from "./reel-series";

/**
 * Description d'un reel : la demande dite à la caméra, une ligne vide, puis la
 * phrase d'abonnement. Une description qui demande autre chose que la vidéo
 * perd du monde (23/12/2026 : un reel disait « commente 798 », sa description
 * « commente 817 », deux guides différents).
 */
export const REEL_CAPTION_FOLLOW = "Follow si t'es débutante et que tu veux perdre du gras et atteindre tes objectifs";

/**
 * Un reel qui parle d'autre chose que d'entraînement ou de perte de gras promet
 * la suite de CE qu'on vient de voir, selon son format (23/12/2026 : un reel de
 * maths se terminait par « tu veux perdre du gras »).
 */
const FOLLOW_BY_SERIES: Partial<Record<ReelSeriesId, string>> = {
  sous_tes_yeux: "Abonne-toi si t'aimes apprendre des trucs que tu vas ressortir à table",
  on_te_le_vend: "Abonne-toi si tu veux savoir ce qu'il y a derrière ce qu'on te vend",
  histoire_vraie: "Abonne-toi si t'aimes les histoires vraies, il y en a d'autres sur le compte",
  ca_t_est_arrive: "Abonne-toi si tu t'es reconnue, on parle de tout ça ici",
};

const COACHING_WORDS = /muscu|à la salle(?! de)|ta salle(?! de)|séance|calorie|protéin|régime|perdre du (?:gras|ventre|poids)|maigrir|déficit|glucide|fessier|abdos|coaching|ton sport/i;

export function reelFollowLine(reel: { cta?: string | null; title?: string | null; content?: string | null; pillar?: string | null }): string {
  const series = reelSeriesOf(reel.pillar);
  const line = series ? FOLLOW_BY_SERIES[series.id] : undefined;
  const text = [reel.title, reel.content, reel.cta].filter(Boolean).join("\n");
  // Une demande de guide ou d'audit reste une promesse de coaching.
  if (!line || !text || commentAsks(text).length || COACHING_WORDS.test(text)) return REEL_CAPTION_FOLLOW;
  return line;
}

export function buildReelCaption(cta: string | null | undefined, reel: { title?: string | null; content?: string | null; pillar?: string | null } = {}): string | null {
  const ask = (cta ?? "").trim();
  if (!ask) return null;
  const said = /[.?!…]$/.test(ask) ? ask : `${ask}.`;
  const follow = reelFollowLine({ ...reel, cta: ask });
  // La vidéo demande déjà de s'abonner : on ne le répète pas juste dessous.
  if (follow !== REEL_CAPTION_FOLLOW && /abonne/i.test(ask)) return said;
  return `${said}\n\n${follow}`;
}

/** Ce qu'on demande d'écrire en commentaire : un numéro de guide ou un mot en capitales. */
export function commentAsks(text: string | null | undefined): string[] {
  const found = (text ?? "").matchAll(/commente[rz]?\s+(?:le\s+)?[«"“]?\s*(\d+|\p{Lu}{3,})(?!\p{L})/giu);
  // Le drapeau i laisse passer les minuscules : on ne garde que chiffres et capitales.
  return [...new Set([...found].map((m) => m[1]).filter((w) => /^\d+$/.test(w) || w === w.toUpperCase()).map((w) => (/^\d+$/.test(w) ? w.padStart(3, "0") : w)))];
}

export function captionAskRefusal(caption: string | null | undefined, spoken: (string | null | undefined)[]): string | null {
  const said = new Set(commentAsks(spoken.filter(Boolean).join("\n")));
  const extra = commentAsks(caption).filter((ask) => !said.has(ask));
  if (!extra.length) return null;
  return `Description refusée, rien n'est enregistré : elle demande de commenter ${extra.join(", ")}, alors que la vidéo ${said.size ? `demande ${[...said].join(", ")}` : "ne le demande pas"}. La description reprend la demande dite à la caméra. Sans description, elle est écrite toute seule depuis le CTA.`;
}
