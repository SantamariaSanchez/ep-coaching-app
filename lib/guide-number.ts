import { SOURCES } from "@/lib/source-links";

// Ouvrir un guide avec le numéro donné dans un reel (25/12/2026). Emmanuel
// répond aux commentaires à la main : celle qui regarde à minuit attendait le
// lendemain. Les vrais reels qui offrent une ressource donnent les 2 chemins :
// « écris le mot en commentaire, ou le lien est dans ma bio ».
// La règle des guides ne change pas : 1 numéro, 1 guide, puis l'email. Aucun
// titre ni aucune liste n'apparaît ici. Fichier pur, testé.

/** Le numéro écrit dans la case, « n° 577 » ou « 577 » ; null si ce n'en est pas un. */
export function typedGuideNumber(raw: string | null | undefined): string | null {
  const digits = (raw ?? "").replace(/^\s*(?:n\s*[°o]|#)\s*/i, "").replace(/\s+/g, "");
  return /^\d{1,4}$/.test(digits) ? digits.padStart(3, "0") : null;
}

/** Réseau d'origine gardé d'une page à l'autre ; Instagram par défaut, les numéros viennent des reels. */
export function guideSource(src: string | null | undefined): string {
  return SOURCES[(src ?? "").toLowerCase()] ?? "instagram";
}

/** Où envoyer après la case : le lien suivi du guide, ou la page des guides avec un mot d'explication. */
export function guideNumberTarget(raw: string | null | undefined, src?: string | null): string {
  const number = typedGuideNumber(raw);
  return number ? `/g/${number}?src=${guideSource(src)}` : `/ressources?numero=${encodeURIComponent((raw ?? "").trim().slice(0, 12))}`;
}
