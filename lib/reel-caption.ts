/**
 * Description d'un reel : la demande dite à la caméra, une ligne vide, puis la
 * phrase d'abonnement. Une description qui demande autre chose que la vidéo
 * perd du monde (23/12/2026 : un reel disait « commente 798 », sa description
 * « commente 817 », deux guides différents).
 */
export const REEL_CAPTION_FOLLOW = "Follow si t'es débutante et que tu veux perdre du gras et atteindre tes objectifs";

export function buildReelCaption(cta: string | null | undefined): string | null {
  const ask = (cta ?? "").trim();
  if (!ask) return null;
  return `${/[.?!…]$/.test(ask) ? ask : `${ask}.`}\n\n${REEL_CAPTION_FOLLOW}`;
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
