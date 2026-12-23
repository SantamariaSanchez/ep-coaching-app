// Partie sans base de données : la seule que les composants du navigateur importent.
// La lecture en base reste dans le fichier du même nom sans « -shared ».
// Les 4 étapes du parcours d'intégration (TIMELINE dans
// app/dashboard/coach/admin/organisation/page.tsx), rendues cochables par
// candidat une fois accepté (supabase/migrations/20260817a_onboarding_
// tracking.sql) — la page Organisation ne se contente plus de décrire le
// parcours en théorie, elle suit une vraie personne dedans.
export const ONBOARDING_STEPS = [
  { key: "decouverte", label: "Découverte", when: "Semaine 1" },
  { key: "pratique_accompagnee", label: "Pratique accompagnée", when: "Semaine 2-3" },
  { key: "autonomie_encadree", label: "Autonomie encadrée", when: "Semaine 4" },
  { key: "evaluation_periode_essai", label: "Évaluation de période d'essai", when: "Mois 3" },
] as const;
export type OnboardingStepKey = (typeof ONBOARDING_STEPS)[number]["key"];

export interface OnboardingStepState {
  step_key: string;
  done: boolean;
}
