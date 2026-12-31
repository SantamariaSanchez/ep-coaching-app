import { reelSeriesOf, type ReelSeriesId } from "./reel-series";
import { GUIDE_PRICE_LABEL, GUIDE_PRICE_LINE } from "./guide-price";

/**
 * Description d'un reel : la demande dite à la caméra, une ligne vide, puis la
 * phrase d'abonnement. Une description qui demande autre chose que la vidéo
 * perd du monde (23/12/2026 : un reel disait « commente 798 », sa description
 * « commente 817 », deux guides différents).
 */
export const REEL_CAPTION_FOLLOW = "Follow si tu débutes et que tu veux te sentir bien dans ton corps";

/**
 * Un reel qui parle d'autre chose que d'entraînement ou de perte de gras promet
 * la suite de CE qu'on vient de voir, selon son format (23/12/2026 : un reel de
 * maths se terminait par « tu veux perdre du gras »).
 */
const FOLLOW_BY_SERIES: Partial<Record<ReelSeriesId, string>> = {
  ce_que_je_pense: "Abonne-toi si t'es d'accord, et si t'es pas d'accord dis-le en commentaire",
  sous_tes_yeux: "Abonne-toi si t'aimes apprendre des trucs",
  on_te_le_vend: "Abonne-toi si tu veux savoir ce qu'il y a derrière ce qu'on te vend",
  histoire_vraie: "Abonne-toi si t'aimes les histoires vraies, il y en a d'autres sur le compte",
  ca_t_est_arrive: "Abonne-toi si ça t'est déjà arrivé, on parle de tout ça ici",
  // La même phrase que les avis : c'en est un, et elle se reconnaît d'un reel à l'autre.
  argent_et_travail: "Abonne-toi si t'es d'accord, et si t'es pas d'accord dis-le en commentaire",
};

/**
 * Qui parle, toujours les mêmes mots en bas de chaque description (25/12/2026) :
 * 89 % des vues des reels viennent de gens qui ne le suivent pas, et aucune
 * description ne disait qui il est. Elle dit la même chose que sa bio (30/12/2026). Posée à l'affichage et à la copie, jamais enregistrée : elle
 * se change ici pour tous les reels d'un coup. Seulement sur le compte du
 * propriétaire, un autre coach n'est pas Emmanuel.
 */
export const REEL_CAPTION_INTRO = "Si on s'est jamais parlé : moi c'est Emmanuel, je suis coach en ligne, et j'aide les débutants à construire un corps harmonieux et à reprendre confiance.";

/**
 * Le message d'un compte qu'elle ne suit pas n'arrive pas dans ses discussions,
 * il part dans « Demandes de messages » (aide Instagram, lue le 26/12/2026). Or
 * presque toutes les vues viennent de gens qui ne le suivent pas : sans cette
 * ligne, le lien promis en commentaire peut ne jamais être vu.
 */
export const DM_REQUEST_LINE = "Si tu me suis pas encore, mon message arrive dans tes demandes de messages, regarde là.";
/** À coller sous le commentaire, juste après avoir envoyé le lien. */
export const COMMENT_SENT_REPLY = "C'est envoyé ! Si tu le vois pas, regarde dans tes demandes de messages.";

/**
 * Répondre à un commentaire par une question : une réponse seule ferme la
 * conversation, la question la rouvre. Une question par format, celle à
 * laquelle on peut répondre en 5 mots sans rien raconter d'intime.
 */
const FOLLOW_UP_BY_SERIES: Record<ReelSeriesId, string> = {
  ce_que_je_pense: "Et toi, qu'est-ce qui t'a fait penser ça ?",
  sous_tes_yeux: "Tu le savais, toi, ou pas du tout ?",
  on_te_le_vend: "Et toi, on t'a déjà vendu un truc comme ça ?",
  histoire_vraie: "Toi, à sa place, t'aurais fait quoi ?",
  ca_t_est_arrive: "Et toi, t'as fait quoi à ce moment-là ?",
  on_fait_le_point: "Et toi, c'est quoi qui bloque le plus en ce moment ?",
  argent_et_travail: "Et toi, t'y penses, ou t'as déjà commencé ?",
};
export function commentFollowUp(pillar: string | null | undefined): string {
  return FOLLOW_UP_BY_SERIES[reelSeriesOf(pillar)?.id ?? "on_fait_le_point"];
}

/** Phrases d'abonnement d'avant le 30/12/2026, encore dans les descriptions déjà écrites. */
const OLD_FOLLOW: [string, string][] = [
  ["Follow si t'es débutante et que tu veux perdre du gras et atteindre tes objectifs", REEL_CAPTION_FOLLOW],
  ["Follow si tu vas à la salle et que tu veux enfin atteindre tes objectifs", REEL_CAPTION_FOLLOW],
  ["Abonne-toi si tu t'es reconnue, on parle de tout ça ici", "Abonne-toi si ça t'est déjà arrivé, on parle de tout ça ici"],
];

export function postedReelCaption(script: { platform?: string | null; instagram_caption?: string | null; title?: string | null; content?: string | null; pillar?: string | null }, intro: string | null | undefined): string {
  let caption = (script.instagram_caption ?? "").trim();
  if (!caption || script.platform !== "reel") return caption;
  for (const [before, now] of OLD_FOLLOW) caption = caption.replace(before, now);
  const asks = commentAsks(caption);
  if (asks.length && !caption.includes(DM_REQUEST_LINE)) {
    const [ask, ...rest] = caption.split(/\n\s*\n/);
    // Un numéro, c'est un guide : son prix se dit avant le lien, jamais après.
    // Déjà écrit dans la description : il ne se répète pas.
    const price = asks.some((a) => /^\d+$/.test(a)) && !caption.includes(GUIDE_PRICE_LABEL) ? `${GUIDE_PRICE_LINE} ` : "";
    caption = [ask, `${price}${DM_REQUEST_LINE}`, ...rest].join("\n\n");
  }
  if (!intro) return caption;
  // Une description écrite à la main oublie souvent l'abonnement (44 reels sur 146 le 30/12/2026).
  if (!/\b(?:follow|abonne-toi)\b/i.test(caption)) {
    const [before, after] = caption.includes(intro) ? caption.split(intro) : [caption, ""];
    caption = [before.trim(), reelFollowLine(script), caption.includes(intro) ? `${intro}${after}` : ""].filter(Boolean).join("\n\n");
  }
  if (caption.includes(intro)) return caption;
  return `${caption}\n\n${intro}`;
}

const COACHING_WORDS = /muscu|à la salle(?! de)|ta salle(?! de)|séance|calorie|protéin|régime|perdre du (?:gras|ventre|poids)|maigrir|déficit|glucide|fessier|abdos|coaching|ton sport/i;

export function reelFollowLine(reel: { cta?: string | null; title?: string | null; content?: string | null; pillar?: string | null }): string {
  const series = reelSeriesOf(reel.pillar);
  const line = series ? FOLLOW_BY_SERIES[series.id] : undefined;
  const text = [reel.title, reel.content, reel.cta].filter(Boolean).join("\n");
  // Un reel sur l'argent qui compare avec la salle ne promet pas de perdre du gras.
  if (series?.id === "argent_et_travail" && line) return line;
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

const FOLLOW_LINE = /^(?:follow|abonne-toi)\b/i;

/** Une ligne d'aide (3114, médecin) n'est jamais remplacée ni perdue. */
const HEALTH_LINE = /\b3114\b|médecin|professionnel(?:le)? de santé/i;
const paragraphs = (caption: string | null | undefined) => (caption ?? "").trim().split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

/** Une demande d'écrire quelque chose n'est jamais le sujet. */
const ASK_LINE = /commente|en commentaire|écris-moi|dis-moi/i;

/**
 * Ligne de sujet d'une description : le deuxième paragraphe, s'il n'est ni
 * l'abonnement ni une ligne d'aide. Une description écrite à l'envers (le sujet
 * puis la demande) garde son sujet : sinon la demande sortait 2 fois (25/12/2026).
 */
export function captionSubject(caption: string | null | undefined): string | null {
  const [first, second] = paragraphs(caption);
  if (!second || FOLLOW_LINE.test(second) || HEALTH_LINE.test(second)) return null;
  if (!ASK_LINE.test(second)) return second;
  return ASK_LINE.test(first) ? null : first;
}

export function captionHealthLine(caption: string | null | undefined): string | null {
  return paragraphs(caption).slice(1).find((p) => HEALTH_LINE.test(p)) ?? null;
}

/**
 * Pose le sujet du reel sous la demande, avec les mots que quelqu'un taperait
 * dans la recherche Instagram (23/12/2026 : les descriptions ne disaient jamais
 * de quoi parlait la vidéo). Remplace la ligne de sujet déjà là.
 */
export function withCaptionSubject(caption: string | null | undefined, subject: string | null | undefined, health?: string | null): string | null {
  const [ask, ...rest] = paragraphs(caption);
  const line = (subject ?? "").trim();
  if (!ask) return line || null;
  const old = captionSubject(caption);
  if (line && old && old === ask) return withCaptionSubject(rest.join("\n\n"), line, health);
  const kept = line && old ? rest.slice(1) : rest;
  return [ask, line, ...kept, health && !kept.includes(health) ? health : ""].filter(Boolean).join("\n\n");
}

export const CAPTION_SUBJECT_MAX = 140;

export function captionSubjectRefusal(subject: string | null | undefined): string | null {
  const line = (subject ?? "").trim();
  if (line.length >= 20 && line.length <= CAPTION_SUBJECT_MAX && !/[#\n]/.test(line)) return null;
  return `Sujet manquant ou mal formé, rien n'est enregistré. Donne « sujet » : une phrase de 20 à ${CAPTION_SUBJECT_MAX} caractères, sans hashtag, qui dit de quoi parle le reel avec les mots que quelqu'un taperait dans la recherche Instagram. Exemple : « Pourquoi les salles de bain étaient roses dans les années 50. »`;
}
