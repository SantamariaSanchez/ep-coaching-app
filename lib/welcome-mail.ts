// Le mail du premier jour : 3 choses à faire, vraies pour CETTE personne.
// Avant le 25/12/2026, il demandait à tout le monde de se peser et annonçait une
// séance prête, même à une personne qui venait de signaler un trouble alimentaire,
// à une femme enceinte ou à une cliente dont le coach n'avait encore rien fait.
// Module pur : testé dans lib/__tests__/welcome-mail.test.ts.

export interface WelcomeFacts {
  /** L'appli lui demande son poids (lib/tracking-profile.ts). */
  weighs: boolean;
  /** Trouble alimentaire signalé : ni poids, ni repas à noter. */
  quiet: boolean;
  /** Enceinte ou jeune maman. */
  maternity: boolean;
  /** Un programme est déjà posé. */
  hasProgram: boolean;
  /** Une diète est déjà posée : ses repas se valident en un tap. */
  hasDiet: boolean;
  /** Accompagnée par un coach, qui fait son programme. */
  coached: boolean;
}

export interface WelcomeStep { title: string; text: string }

export function welcomeSteps(f: WelcomeFacts): WelcomeStep[] {
  const morning: WelcomeStep = f.weighs && !f.quiet
    ? { title: "Ton bilan du matin.", text: "Ton poids et ton sommeil, 20 secondes." }
    : { title: "Ton bilan du jour.", text: "Ton sommeil et ta forme, 20 secondes." };
  const session: WelcomeStep = f.maternity
    ? { title: "Tes séances adaptées.", text: "Montre-les à ta sage-femme ou à ton médecin avant de commencer." }
    : f.hasProgram
      ? { title: "Ta séance du jour.", text: "Elle est déjà dans l'onglet Training : tu ouvres, tu suis." }
      : f.coached
        ? { title: "Ton programme.", text: "Ton coach le prépare avec tes réponses, tu le trouveras dans l'onglet Training." }
        : { title: "Ton programme.", text: "Il se fait en 1 minute dans l'onglet Training." };
  const food: WelcomeStep = f.quiet
    ? { title: "Tes pas.", text: "Une marche que t'aimes bien, à ton rythme." }
    : f.hasDiet
      ? { title: "Tes repas.", text: "Ils sont dans l'onglet Diète, tu les valides en un tap." }
      : { title: "Tes repas.", text: "Tu les écris en une phrase, comme tu parles." };
  return [morning, session, food];
}

/** Le rappel du matin, selon ce que l'appli lui demande vraiment. null : rien à demander. */
export function morningReminderText(p: { weighs: boolean; sleep: boolean }): string | null {
  if (p.weighs && p.sleep) return "Ton poids et ton sommeil, 20 secondes.";
  if (p.weighs) return "Ta pesée du jour, 10 secondes.";
  if (p.sleep) return "Ton sommeil de cette nuit, 10 secondes.";
  return null;
}
