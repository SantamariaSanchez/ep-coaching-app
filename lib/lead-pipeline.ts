// Pipeline de leads configurable (Notion, Pilotage central § 3 : « étapes
// configurables, avec une base initiale raisonnable ; ne pas forcer un
// contact à travers toutes les étapes »). Le coach choisit les étapes du
// milieu (ajout, renommage, ordre, suppression) et l'action suggérée de
// chacune. Trois étapes restent fixes parce que le reste de l'appli s'appuie
// dessus : « nouveau » (entrée de tout lead capturé), « converti » et
// « perdu » (fin du suivi : plus de relance ni d'action due). Leur nom se
// change, pas leur clé. Fichier pur, client et serveur, testé.

export type StageKind = "entry" | "open" | "won" | "lost";

export interface PipelineStage {
  /** Clé stockée dans leads.status. */
  key: string;
  label: string;
  /** Action proposée tant que le coach n'en a pas écrit une. */
  suggestion?: string;
}

export const ENTRY_KEY = "nouveau";
export const WON_KEY = "converti";
export const LOST_KEY = "perdu";
const FIXED = [ENTRY_KEY, WON_KEY, LOST_KEY];

export const MAX_STAGES = 12;
const MAX_LABEL = 40;
const MAX_SUGGESTION = 120;

export const DEFAULT_PIPELINE: PipelineStage[] = [
  { key: "nouveau", label: "Nouveau", suggestion: "Envoyer le premier message" },
  { key: "contacte", label: "Contacté", suggestion: "Relancer si pas de réponse" },
  { key: "interesse", label: "Intéressé", suggestion: "Proposer l'Audit Stratégique" },
  { key: "converti", label: "Converti" },
  { key: "perdu", label: "Perdu" },
];

export function stageKind(key: string): StageKind {
  if (key === ENTRY_KEY) return "entry";
  if (key === WON_KEY) return "won";
  if (key === LOST_KEY) return "lost";
  return "open";
}

/** Clé lisible et stable tirée d'un nom (« RDV posé » → « rdv_pose »). */
export function stageKeyFromLabel(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);
}

function clean(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/**
 * Nettoie une configuration reçue (navigateur ou base). Toujours un pipeline
 * utilisable : « nouveau » en premier, « converti » puis « perdu » à la fin,
 * les étapes du milieu dans l'ordre donné, sans doublon. Une entrée vide ou
 * illisible rend le pipeline par défaut.
 */
export function sanitizePipeline(raw: unknown): PipelineStage[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_PIPELINE.map((s) => ({ ...s }));
  const byKey = new Map<string, PipelineStage>();
  const middle: string[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const label = clean(r.label, MAX_LABEL);
    const key = clean(r.key, 30) ? stageKeyFromLabel(clean(r.key, 30)) : stageKeyFromLabel(label);
    if (!key || byKey.has(key)) continue;
    const def = DEFAULT_PIPELINE.find((d) => d.key === key);
    const suggestion = clean(r.suggestion, MAX_SUGGESTION);
    const stage: PipelineStage = { key, label: label || def?.label || key };
    if (suggestion && key !== WON_KEY && key !== LOST_KEY) stage.suggestion = suggestion;
    byKey.set(key, stage);
    if (!FIXED.includes(key)) middle.push(key);
  }
  const fixed = (k: string) => byKey.get(k) ?? { ...DEFAULT_PIPELINE.find((d) => d.key === k)! };
  const keptMiddle = middle.slice(0, MAX_STAGES - FIXED.length).map((k) => byKey.get(k)!);
  return [fixed(ENTRY_KEY), ...keptMiddle, fixed(WON_KEY), fixed(LOST_KEY)];
}

export function stageLabel(pipeline: PipelineStage[], key: string | null | undefined): string {
  const k = key ?? ENTRY_KEY;
  return pipeline.find((s) => s.key === k)?.label ?? DEFAULT_PIPELINE.find((s) => s.key === k)?.label ?? k;
}

export function stageSuggestion(pipeline: PipelineStage[], key: string | null | undefined): string | null {
  return pipeline.find((s) => s.key === (key ?? ENTRY_KEY))?.suggestion ?? null;
}

export function isValidStage(pipeline: PipelineStage[], key: string): boolean {
  return pipeline.some((s) => s.key === key);
}

/**
 * Étape où ranger un lead dont l'étape n'existe plus (supprimée par le
 * coach) : l'entrée. Les étapes connues restent telles quelles.
 */
export function resolveStage(pipeline: PipelineStage[], key: string | null | undefined): string {
  return key && isValidStage(pipeline, key) ? key : ENTRY_KEY;
}

/** Étapes retirées entre deux versions : leurs leads repartent à l'entrée. */
export function removedStageKeys(before: PipelineStage[], after: PipelineStage[]): string[] {
  const kept = new Set(after.map((s) => s.key));
  return before.map((s) => s.key).filter((k) => !kept.has(k));
}
