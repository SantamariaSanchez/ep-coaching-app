import type { ScriptBullets } from "@/lib/script-bullets";

// Où se tourne un script (26/12/2026) : une transcription de créatrice qui fait
// filmer les gens chez eux le dit, on prépare la liste du jour avant, avec
// l'objet à avoir dans la main. L'image d'ouverture dit déjà tout : une machine
// ou un banc, c'est à la salle, le reste se tourne chez soi. Le Studio s'en sert
// pour enchaîner d'un coup tout ce qui se tourne à la salle.

const GYM = /(?:à la|de la|une|sa|ta) salle\b(?! de (?:cours|bain))|\bmachines?\b|\bpresse\b|\bbancs?\b|\bhip thrust\b|\btapis\b|\bles haltères\b|\bbarre (?:vide|chargée)\b|\bvestiaires?\b/i;
const HOME = /\b(?:dans (?:ton salon|ta cuisine|une chambre|ta chambre)|canapé|sous ton lit)\b/i;

/** Vrai quand l'image d'ouverture a besoin de la salle. */
export function filmedAtGym(bullets: Pick<ScriptBullets, "opening"> | null | undefined): boolean {
  const o = bullets?.opening ?? "";
  return GYM.test(o) && !HOME.test(o);
}
