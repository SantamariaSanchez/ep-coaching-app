import { answerFromNote } from "./guide-answer";

// CRM (chantier « Suite intégrée », 16/12/2026) : un lead contacté ou
// intéressé qui n'a plus bougé depuis quelques jours se perd. On le remonte
// « à relancer », sans nouvelle colonne : la date du dernier changement de
// statut (status_updated_at) suffit.

export const FOLLOW_UP_DAYS = 3;

/**
 * Au-delà, plus de relance : on ne s'acharne pas sur un silence. Règle
 * Mastermind (page 04, « Conversations Instagram avec des prospects ») :
 * aucune relance après deux semaines ; confirmée par la transcription sur
 * les DM (17/12) : un message, une seule relance, puis on passe à autre chose,
 * car une pile de messages sans réponse fait pression. Le lead reste ouvert :
 * elle revient quand elle veut, le coach le classe s'il le souhaite.
 */
export const FOLLOW_UP_MAX_DAYS = 14;

/** Silence entre FOLLOW_UP_DAYS et FOLLOW_UP_MAX_DAYS jours (bornes : plus vieux que min, pas plus vieux que max). */
export function inFollowUpWindow(lastMoveIso: string, now: Date, days = FOLLOW_UP_DAYS, maxDays = FOLLOW_UP_MAX_DAYS): boolean {
  const t = new Date(lastMoveIso).getTime();
  return t < now.getTime() - days * 86_400_000 && t >= now.getTime() - maxDays * 86_400_000;
}

/** Slug des leads venus de l'inscription newsletter (voir lib/newsletter-lead.ts). */
export const NEWSLETTER_LEAD_SLUG = "newsletter";

/** Slug des leads venus d'une inscription gratuite à l'appli (lib/client-signup-core.ts). */
export const APP_SIGNUP_LEAD_SLUG = "appli";

/** Slug des leads venus d'un formulaire de candidature (préqualification). */
export const FORM_LEAD_SLUG = "formulaire";

/** Slug des leads venus d'une réservation d'Audit Stratégique sur Calendly. */
export const AUDIT_LEAD_SLUG = "audit";

/** Slug des leads venus du diagnostic (/diagnostic). */
export const DIAGNOSTIC_LEAD_SLUG = "diagnostic";

/** Libellés des points d'entrée qui ne sont pas des guides (page Leads). */
export const NON_GUIDE_LEAD_LABELS: Record<string, string> = {
  [NEWSLETTER_LEAD_SLUG]: "Newsletter",
  [APP_SIGNUP_LEAD_SLUG]: "Inscription à l'appli",
  [FORM_LEAD_SLUG]: "Formulaire de candidature",
  [AUDIT_LEAD_SLUG]: "Réservation d'Audit Stratégique",
  [DIAGNOSTIC_LEAD_SLUG]: "Diagnostic",
};

/** Leads qui ne viennent pas d'un guide : pas de séquence « après un guide », pas de titre de guide dans la relance. */
export function isNonGuideLead(slug: string | null | undefined): boolean {
  return !!slug && slug in NON_GUIDE_LEAD_LABELS;
}

export interface FollowUpLead {
  status: string | null;
  created_at: string;
  status_updated_at: string | null;
}

export function leadsToFollowUp<L extends FollowUpLead>(leads: L[], now: Date, days = FOLLOW_UP_DAYS): L[] {
  return leads
    .filter((l) => (l.status === "contacte" || l.status === "interesse") && inFollowUpWindow(l.status_updated_at ?? l.created_at, now, days))
    .sort((a, b) => new Date(a.status_updated_at ?? a.created_at).getTime() - new Date(b.status_updated_at ?? b.created_at).getTime());
}

/** Lead à relancer aujourd'hui (même règle que leadsToFollowUp, pour une seule ligne). */
export function isDueForFollowUp(l: FollowUpLead, now: Date, days = FOLLOW_UP_DAYS): boolean {
  return leadsToFollowUp([l], now, days).length === 1;
}

/**
 * Message de relance prêt à envoyer (le coach le relit et l'envoie lui-même :
 * rien ne part automatiquement). Court, sans pression, un seul appel à l'action.
 */
export function followUpMessage(opts: { coachName?: string | null; guideTitle?: string | null; bookingUrl: string }): { subject: string; body: string } {
  const who = (opts.coachName ?? "").trim().split(" ")[0];
  const hi = `Salut, c'est ${who || "l'équipe"} d'EP Coaching.`;
  const guide = (opts.guideTitle ?? "").trim();
  const ctx = guide ? `Tu avais pris le guide « ${guide} ». Quelle question t'est venue en le lisant ?` : "On avait échangé il y a quelques jours. Tu en es où ?";
  return {
    subject: guide ? `Ton guide « ${guide} »` : "On en est où ?",
    body: `${hi}\n\n${ctx}\n\nSi tu veux qu'on regarde ta situation ensemble, l'Audit Stratégique dure 30 minutes et il est sans frais :\n${opts.bookingUrl}\n\nEt si ce n'est pas le moment, dis-le-moi simplement, aucun souci.`,
  };
}

/**
 * Premier contact à la main : une personne arrivée depuis moins de deux semaines
 * et jamais contactée. Tant qu'il y a peu de leads, chaque réponse apprend ce
 * qu'elle veut vraiment, mieux qu'un écran de plus. Un audit réservé a déjà son
 * rendez-vous, une newsletter n'a rien demandé.
 */
export function isDueForFirstMessage(l: FollowUpLead & { lead_magnet_slug: string | null; email?: string | null }, now: Date): boolean {
  if ((l.status ?? "nouveau") !== "nouveau" || !l.email) return false;
  if (l.lead_magnet_slug === NEWSLETTER_LEAD_SLUG || l.lead_magnet_slug === AUDIT_LEAD_SLUG) return false;
  return inFollowUpWindow(l.created_at, now, 0);
}

/** Message de premier contact : une seule question, aucune offre. Le coach le relit et l'envoie. */
export function firstMessage(opts: { coachName?: string | null; guideTitle?: string | null; note?: string | null }): { subject: string; body: string } {
  const who = (opts.coachName ?? "").trim().split(" ")[0];
  const guide = (opts.guideTitle ?? "").trim();
  return {
    subject: guide ? `Ton guide « ${guide} »` : "Bienvenue",
    body: `Salut, c'est ${who || "l'équipe"} d'EP Coaching.\n\n${guide ? `J'ai vu que tu avais pris le guide « ${guide} ».` : "J'ai vu que tu venais de t'inscrire."} ${answerFromNote(opts.note)?.opener ?? "Qu'est-ce qui te bloque le plus en ce moment ?"}\n\nRéponds directement à ce mail, c'est moi qui lis.`,
  };
}

/** Combien de personnes attendent un message aujourd'hui (accueil du coach). */
export function leadsToWrite<L extends FollowUpLead & { lead_magnet_slug: string | null; email?: string | null }>(leads: L[], now: Date): L[] {
  return leads.filter((l) => isDueForFirstMessage(l, now) || isDueForFollowUp(l, now));
}

/**
 * Rappel du matin au fondateur (passage quotidien de l'assistant coach) :
 * null s'il n'y a personne à relancer, pour ne jamais envoyer de rappel vide.
 */
export function followUpReminder(count: number): { title: string; body: string; url: string } | null {
  if (count <= 0) return null;
  return {
    title: count === 1 ? "1 lead à relancer" : `${count} leads à relancer`,
    body: `Sans nouvelles depuis ${FOLLOW_UP_DAYS} jours ou plus. Le message de relance est prêt dans Leads, tu n'as qu'à le relire et l'envoyer. Une seule relance : après ${FOLLOW_UP_MAX_DAYS} jours de silence, on la laisse revenir d'elle-même.`,
    url: "/dashboard/coach/admin/leads",
  };
}

export function mailtoLink(email: string, m: { subject: string; body: string }): string {
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
}
