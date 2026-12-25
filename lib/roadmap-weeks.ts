// Dates "calendrier" de la road map, sur des chaînes YYYY-MM-DD.
//
// Tout passe par Date.UTC : une date de calendrier n'a pas de fuseau, un
// changement d'heure ne peut donc pas la décaler d'un jour.
//
// Module pur (aucun import serveur) : utilisable côté client comme serveur.

const DAY_MS = 86_400_000;

// Garde-fou : au-delà de 10 ans, c'est presque toujours une année mal tapée
// (un champ date émet "0002-05-01" pendant la saisie de l'année). Sans borne,
// une road map pouvait compter des dizaines de milliers de semaines.
export const MAX_ROADMAP_WEEKS = 520;

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function isValidIsoDate(iso: string | null | undefined): iso is string {
  if (!iso) return false;
  const m = ISO_RE.exec(iso);
  if (!m) return false;
  const y = Number(m[1]);
  // Date.UTC interprète les années 0 à 99 comme 1900 à 1999 : on les écarte.
  if (y < 1900 || y > 2200) return false;
  return utcMsToIso(isoToUtcMs(iso)) === iso;
}

export function isoToUtcMs(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function utcMsToIso(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDaysIso(iso: string, n: number): string {
  return utcMsToIso(isoToUtcMs(iso) + n * DAY_MS);
}

/** Nombre de jours de `from` à `to` (positif si `to` est après `from`). */
export function diffDaysIso(from: string, to: string): number {
  return Math.round((isoToUtcMs(to) - isoToUtcMs(from)) / DAY_MS);
}

/** 1 = lundi ... 7 = dimanche. */
export function isoDayOfWeek(iso: string): number {
  return new Date(isoToUtcMs(iso)).getUTCDay() || 7;
}

export function mondayOfIso(iso: string): string {
  return addDaysIso(iso, 1 - isoDayOfWeek(iso));
}

export function minIso(a: string, b: string): string {
  return a <= b ? a : b;
}

export function maxIso(a: string, b: string): string {
  return a >= b ? a : b;
}

/** Nombre de semaines (lundi à dimanche) couvertes par la période, 0 si invalide. */
export function countRoadmapWeeks(start: string, end: string): number {
  if (!isValidIsoDate(start) || !isValidIsoDate(end) || end < start) return 0;
  return Math.floor(diffDaysIso(mondayOfIso(start), mondayOfIso(end)) / 7) + 1;
}

/**
 * Formate une date calendaire en français. Midi UTC + timeZone UTC : le jour
 * affiché est toujours celui de la chaîne, quel que soit le fuseau du
 * navigateur ou du serveur.
 */
export function formatIsoFr(iso: string, opts: Intl.DateTimeFormatOptions): string {
  const text = new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "UTC" }).format(
    new Date(isoToUtcMs(iso) + 12 * 3_600_000)
  );
  // « 1er mars », pas « 1 mars ».
  return text.replace(/(^| )1 (?=\p{L})/u, "$11er ");
}
