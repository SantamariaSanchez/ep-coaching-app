// Les règles du Studio, réglées par le coach dans « … » puis « Réglages »
// (Emmanuel, 29/12/2026) : quand un script se corrige, quand il part à la
// corbeille, combien il y en a au plus. Rangé dans user_app_setup.answers.studio.rules,
// lu par le Studio, le connecteur Claude et le ménage du matin. Fichier pur.

export interface StudioRules {
  /** Jours sans que le script bouge avant d'être « à corriger ». */
  fix: number;
  /** Jours sans que le script bouge avant la corbeille. 0 : jamais. */
  bin: number;
  /** Nombre de scripts au plus dans le Studio, corbeille non comprise. */
  max: number;
}
export type StudioRule = keyof StudioRules;

/** La corbeille automatique ne s'allume que si le coach le choisit. */
export const DEFAULT_RULES: StudioRules = { fix: 4, bin: 0, max: 200 };

export const RULE_LIMITS: Record<StudioRule, { min: number; max: number }> = {
  fix: { min: 1, max: 60 },
  bin: { min: 0, max: 365 },
  max: { min: 1, max: 1000 },
};

function num(rule: StudioRule, v: unknown): number {
  if (v === null || v === undefined || v === "") return DEFAULT_RULES[rule];
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return DEFAULT_RULES[rule];
  return Math.min(RULE_LIMITS[rule].max, Math.max(RULE_LIMITS[rule].min, n));
}

export function cleanRules(raw: unknown): StudioRules {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<StudioRule, unknown>>;
  const fix = num("fix", r.fix);
  const bin = num("bin", r.bin);
  // On corrige avant de jeter : la corbeille passe toujours après.
  return { fix, bin: bin && bin <= fix ? fix + 1 : bin, max: num("max", r.max) };
}

/** Les règles depuis les réponses d'un coach (user_app_setup.answers). */
export function rulesFromAnswers(answers: unknown): StudioRules {
  const studio = (answers as { studio?: { rules?: unknown } } | null | undefined)?.studio;
  return cleanRules(studio?.rules);
}
