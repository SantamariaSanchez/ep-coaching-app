// Règles du compte gratuit, rassemblées ici et nulle part ailleurs.
//
// Pourquoi ces limites existent (demande du 2026-09-08) : "c'est tellement
// toute l'appli gratuite et énormément de valeur que du coup le lead lambda ne
// voit même pas la valeur incroyable que je lui offre et donc ne prend pas
// d'appel". Le gratuit passe donc d'un accès illimité à une période d'essai
// bornée : soit la personne saisit l'opportunité, soit son accès s'arrête.
//
// Choix arbitrés explicitement le 2026-09-08 :
//   - à la fin des 2 mois, le compte est VERROUILLÉ, pas supprimé : les données
//     restent et l'accès se rouvre dès qu'un coach est pris. Réversible.
//   - la suppression n'intervient que sur inactivité totale (60 jours sans la
//     moindre connexion), et jamais sans avoir prévenu deux fois avant.

import type { AccessType } from "@/utils/auth-client";

/** Durée du compte gratuit, en jours. */
export const FREE_TIER_DAYS = 60;

/** Jours sans aucune connexion avant suppression du compte. */
export const INACTIVITY_DELETE_DAYS = 60;
/** Premiers et seconds avertissements avant suppression, en jours d'inactivité. */
export const INACTIVITY_WARN_DAYS = [40, 55] as const;

/**
 * Avertissements de fin de période gratuite pour un membre ACTIF (qui ouvre
 * l'appli, contrairement à INACTIVITY_WARN_DAYS qui cible celui qui ne
 * revient jamais). En jours écoulés depuis free_tier_started_at : à 7 jours
 * puis 1 jour du verrou (FREE_TIER_DAYS = 60).
 */
export const EXPIRY_WARN_DAYS = [FREE_TIER_DAYS - 7, FREE_TIER_DAYS - 1] as const;

/** Entre le dernier avertissement et la suppression, au moins ce délai. */
export const INACTIVITY_LAST_CHANCE_DAYS = INACTIVITY_DELETE_DAYS - INACTIVITY_WARN_DAYS[1];

/** Rangés dans app_metadata du compte (écrit par le serveur seul). */
export interface InactivityWarning {
  /** 1 : premier avertissement parti, 2 : le dernier aussi. */
  n: 1 | 2;
  le: string;
}

/**
 * Ce qu'il faut faire d'un compte gratuit qui n'ouvre plus l'appli. Un
 * avertissement envoyé avant la dernière ouverture ne compte plus : revenir
 * une fois remet tout à zéro. Jamais de suppression sans les 2 avertissements,
 * même si un envoi a échoué ou si la tâche n'a pas tourné pendant des semaines.
 */
export function inactivityStep(
  lastOpened: string | null | undefined,
  warning: InactivityWarning | null | undefined,
  now: Date = new Date()
): { step: "premier" | "dernier" | "supprimer" | null; days: number } {
  const opened = lastOpened ? new Date(lastOpened) : null;
  if (!opened || Number.isNaN(opened.getTime())) return { step: null, days: 0 };
  const days = Math.max(0, daysBetween(opened, now));
  const warnedAt = warning ? new Date(warning.le) : null;
  const sent = warnedAt && warnedAt > opened ? warning!.n : 0;
  const waited = sent > 0 && daysBetween(warnedAt!, now) >= INACTIVITY_LAST_CHANCE_DAYS;

  if (sent === 0) return { step: days >= INACTIVITY_WARN_DAYS[0] ? "premier" : null, days };
  if (!waited) return { step: null, days };
  if (sent === 1) return { step: days >= INACTIVITY_WARN_DAYS[1] ? "dernier" : null, days };
  return { step: days >= INACTIVITY_DELETE_DAYS ? "supprimer" : null, days };
}

export interface FreeTierProfile {
  free_tier_started_at?: string | null;
  locked_at?: string | null;
  subscription_status?: string | null;
  role?: string | null;
}

export interface FreeTierStatus {
  /** Vrai uniquement pour un membre gratuit soumis à la limite de durée. */
  applies: boolean;
  daysLeft: number;
  daysUsed: number;
  expired: boolean;
  locked: boolean;
}

function daysBetween(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / 86_400_000);
}

/**
 * État de la période gratuite. Les coachs et les clients accompagnés ne sont
 * jamais concernés : `applies` vaut false et tout le reste est neutre.
 */
export function freeTierStatus(
  profile: FreeTierProfile | null | undefined,
  accessType: AccessType,
  now: Date = new Date()
): FreeTierStatus {
  const neutral: FreeTierStatus = {
    applies: false,
    daysLeft: FREE_TIER_DAYS,
    daysUsed: 0,
    expired: false,
    locked: false,
  };
  if (!profile || accessType !== "membre_gratuit") return neutral;

  // Sans date de départ (compte créé avant la migration et non rétro-rempli),
  // on n'enferme personne : mieux vaut laisser l'accès ouvert qu'exclure à tort.
  if (!profile.free_tier_started_at) return neutral;

  const started = new Date(profile.free_tier_started_at);
  if (Number.isNaN(started.getTime())) return neutral;

  const daysUsed = Math.max(0, daysBetween(started, now));
  const daysLeft = Math.max(0, FREE_TIER_DAYS - daysUsed);
  const expired = daysUsed >= FREE_TIER_DAYS;

  return {
    applies: true,
    daysUsed,
    daysLeft,
    expired,
    // `locked_at` est posé par le cron, mais l'échéance seule suffit à verrouiller :
    // sinon un compte échu resterait ouvert jusqu'au prochain passage du cron.
    locked: expired || !!profile.locked_at,
  };
}

/**
 * L'email à envoyer avant le verrou : un seul par palier (7 jours, puis 1 jour).
 * Répété tous les 3 jours, « il te reste 7 jours » partait encore à 4 jours.
 */
export function expiryStep(status: FreeTierStatus, warnedAt: string | null | undefined, now: Date = new Date()): "premier" | "dernier" | null {
  if (!status.applies || status.expired) return null;
  const warnedOn = warnedAt ? status.daysUsed - Math.max(0, daysBetween(new Date(warnedAt), now)) : -1;
  if (status.daysUsed >= EXPIRY_WARN_DAYS[1]) return warnedOn >= EXPIRY_WARN_DAYS[1] ? null : "dernier";
  if (status.daysUsed >= EXPIRY_WARN_DAYS[0]) return warnedOn >= EXPIRY_WARN_DAYS[0] ? null : "premier";
  return null;
}

/** Message d'échéance affiché au membre, calibré selon ce qu'il lui reste. */
export function freeTierUrgencyLabel(status: FreeTierStatus): string | null {
  if (!status.applies) return null;
  if (status.locked) return "Ton accès gratuit est terminé";
  if (status.daysLeft <= 7) return `Plus que ${status.daysLeft} jour${status.daysLeft > 1 ? "s" : ""} d'accès gratuit`;
  if (status.daysLeft <= 21) return `${status.daysLeft} jours d'accès gratuit restants`;
  return null;
}
