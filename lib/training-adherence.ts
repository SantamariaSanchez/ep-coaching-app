// Adhésion aux séances (26/11, « je fais pas mes entraînements », processus à
// implémenter pour la personnalisation). Le rappel de 21 h disait la même
// phrase à quelqu'un qui saute une séance et à quelqu'un qui n'en fait plus
// aucune. Ici, on lit ce qui a vraiment été fait sur 14 jours par rapport à ce
// qui était prévu, et on adapte la consigne, sans culpabiliser :
//   - tenu (70 % ou plus) : rien ne change ;
//   - fragile (40 à 69 %) : la version courte quand le temps manque ;
//   - décroché (moins de 40 %) : moins de séances, un objectif tenable
//     (Mastermind : une séance courte vaut mieux qu'une séance sautée, la
//     régularité avant l'optimal). Jamais appliqué sans la personne.
// Fichier pur, testé dans lib/__tests__/training-adherence.test.ts.

export type AdherenceLevel = "tenu" | "fragile" | "decroche" | "inconnu";

export interface TrainingAdherence {
  level: AdherenceLevel;
  /** Part des séances prévues réellement faites sur 14 jours (0 à 1), null si rien n'était prévu. */
  rate: number | null;
  /** Séances par semaine à proposer (seulement si décroché). */
  suggestedPerWeek: number | null;
  /** Phrase du rappel de 21 h, adaptée. */
  reminder: string;
}

/**
 * Elle est à jour dans sa semaine : autant de séances faites depuis lundi que
 * de jours d'entraînement passés, aujourd'hui compris. Une séance avancée la
 * veille n'est pas une séance manquée.
 */
export function onTrackThisWeek(plannedDows: number[], doneSinceMonday: number, todayDow: number): boolean {
  const due = new Set(plannedDows.filter((d) => d <= todayDow)).size;
  return due > 0 && doneSinceMonday >= due;
}

export function trainingAdherence(input: { plannedPerWeek: number; done14d: number; weeksSinceStart?: number | null; label?: string }): TrainingAdherence {
  const planned14 = Math.max(0, Math.round(input.plannedPerWeek)) * 2;
  const label = input.label ? `« ${input.label} »` : "ta séance";
  const base = `Tu avais ${label} de prévu aujourd'hui, pense à la valider dans ton logbook si tu l'as faite.`;
  if (planned14 === 0) return { level: "inconnu", rate: null, suggestedPerWeek: null, reminder: base };
  // Les deux premières semaines, on observe : trop tôt pour conclure.
  if ((input.weeksSinceStart ?? 99) < 2) return { level: "inconnu", rate: Math.min(1, input.done14d / planned14), suggestedPerWeek: null, reminder: base };

  const rate = Math.min(1, input.done14d / planned14);
  if (rate >= 0.7) return { level: "tenu", rate, suggestedPerWeek: null, reminder: base };
  if (rate >= 0.4) {
    return {
      level: "fragile",
      rate,
      suggestedPerWeek: null,
      reminder: `${label[0].toUpperCase()}${label.slice(1)} n'est pas encore validée. Pas le temps ? Menu « J'ai peu de temps » : tu gardes le principal, et elle compte comme les autres.`,
    };
  }
  const perWeek = Math.max(2, Math.min(input.plannedPerWeek - 1, Math.ceil(input.done14d / 2) + 1));
  return {
    level: "decroche",
    rate,
    suggestedPerWeek: perWeek < input.plannedPerWeek ? perWeek : null,
    // Jamais de compte des séances ratées ici (25/12) : « 1 séance sur 10
    // prévues » partait tous les soirs. On propose, et la page fait le reste.
    reminder:
      perWeek < input.plannedPerWeek
        ? `Le même programme existe en ${perWeek} séances par semaine, avec tes exercices. Regarde, et garde-le si ça te va mieux en ce moment.`
        : "Demain, la version courte : 25 minutes, tu gardes le principal, et elle compte comme les autres.",
  };
}

/**
 * Elle choisit son nombre de séances : on compte avec les semaines qu'elle a
 * vraiment, pas avec celles qu'elle espère. Une séance de plus que d'habitude,
 * jamais 3 d'un coup. Rien à proposer sans vrai passé dans l'appli : au moins
 * 2 séances notées, et la première a 4 semaines ou plus.
 */
export function comfortableSessions(chosen: number, past: { done28d: number; since28d: boolean } | null): { usual: number; suggested: number } | null {
  if (!past || !past.since28d || past.done28d < 2) return null;
  const usual = Math.max(1, Math.round(past.done28d / 4));
  const suggested = Math.max(2, usual + 1);
  return suggested < chosen ? { usual, suggested } : null;
}
