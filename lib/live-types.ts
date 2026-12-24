// Pure types/constants, free of any supabase imports — safe to import from
// client components. utils/live-events.ts (server-only data fetching) also
// re-exports these for server-side callers.

export type LiveType =
  | "1to1"
  | "webinaire"
  | "qna"
  | "audit"
  | "checkin_hebdo"
  | "acces_direct"
  | "atelier";
export type LiveStatus = "scheduled" | "cancelled" | "ended";

// Types qui restent des échanges 1 pair (un seul client invité), par
// opposition aux lives de groupe (webinaire/qna/atelier) qui ont un RSVP.
export const ONE_TO_ONE_TYPES: LiveType[] = ["1to1", "audit", "checkin_hebdo", "acces_direct"];

export function isOneToOneType(type: LiveType): boolean {
  return ONE_TO_ONE_TYPES.includes(type);
}

export const ALL_LIVE_TYPES: LiveType[] = [
  "1to1", "checkin_hebdo", "audit", "acces_direct", "atelier", "webinaire", "qna",
];

export function isLiveType(value: string): value is LiveType {
  return (ALL_LIVE_TYPES as string[]).includes(value);
}

export interface LiveEvent {
  id: string;
  host_id: string;
  title: string;
  description: string | null;
  type: LiveType;
  invited_client_id: string | null;
  invited_client_name: string | null;
  room_slug: string;
  starts_at: string;
  duration_minutes: number;
  status: LiveStatus;
  created_at: string;
  /** Notes du coach écrites après coup — compense l'absence de rediff, et
   * sert aussi de livrable pour un audit stratégique (ex. plan C.A.R.V.). */
  recap: string | null;
  /** Intervenant invité pour un atelier (spécialiste externe), le cas échéant. */
  guest_name: string | null;
  /** Nombre de clients ayant confirmé leur présence (lives de groupe uniquement). */
  rsvp_count?: number;
  /** Le client courant a-t-il confirmé sa présence ? */
  has_rsvped?: boolean;
}

export const LIVE_TYPE_LABELS: Record<LiveType, string> = {
  "1to1": "Appel",
  checkin_hebdo: "Suivi de la semaine",
  audit: "Audit",
  acces_direct: "Point rapide",
  atelier: "Atelier",
  webinaire: "Présentation",
  qna: "Questions",
};

// Comment chaque type se réserve :
//  - self-service           : elle choisit un créneau libre du coach
//  - recurring-self-service : pareil, le même créneau 8 semaines de suite
//  - coach-scheduled        : le coach programme, elle dit si elle vient
//  - flash-request          : elle envoie une question, le coach cale 15 min
export type LiveBookingMode = "self-service" | "recurring-self-service" | "coach-scheduled" | "flash-request";

export interface LiveTypeInfo {
  /** Une seule phrase, dite à la cliente. */
  line: string;
  bookingMode: LiveBookingMode;
  defaultDuration: number;
}

export const LIVE_TYPE_INFO: Record<LiveType, LiveTypeInfo> = {
  "1to1": { line: "Tu choisis ton créneau, on en parle en vidéo.", bookingMode: "self-service", defaultDuration: 30 },
  checkin_hebdo: { line: "Le même créneau chaque semaine, réservé pour 8 semaines.", bookingMode: "recurring-self-service", defaultDuration: 30 },
  audit: { line: "On reprend tout : tes séances, ton assiette, ta semaine.", bookingMode: "coach-scheduled", defaultDuration: 60 },
  acces_direct: { line: "15 minutes pour une question qui ne peut pas attendre.", bookingMode: "flash-request", defaultDuration: 15 },
  atelier: { line: "On apprend une chose ensemble, en direct.", bookingMode: "coach-scheduled", defaultDuration: 60 },
  webinaire: { line: "Ton coach présente, tu poses tes questions dans le chat.", bookingMode: "coach-scheduled", defaultDuration: 45 },
  qna: { line: "Tu viens avec tes questions, ton coach y répond en direct.", bookingMode: "coach-scheduled", defaultDuration: 45 },
};

export function generateRoomSlug(): string {
  return `epcoaching-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

// Même fenêtre que components/live/LiveList.tsx : le
// bouton "Rejoindre" n'est affiché que dans cette fenêtre, mais rien ne
// vérifiait côté serveur qu'on ne rentre pas directement par l'URL en
// dehors de la fenêtre (avant l'heure, ou bien après que l'appel soit fini).
export function isWithinJoinWindow(event: Pick<LiveEvent, "starts_at" | "duration_minutes">, now = Date.now()): boolean {
  const start = new Date(event.starts_at).getTime();
  const joinOpensAt = start - 10 * 60 * 1000;
  const joinClosesAt = start + event.duration_minutes * 60 * 1000 + 30 * 60 * 1000;
  return now >= joinOpensAt && now <= joinClosesAt;
}
