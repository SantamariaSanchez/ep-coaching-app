// Grossesse et suites d'accouchement : ce que l'appli ne fait pas à la place
// d'une sage-femme ou d'un médecin. Même règle que la fiche
// « Grossesse & post-partum » (lib/medical-constraints.ts) : aucune baisse de
// calories, et leur accord avant un programme.
//
// Une seule source : la pratique « maternite » de « Mon appli »
// (user_app_setup.answers.pratique). Elle la pose à l'inscription et l'enlève
// quand elle veut. Module pur, testé dans lib/__tests__/maternity.test.ts.

export const MATERNITY = "maternite";

export function isMaternity(answers: Record<string, unknown> | null | undefined): boolean {
  const p = answers?.pratique;
  return Array.isArray(p) ? p.includes(MATERNITY) : p === MATERNITY;
}

/** Un objectif sous la dépense : refusé pendant cette période. */
export function lowersCalories(target: { phase?: string | null; calories_target?: number | null; tdee?: number | null }): boolean {
  return target.phase === "deficit" || (!!target.calories_target && !!target.tdee && target.calories_target < target.tdee - 50);
}

export const MATERNITY_FOOD_MESSAGE =
  "Enceinte ou si tu allaites, on ne baisse pas les calories. Ta sage-femme ou ton médecin te dira combien il t'en faut.";

export const MATERNITY_COACH_MESSAGE =
  "Grossesse ou post-partum : aucune baisse de calories, et l'accord de sa sage-femme ou de son médecin avant le programme.";
