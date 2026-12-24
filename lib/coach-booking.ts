// Lien « réserver un appel » d'une cliente : celui de SON coach s'il l'a
// réglé (Paramètres), sinon l'audit EP Coaching, sur Calendly. 24/12/2026 : le
// formulaire de préqualification (15 questions, 0 réponse en 50 jours) n'est plus
// sur le chemin, comme sur le site. L'appli sert à
// plusieurs coachs : aucun lien de coach codé en dur côté cliente.
// Fichier pur, testé dans lib/__tests__/coach-booking.test.ts.

import { trackedAuditUrl } from "./source-links";

export const DEFAULT_BOOKING_URL = trackedAuditUrl("app");

/** Lien valide (https, 500 caractères max) ou null. */
export function cleanBookingUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.trim();
  if (!t || t.length > 500 || !/^https:\/\/[^\s/]+\.[^\s]+$/.test(t)) return null;
  return t;
}

export interface BookingCoach {
  booking_url?: string | null;
  full_name?: string | null;
  is_platform_owner?: boolean | null;
  is_ai_coach?: boolean | null;
}

/** Lien et libellé à montrer à la cliente pour parler à son coach. */
export function resolveBooking(coach: BookingCoach | null | undefined): { url: string; withWho: string } {
  const own = cleanBookingUrl(coach?.booking_url);
  const first = ((coach?.full_name ?? "").trim().split(/\s+/)[0] || "").trim();
  if (!coach || coach.is_ai_coach) return { url: DEFAULT_BOOKING_URL, withWho: "l'équipe EP Coaching" };
  if (own) return { url: own, withWho: first ? first : "ton coach" };
  if (coach.is_platform_owner) return { url: DEFAULT_BOOKING_URL, withWho: first || "le fondateur" };
  // Coach sans lien réglé : l'audit EP Coaching reste le défaut.
  return { url: DEFAULT_BOOKING_URL, withWho: "l'équipe EP Coaching" };
}
