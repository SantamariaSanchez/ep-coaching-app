import type { ClientIntake } from "@/utils/client-intake";
import type { LibraryExercise } from "@/utils/exercise-library";
import type { RoadmapPhase, RoadmapObjective } from "@/utils/roadmap";
import { isHomeMovement, movementOf } from "@/lib/exercise-catalogue";
import { getEquipmentType, type EquipmentType } from "@/lib/exercise-library-content";
import { exerciseFeasible, hasGymStations, templateFor as gymTemplateFor } from "@/lib/gym-equipment";
import {
  computeMacroTargets,
  lowForHeight,
  restSecondsFor,
  sessionSetBudget,
  weeklySetsForMuscle,
  PRIORITY_MUSCLE_RULES,
  weeklySetsCeilingFor,
  recoveryStatusFrom,
  SMALL_MUSCLE_GROUPS,
  type RecoveryStatus,
  type TrainingLevel,
} from "@/lib/coaching-knowledge";
import { deficitAllowed, eatingSafetyLevel, type EatingRelation } from "@/lib/eating-safety";
import {
  crossGroupCandidates,
  injuryAvoidKeywords,
  isHeavyLift,
  isTrainingExercise,
  mentionedInText,
  rankCandidates,
  type SlotCategory,
  normalizeFr,
} from "@/lib/exercise-selection";

// ── Accès matériel réel du client ───────────────────────────────────────────
// Racine du bug remonté : rien dans l'app ne savait si un client s'entraîne
// en salle ou à la maison, donc les suggestions (et le picker manuel)
// proposaient des machines à des clients qui n'ont jamais mis les pieds
// dans une salle. Un seul point de vérité ici, réutilisé par le générateur
// de suggestions ET par la vérification de conflit du constructeur manuel.

export type TrainingAccess = NonNullable<ClientIntake["training_access"]>;

export const TRAINING_ACCESS_LABELS: Record<TrainingAccess, string> = {
  salle: "en salle de sport",
  domicile_equipe: "à la maison, avec du matériel",
  domicile_minimal: "à la maison, sans matériel",
};

const ALL_EQUIPMENT_TYPES: EquipmentType[] = ["machine", "poulie", "poids_libre", "poids_du_corps", "autre"];

export function allowedEquipmentTypes(access: ClientIntake["training_access"]): EquipmentType[] {
  if (access === "salle") return ALL_EQUIPMENT_TYPES;
  if (access === "domicile_equipe") return ["poids_libre", "poids_du_corps", "autre"];
  if (access === "domicile_minimal") return ["poids_du_corps", "autre"];
  // Fiche pas encore renseignée : ne rien filtrer plutôt que de bloquer à
  // tort (comportement identique à avant l'ajout du champ).
  return ALL_EQUIPMENT_TYPES;
}

/**
 * Rien d'enregistré, mais on sait où : « sans rien » est un matériel vide, « chez
 * moi avec du matériel » est haltères, banc et élastiques. Sinon un élastique ou
 * une barre que la personne n'a pas revient dans ses séances.
 */
function equipmentAt(access: ClientIntake["training_access"], gymEquipment: readonly string[] | null | undefined): readonly string[] | null {
  if (gymEquipment) return gymEquipment;
  if (access === "domicile_minimal") return [];
  return access === "domicile_equipe" ? (gymTemplateFor("home_gym")?.equipment ?? null) : null;
}

// ── Phase inference ──────────────────────────────────────────────────────────

export type InferredPhase = "deficit" | "maintenance" | "surplus";

export function inferPhase(intake: ClientIntake): InferredPhase {
  const text = `${intake.goal_3_months ?? ""} ${intake.goal_12_months ?? ""}`.toLowerCase();
  if (/sec|sèch|deficit|défic|maigr|perte/.test(text)) return "deficit";
  if (/massif|prise|surplus|gain|muscl/.test(text)) return "surplus";
  return "maintenance";
}

export function ageFromDateOfBirth(dob: string): number {
  const diff = Date.now() - new Date(dob).getTime();
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
}

// "Plus de 90 min" / "60-90 min" / "45 min" → minutes numériques, sinon 60.
export function parseSessionDuration(text: string | null): number {
  if (!text) return 60;
  const numbers = text.match(/\d+/g);
  if (!numbers) return 60;
  const nums = numbers.map(Number);
  return nums.length > 1 ? Math.round((nums[0] + nums[1]) / 2) : nums[0];
}

// ── Nutrition targets — reproduit exactement la formule de NutritionForm.tsx
// (Mifflin-St Jeor + EAT + NEAT + TEF) côté serveur pour l'auto-génération.

export interface GeneratedNutritionTargets {
  calories: number;
  proteins: number;
  carbs: number;
  fats: number;
  tdee: number;
  bmr: number;
  /** Phase réellement appliquée : peut différer de celle demandée par prudence. */
  phaseApplied: InferredPhase;
  /** Pourquoi la phase demandée a été remplacée, le cas échéant (jamais montré tel quel à un client). */
  note: string | null;
}

export function computeNutritionTargets(params: {
  gender: "Homme" | "Femme" | "Autre" | null;
  weightKg: number;
  heightCm: number;
  age: number;
  sessionsPerWeek: number;
  sessionDurationMin: number;
  stepsPerDay: number;
  phase: InferredPhase;
  /** Niveau d'entraînement : un profil avancé a un déficit plus prudent (15 %). */
  level?: TrainingLevel;
  /** Relation à l'alimentation déclarée : « actuel » ou « incertain » interdit tout déficit chiffré. */
  eatingRelation?: EatingRelation | null;
}): GeneratedNutritionTargets {
  const { weightKg: w, heightCm: h, age: a } = params;
  const bmr = params.gender === "Femme" ? 10 * w + 6.25 * h - 5 * a - 161 : 10 * w + 6.25 * h - 5 * a + 5;

  const kcalPerHour = 45; // "Musculation" par défaut — cohérent avec l'app coaching muscu
  const eat = (kcalPerHour * (params.sessionDurationMin / 60) * params.sessionsPerWeek) / 7;
  const neat = params.stepsPerDay * 0.04;
  const tef = 0.1 * (bmr + eat + neat);
  const tdee = bmr + eat + neat + tef;

  // Sécurité d'abord : pas de déficit chiffré en cas de signal de trouble
  // alimentaire (lib/eating-safety.ts). Aucun traitement lié à l'âge : le
  // bilan énergétique dépend de la dépense et de l'apport.
  let phase = params.phase;
  let note: string | null = null;
  if (phase === "deficit") {
    if (!deficitAllowed(eatingSafetyLevel(params.eatingRelation))) {
      phase = "maintenance";
      note = "Relation à l'alimentation signalée : maintenance proposée, aucun déficit chiffré.";
    } else if (lowForHeight(w, h)) {
      phase = "maintenance";
      note = "Poids déjà bas pour sa taille : maintenance proposée, aucun déficit.";
    }
  }

  // Ajustement en % de la maintenance, protéines et lipides au poids de
  // corps, glucides = le reste (règles partagées : lib/coaching-knowledge.ts).
  const { calories, proteins, fats, carbs } = computeMacroTargets({ weightKg: w, heightCm: h, gender: params.gender, tdee, phase, level: params.level });

  return { calories, proteins, carbs, fats, tdee: Math.round(tdee), bmr: Math.round(bmr), phaseApplied: phase, note };
}

// ── Programme d'entraînement — split par nombre de séances/semaine ──────────

type SlotPriority = 1 | 2 | 3;

interface Slot {
  group: string;
  category: SlotCategory;
  /** 1 : indispensable, 2 : utile, 3 : retiré en premier quand le temps manque. */
  priority: SlotPriority;
}

interface DayTemplate {
  label: string;
  slots: Slot[];
}

const c = (group: string, priority: SlotPriority): Slot => ({ group, category: "compose", priority });
const i = (group: string, priority: SlotPriority): Slot => ({ group, category: "isolation", priority });

const PEC = "Pectoraux";
const BACK = "Dos";
const SHO = "Épaules";
const BIC = "Biceps";
const TRI = "Triceps";
const QUA = "Quadriceps";
const HAM = "Ischio-jambiers";
const GLU = "Fessiers";
const CAL = "Mollets";
const ABD = "Abdominaux";

// Un split par nombre de séances. Règles : composés d'abord puis isolation,
// groupes prioritaires en premier, chaque grand muscle revient deux fois par
// semaine dès 3 séances (le Mastermind enseigne 2 à 3 ; à volume égal, la
// fréquence est surtout une question de préférence et de récupération).
// À 2 séances, tout le corps est travaillé à chaque fois.
const SPLIT_TEMPLATES: Record<number, DayTemplate[]> = {
  2: [
    { label: "Corps entier A", slots: [c(QUA, 1), c(PEC, 1), c(BACK, 1), i(HAM, 1), i(SHO, 2), i(TRI, 3)] },
    { label: "Corps entier B", slots: [c(HAM, 1), c(BACK, 1), c(PEC, 1), c(GLU, 2), i(QUA, 2), i(BIC, 3)] },
  ],
  3: [
    { label: "Haut du corps", slots: [c(PEC, 1), c(BACK, 1), c(SHO, 2), i(SHO, 2), i(BIC, 2), i(TRI, 2)] },
    { label: "Bas du corps", slots: [c(QUA, 1), c(HAM, 1), c(GLU, 2), i(HAM, 2), i(CAL, 3), i(QUA, 3)] },
    { label: "Corps entier", slots: [c(QUA, 1), c(BACK, 1), c(PEC, 1), i(HAM, 1), i(SHO, 2), i(TRI, 3)] },
  ],
  4: [
    { label: "Haut du corps A", slots: [c(PEC, 1), c(BACK, 1), c(SHO, 2), i(PEC, 2), i(TRI, 2), i(BIC, 2)] },
    { label: "Bas du corps A", slots: [c(QUA, 1), c(HAM, 1), c(GLU, 2), i(QUA, 2), i(CAL, 3)] },
    { label: "Haut du corps B", slots: [c(BACK, 1), c(PEC, 1), i(SHO, 1), i(BACK, 2), i(BIC, 2), i(TRI, 2)] },
    { label: "Bas du corps B", slots: [c(GLU, 1), c(QUA, 1), i(HAM, 1), i(HAM, 2), i(CAL, 3)] },
  ],
  5: [
    { label: "Push", slots: [c(PEC, 1), c(SHO, 1), i(PEC, 2), i(SHO, 2), i(TRI, 2)] },
    { label: "Pull", slots: [c(BACK, 1), c(BACK, 1), i(BIC, 2), i(SHO, 2)] },
    { label: "Legs", slots: [c(QUA, 1), c(HAM, 1), c(GLU, 2), i(HAM, 2), i(CAL, 3)] },
    { label: "Haut du corps", slots: [c(PEC, 1), c(BACK, 1), i(SHO, 2), i(BIC, 2), i(TRI, 2)] },
    { label: "Bas du corps", slots: [c(QUA, 1), c(GLU, 1), i(HAM, 1), i(QUA, 2), i(CAL, 3)] },
  ],
  6: [
    { label: "Push A", slots: [c(PEC, 1), c(SHO, 1), i(PEC, 2), i(TRI, 2), i(SHO, 2)] },
    { label: "Pull A", slots: [c(BACK, 1), c(BACK, 1), i(BIC, 2), i(SHO, 2)] },
    { label: "Legs A", slots: [c(QUA, 1), c(HAM, 1), c(GLU, 2), i(CAL, 3)] },
    { label: "Push B", slots: [c(PEC, 1), c(SHO, 1), i(SHO, 2), i(TRI, 2), i(PEC, 2)] },
    { label: "Pull B", slots: [c(BACK, 1), i(BACK, 2), i(BIC, 2), i(SHO, 2)] },
    { label: "Legs B", slots: [c(GLU, 1), c(QUA, 1), i(HAM, 1), i(QUA, 2), i(CAL, 3)] },
  ],
};

// Chez soi sans matériel : une dizaine de mouvements existent, jamais pour les
// bras ni les épaules. Les modèles de salle donnaient des séances de 2
// exercices, 8 à 15 minutes au lieu des 45 demandées (25/12/2026).
const HOME_LOWER_A: Slot[] = [c(QUA, 1), c(GLU, 1), i(HAM, 1), i(CAL, 2)];
const HOME_LOWER_B: Slot[] = [c(GLU, 1), c(QUA, 1), i(HAM, 1), i(CAL, 2)];
const HOME_UPPER: Slot[] = [c(PEC, 1), c(BACK, 1), i(ABD, 1)];
const HOME_FULL_A: Slot[] = [c(QUA, 1), c(PEC, 1), c(BACK, 1), i(HAM, 1), i(ABD, 2)];
const HOME_FULL_B: Slot[] = [c(GLU, 1), c(BACK, 1), c(PEC, 1), c(QUA, 2), i(CAL, 3)];
const HOME_TEMPLATES: Record<number, DayTemplate[]> = {
  2: [{ label: "Corps entier A", slots: HOME_FULL_A }, { label: "Corps entier B", slots: HOME_FULL_B }],
  3: [{ label: "Corps entier A", slots: HOME_FULL_A }, { label: "Corps entier B", slots: HOME_FULL_B }, { label: "Corps entier C", slots: [c(GLU, 1), c(PEC, 1), c(BACK, 1), i(HAM, 1), i(ABD, 2)] }],
  4: [{ label: "Bas du corps A", slots: HOME_LOWER_A }, { label: "Haut du corps A", slots: HOME_UPPER }, { label: "Bas du corps B", slots: HOME_LOWER_B }, { label: "Haut du corps B", slots: HOME_UPPER }],
  5: [{ label: "Bas du corps A", slots: HOME_LOWER_A }, { label: "Haut du corps A", slots: HOME_UPPER }, { label: "Corps entier", slots: HOME_FULL_A }, { label: "Bas du corps B", slots: HOME_LOWER_B }, { label: "Haut du corps B", slots: HOME_UPPER }],
  6: [{ label: "Bas du corps A", slots: HOME_LOWER_A }, { label: "Haut du corps A", slots: HOME_UPPER }, { label: "Bas du corps B", slots: HOME_LOWER_B }, { label: "Haut du corps B", slots: HOME_UPPER }, { label: "Bas du corps C", slots: HOME_LOWER_A }, { label: "Haut du corps C", slots: HOME_UPPER }],
};

function clampSessions(n: number): number {
  return Math.min(6, Math.max(2, Math.round(n)));
}

/** Le modèle de semaine, copié : on y ajoute et on en retire des créneaux. */
function templateFor(sessionsPerWeek: number, access: ClientIntake["training_access"]): { label: string; slots: Slot[] }[] {
  const from = access === "domicile_minimal" ? HOME_TEMPLATES : SPLIT_TEMPLATES;
  return from[clampSessions(sessionsPerWeek)].map((d) => ({ label: d.label, slots: d.slots.map((sl) => ({ ...sl })) }));
}

/** « Push » ne dit rien à quelqu'un qui commence. */
const PLAIN_LABELS: Record<string, string> = { Push: "Pecs, épaules, triceps", Pull: "Dos, biceps", Legs: "Jambes" };
function dayLabelFor(label: string, level: TrainingLevel): string {
  return level === "debutant" ? label.replace(/^(Push|Pull|Legs)\b/, (w) => PLAIN_LABELS[w]) : label;
}

const LOWER_GROUPS: readonly string[] = [QUA, HAM, GLU, CAL, "Adducteurs"];
const half = (g: string) => (LOWER_GROUPS.includes(g) ? "bas" : "haut");

/**
 * Muscles choisis en priorité : 2 séances par semaine au moins (3 créneaux dès
 * 3 séances), sur des jours qui travaillent déjà cette moitié du corps. Avant,
 * « Fessiers en priorité » changeait l'ordre et pas une seule série.
 */
function addPrioritySlots(days: { label: string; slots: Slot[] }[], groups: readonly string[]) {
  for (const g of groups) {
    const has = (d: { slots: Slot[] }) => d.slots.filter((sl) => sl.group === g).length;
    const fits = days.filter((d) => has(d) > 0 || d.slots.some((sl) => half(sl.group) === half(g)));
    const isolationOnly = SMALL_MUSCLE_GROUPS.includes(g);
    const slot = (d: { slots: Slot[] }): Slot => ({ group: g, category: isolationOnly || d.slots.some((sl) => sl.group === g && sl.category === "compose") ? "isolation" : "compose", priority: 1 });
    for (const d of days) for (const sl of d.slots) if (sl.group === g) sl.priority = 1;
    const leastFirst = () => [...fits].sort((a, b) => has(a) - has(b) || a.slots.length - b.slots.length);
    while (fits.filter((d) => has(d) > 0).length < Math.min(2, fits.length)) {
      const d = leastFirst()[0];
      d.slots.push(slot(d));
    }
    if (days.length >= 3 && fits.length > 0 && fits.reduce((sum, d) => sum + has(d), 0) < 3) {
      const d = leastFirst()[0];
      d.slots.push(slot(d));
    }
  }
}

/** Rien de faisable pour ce muscle (matériel, douleur) : ce qui prend sa place, dans l'ordre. */
const STAND_IN: Record<string, string[]> = {
  [PEC]: [SHO, TRI, BACK, ABD],
  [BACK]: [BIC, SHO, ABD],
  [SHO]: [BACK, PEC, ABD],
  [BIC]: [BACK, ABD],
  [TRI]: [PEC, ABD],
  [QUA]: [GLU, HAM, ABD],
  [HAM]: [GLU, QUA, ABD],
  [GLU]: [HAM, QUA, ABD],
  [CAL]: [ABD, GLU],
  [ABD]: [CAL],
};

// Filtre les mots-clés (équipement détesté, exercices problématiques) contre
// le nom et l'équipement de chaque exercice — approximation volontairement
// permissive (substring match) plutôt que de rater un exercice à exclure.
function isExcluded(ex: LibraryExercise, excludeText: string): boolean {
  if (!excludeText.trim()) return false;
  const keywords = excludeText
    .toLowerCase()
    .split(/[,;\n]+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 2);
  const haystack = `${ex.name} ${ex.equipment ?? ""}`.toLowerCase();
  return keywords.some((k) => haystack.includes(k));
}

/** « Chest press me fait mal » : on écarte le mouvement du catalogue derrière ce nom. */
function withMovements(text: string | null): string[] {
  const parts = (text ?? "").split(/[,;\n]+/).map((k) => k.trim()).filter(Boolean);
  return [...parts, ...parts.map((p) => movementOf(p)?.name ?? "").filter((n) => n.length > 5)];
}

/** Texte d'exclusion complet : déclarations libres + précautions mécaniques tirées des blessures. */
export function buildExcludeText(disliked: string | null, problematic: string | null, injuries: string | null): string {
  return [disliked ?? "", ...withMovements(problematic), injuries ?? "", injuryAvoidKeywords(injuries).join(",")].join(",");
}

// ── Vérification de compatibilité exercice / client ─────────────────────────
// Utilisé dans le constructeur de programme : avant d'ajouter un exercice,
// on croise son nom/matériel avec les contraintes déclarées dans la fiche
// client (blessures, exercices problématiques, matériel détesté) + toute
// contrainte que le coach ajoute lui-même sur le moment si la fiche est
// incomplète. Pas un blocage silencieux (comme dans le générateur de
// suggestions) : ici le coach voit exactement pourquoi et décide.

export type ConflictSource = "injuries" | "exercises_problematic" | "disliked_equipment" | "equipment_access" | "custom";

export interface ExerciseConflict {
  source: ConflictSource;
  keyword: string;
}

const CONFLICT_SOURCE_LABEL: Record<ConflictSource, string> = {
  injuries: "Blessure/douleur déclarée",
  exercises_problematic: "Exercice signalé comme problématique",
  disliked_equipment: "Matériel détesté déclaré",
  equipment_access: "Matériel indisponible pour ce client",
  custom: "Contrainte ajoutée par toi",
};

export function conflictSourceLabel(source: ConflictSource): string {
  return CONFLICT_SOURCE_LABEL[source];
}

function findKeywordMatches(haystack: string, text: string): string[] {
  if (!text.trim()) return [];
  const keywords = text
    .toLowerCase()
    .split(/[,;\n]+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 2);
  return keywords.filter((k) => haystack.includes(k));
}

export function checkExerciseConflicts(
  ex: { name: string; equipment: string | null },
  intake: Pick<ClientIntake, "injuries" | "exercises_problematic" | "disliked_equipment" | "training_access"> | null,
  customConstraints: string,
  // Types de matériel écartés à la main par le coach dans l'inventaire de
  // la séance de programmation (ex. cette salle précise manque de poulies
  // aux heures où le client s'entraîne) — un raffinement au-dessus du filtre
  // automatique par lieu d'entraînement, pas à sa place.
  extraExcludedEquipment: EquipmentType[] = []
): ExerciseConflict[] {
  const haystack = `${ex.name} ${ex.equipment ?? ""}`.toLowerCase();
  const conflicts: ExerciseConflict[] = [];

  const sources: [ConflictSource, string | null][] = [
    ["injuries", intake?.injuries ?? null],
    ["exercises_problematic", intake?.exercises_problematic ?? null],
    ["disliked_equipment", intake?.disliked_equipment ?? null],
    ["custom", customConstraints],
  ];
  for (const [source, text] of sources) {
    if (!text) continue;
    for (const keyword of findKeywordMatches(haystack, text)) {
      conflicts.push({ source, keyword });
    }
  }

  // Matériel physiquement indisponible pour ce client (ex. machine suggérée
  // à quelqu'un qui s'entraîne à la maison) — un vrai empêchement, pas une
  // préférence, donc vérifié même sans mot-clé déclaré.
  if (intake?.training_access) {
    const allowed = allowedEquipmentTypes(intake.training_access);
    const type = getEquipmentType(ex.equipment);
    if (!allowed.includes(type)) {
      conflicts.push({
        source: "equipment_access",
        keyword: `${ex.equipment ?? "Matériel"} : client ${TRAINING_ACCESS_LABELS[intake.training_access]}`,
      });
    }
  }

  if (extraExcludedEquipment.length > 0) {
    const type = getEquipmentType(ex.equipment);
    if (extraExcludedEquipment.includes(type)) {
      conflicts.push({
        source: "equipment_access",
        keyword: `${ex.equipment ?? "Matériel"} : écarté dans l'inventaire matériel de cette séance de conception`,
      });
    }
  }

  return conflicts;
}

export interface ExerciseSuggestion {
  name: string;
  category: "compose" | "isolation" | null;
  difficulty: string | null;
  equipment: string | null;
  muscleSubgroup: string | null;
  reason: string;
}

function toSuggestion(ex: LibraryExercise, trainingAccess: ClientIntake["training_access"], keepText: string | null = null): ExerciseSuggestion {
  const diffLabel =
    ex.difficulty === "debutant" ? "débutant" : ex.difficulty === "avance" ? "avancé, vérifie la maîtrise technique" : "intermédiaire";
  const parts = [
    `${ex.category === "compose" ? "Mouvement composé" : "Isolation"}, niveau ${diffLabel}${ex.muscle_subgroup ? ` (cible ${ex.muscle_subgroup})` : ""}.`,
  ];
  if (mentionedInText(ex.name, keepText)) parts.push("Déjà dans ce qui marche pour lui : à garder.");
  // Justifie le choix par rapport à la situation réelle du client, pas
  // seulement par les qualités intrinsèques de l'exercice — c'était le
  // reproche exact : des suggestions "vraies dans l'absolu" mais fausses
  // pour CE client précis (matériel qu'il n'a pas).
  if (trainingAccess) {
    const type = getEquipmentType(ex.equipment);
    if (trainingAccess === "salle") {
      parts.push(`Nécessite : ${ex.equipment ?? "matériel de salle"}.`);
    } else if (type === "poids_du_corps" || type === "autre") {
      parts.push(`Faisable ${TRAINING_ACCESS_LABELS[trainingAccess]}.`);
    }
  }
  return {
    name: ex.name,
    category: ex.category,
    difficulty: ex.difficulty,
    equipment: ex.equipment,
    muscleSubgroup: ex.muscle_subgroup,
    reason: parts.join(" "),
  };
}

export interface MuscleGroupSuggestion {
  group: string;
  compound: ExerciseSuggestion[];
  isolation: ExerciseSuggestion[];
}

// Point commun entre les suggestions (plusieurs pistes) et la génération
// (un choix ferme) : mêmes règles d'éligibilité (groupe, exclusions,
// blessures, matériel disponible, vrais exercices d'entraînement), classés
// selon les critères de sélection du Mastermind et le niveau de la personne
// (lib/exercise-selection.ts).
function filteredCandidates(
  library: LibraryExercise[],
  group: string,
  category: SlotCategory,
  excludeText: string,
  allowed: EquipmentType[],
  level: TrainingLevel = "intermediaire",
  gymEquipment: readonly string[] | null = null,
  keepText: string | null = null
): LibraryExercise[] {
  const own = library.filter((ex) => ex.muscle_group === group && ex.category === category);
  const pool = [...own, ...crossGroupCandidates(library, group, category)];
  const eligible = pool.filter(
    (ex) =>
      isTrainingExercise(ex) &&
      // Salle avec machines ou poulies : jamais un exercice de maison.
      !(allowed.includes("machine") && hasGymStations(gymEquipment) && isHomeMovement(ex.name)) &&
      !isExcluded(ex, excludeText) &&
      allowed.includes(getEquipmentType(ex.equipment)) &&
      exerciseFeasible(ex, gymEquipment)
  );
  const ranked = rankCandidates(eligible, group, category, level, keepText);
  // Ni barre ni machine : la version haltères (« Soulevé de terre roumain haltères »), pas celle de la salle.
  const light = gymEquipment != null && !gymEquipment.includes("barbell") && !hasGymStations(gymEquipment);
  return light ? ranked.filter((e) => isHomeMovement(e.name) || !["barre", "machine", "poulie", "smith machine"].includes(normalizeFr(e.equipment ?? ""))) : ranked;
}

// Renvoie plusieurs candidats par catégorie (pas un choix figé) — le but est
// de suggérer des options que le coach compare et choisit lui-même, jamais
// de décider à sa place.
function suggestForGroup(
  library: LibraryExercise[],
  group: string,
  excludeText: string,
  trainingAccess: ClientIntake["training_access"],
  level: TrainingLevel,
  maxPerCategory = 3,
  gymEquipment: readonly string[] | null = null,
  keepText: string | null = null
): MuscleGroupSuggestion {
  const allowed = allowedEquipmentTypes(trainingAccess);
  const compound = filteredCandidates(library, group, "compose", excludeText, allowed, level, gymEquipment, keepText).slice(0, maxPerCategory);
  const isolation = filteredCandidates(library, group, "isolation", excludeText, allowed, level, gymEquipment, keepText).slice(0, maxPerCategory);

  return {
    group,
    compound: compound.map((ex) => toSuggestion(ex, trainingAccess, keepText)),
    isolation: isolation.map((ex) => toSuggestion(ex, trainingAccess, keepText)),
  };
}

export interface ProgramSuggestion {
  dayLabel: string;
  groups: MuscleGroupSuggestion[];
}

// Suggestions pures, jamais un programme prêt à sauvegarder — pas de sets/reps
// prescrits : le coach construit le programme lui-même (via le picker normal)
// et pioche dans ces pistes s'il veut. Les blessures déclarées écartent les
// mouvements qui sollicitent le plus la zone (précaution, jamais un diagnostic).
export function buildProgramSuggestions(
  sessionsPerWeek: number,
  library: LibraryExercise[],
  dislikedEquipment: string | null,
  exercisesProblematic: string | null,
  trainingAccess: ClientIntake["training_access"] = null,
  injuries: string | null = null,
  level: TrainingLevel = "intermediaire",
  gymEquipment: readonly string[] | null = null,
  keepText: string | null = null
): ProgramSuggestion[] {
  const template = templateFor(sessionsPerWeek, trainingAccess);
  const excludeText = buildExcludeText(dislikedEquipment, exercisesProblematic, injuries);

  return template.map((day) => {
    const groups = [...new Set(day.slots.map((sl) => sl.group))];
    return {
      dayLabel: day.label,
      groups: groups.map((group) => suggestForGroup(library, group, excludeText, trainingAccess, level, 3, equipmentAt(trainingAccess, gymEquipment), keepText)),
    };
  });
}

// ── Génération d'un brouillon complet ───────────────────────────────────────
// Contrairement à buildProgramSuggestions (des pistes à copier à la main),
// ceci choisit UN exercice par créneau avec un jeu série/reps/repos par
// défaut et renvoie des jours directement injectables dans l'éditeur —
// un vrai point de départ éditable, pas une liste à retranscrire.

export interface GeneratedExercise {
  name: string;
  muscle_group: string;
  muscle_subgroup: string | null;
  sets: string;
  reps: string;
  rir: string;
  rest_seconds: string;
  is_direct: boolean;
}

export interface GeneratedDay {
  dayLabel: string;
  exercises: GeneratedExercise[];
}

export interface ProgramPlanOptions {
  /** Niveau d'entraînement ; intermédiaire si inconnu. */
  level?: TrainingLevel;
  /** Récupération estimée (sommeil, stress) ; normale si inconnue. */
  recovery?: RecoveryStatus;
  /** Durée possible d'une séance, en minutes ; 60 si inconnue. */
  sessionMinutes?: number | null;
  /** Matériel de la salle (lib/gym-equipment) : seuls les exercices faisables sont choisis. Absent : aucun filtre. */
  gymEquipment?: readonly string[] | null;
  /** « Ce qui marche pour lui » (fiche client) : ces exercices passent avant la liste de départ. */
  keepText?: string | null;
  /** Muscles que la personne veut faire passer en premier (deux au plus). */
  priorityGroups?: readonly string[];
}

export interface GeneratedProgramPlan {
  days: GeneratedDay[];
  level: TrainingLevel;
  recovery: RecoveryStatus;
  /** Séries directes par groupe sur la semaine. */
  weeklySetsByGroup: Record<string, number>;
  /** Le temps disponible a obligé à réduire le volume sous la cible de départ. */
  timeLimited: boolean;
  /** Constats lisibles pour le coach (jamais affichés tels quels à un client). */
  notes: string[];
}

const MIN_SETS_PER_SLOT = 2;
const MAX_SETS_PER_SLOT = 6;
const COMPOUND_WEIGHT = 1.3;

function slotWeight(sl: Slot): number {
  return sl.category === "compose" ? COMPOUND_WEIGHT : 1;
}

/** Répartit la cible hebdomadaire d'un groupe sur ses créneaux (plus de séries sur les polyarticulaires). */
function allocateSets(slots: { slot: Slot }[], target: number): number[] {
  const total = slots.reduce((sum, { slot }) => sum + slotWeight(slot), 0);
  if (total === 0) return [];
  const raw = slots.map(({ slot }) => (target * slotWeight(slot)) / total);
  const out = raw.map((r) => Math.floor(r));
  let left = Math.round(target) - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, idx) => ({ idx, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; left > 0 && k < order.length * 2; k++, left--) out[order[k % order.length].idx] += 1;
  return out.map((n) => Math.min(MAX_SETS_PER_SLOT, Math.max(MIN_SETS_PER_SLOT, n)));
}

function prescription(
  category: SlotCategory,
  { name, equipment }: Pick<LibraryExercise, "name" | "equipment">,
  level: TrainingLevel,
  timeLimited: boolean
): Pick<GeneratedExercise, "reps" | "rir" | "rest_seconds"> {
  const beginner = level === "debutant";
  // Sans charge à ajouter, on monte en répétitions : fourchette haute. Les
  // pompes restent dures dès la première.
  if (equipment === "Poids du corps" && name !== "Pompes") {
    return { reps: "12-20", rir: beginner ? "2" : "1", rest_seconds: String(restSecondsFor(category === "compose" ? "compound" : "isolation", { timeLimited })) };
  }
  if (category === "isolation") {
    return {
      reps: beginner ? "12-20" : "10-15",
      // Un débutant sous-estime sa proximité de l'échec : on vise 2 à 3.
      rir: beginner ? "2" : "1",
      rest_seconds: String(restSecondsFor("isolation", { timeLimited })),
    };
  }
  return {
    reps: beginner ? "8-12" : "6-10",
    rir: beginner ? "3" : "2",
    rest_seconds: String(restSecondsFor("compound", { heavy: isHeavyLift(name), timeLimited })),
  };
}

/**
 * Programme de départ personnalisé : split selon la fréquence, volume de
 * départ selon le niveau et la récupération, tenu dans le temps de séance
 * possible, exercices selon le matériel, les blessures et le niveau.
 */
export function generateProgramPlan(
  sessionsPerWeek: number,
  library: LibraryExercise[],
  dislikedEquipment: string | null,
  exercisesProblematic: string | null,
  trainingAccess: ClientIntake["training_access"] = null,
  injuries: string | null = null,
  options: ProgramPlanOptions = {}
): GeneratedProgramPlan {
  const level = options.level ?? "intermediaire";
  const recovery = options.recovery ?? "normal";
  const excludeText = buildExcludeText(dislikedEquipment, exercisesProblematic, injuries);
  const allowed = allowedEquipmentTypes(trainingAccess);
  const budget = sessionSetBudget(options.sessionMinutes);
  const notes: string[] = [];

  // Créneaux retenus par jour (copie : on peut en retirer quand le temps manque).
  const days = templateFor(sessionsPerWeek, trainingAccess);
  const priorities = (options.priorityGroups ?? []).slice(0, PRIORITY_MUSCLE_RULES.max);
  addPrioritySlots(days, priorities);

  // Volume hebdomadaire visé par groupe (départ selon niveau et récupération).
  const groups = [...new Set(days.flatMap((d) => d.slots.map((sl) => sl.group)))];
  const first = (g: string) => priorities.includes(g);
  const targetOf = (g: string) =>
    Math.min(weeklySetsCeilingFor(level), weeklySetsForMuscle(g, level, recovery) + (first(g) ? PRIORITY_MUSCLE_RULES.extraWeeklySets : 0));

  const setsFor = (): Map<Slot, number> => {
    const map = new Map<Slot, number>();
    for (const g of groups) {
      const slots = days.flatMap((d) => d.slots.filter((sl) => sl.group === g).map((slot) => ({ slot })));
      if (slots.length === 0) continue;
      allocateSets(slots, targetOf(g)).forEach((n, idx) => map.set(slots[idx].slot, n));
    }
    return map;
  };

  let sets = setsFor();
  const dayTotal = (d: { slots: Slot[] }) => d.slots.reduce((sum, sl) => sum + (sets.get(sl) ?? 0), 0);

  // Trop long pour le temps possible : on retire d'abord les créneaux
  // facultatifs (priorité 3), puis on réduit le volume proportionnellement
  // plutôt que de supprimer des muscles, sans descendre sous 2 séries par
  // exercice. Le coach en est averti.
  let timeLimited = false;
  for (let guard = 0; guard < 40; guard++) {
    const over = days.find((d) => dayTotal(d) > budget && d.slots.some((sl) => sl.priority === 3 && !first(sl.group)));
    if (!over) break;
    const removable = over.slots.filter((sl) => sl.priority === 3 && !first(sl.group)).slice(-1)[0];
    over.slots.splice(over.slots.indexOf(removable), 1);
    sets = setsFor();
    timeLimited = true;
  }
  for (const d of days) {
    if (dayTotal(d) <= budget) continue;
    timeLimited = true;
    // D'abord les petits muscles, qui reçoivent déjà du travail indirect.
    const small = d.slots.filter((sl) => SMALL_MUSCLE_GROUPS.includes(sl.group) && !first(sl.group));
    for (let guard = 0; guard < 60 && dayTotal(d) > budget; guard++) {
      const reducible = small.filter((sl) => (sets.get(sl) ?? 0) > MIN_SETS_PER_SLOT).sort((a, b) => (sets.get(b) ?? 0) - (sets.get(a) ?? 0))[0];
      if (!reducible) break;
      sets.set(reducible, (sets.get(reducible) ?? 0) - 1);
    }
    // Puis le reste, un peu partout, sans descendre sous le minimum par
    // exercice. Le muscle choisi en priorité perd ses séries en dernier.
    for (let guard = 0; guard < 80 && dayTotal(d) > budget; guard++) {
      const reducible = d.slots.filter((sl) => (sets.get(sl) ?? 0) > MIN_SETS_PER_SLOT).sort((a, b) => Number(first(a.group)) - Number(first(b.group)) || (sets.get(b) ?? 0) - (sets.get(a) ?? 0))[0];
      if (!reducible) break;
      sets.set(reducible, (sets.get(reducible) ?? 0) - 1);
    }
  }

  // Toujours trop long à 2 séries partout (30 minutes, 5 exercices) : on retire
  // un exercice, d'abord un petit muscle, puis celui qui revient un autre jour.
  // Jamais moins de 3 exercices.
  for (const d of days) {
    while (dayTotal(d) > budget + 1 && d.slots.length > 3) {
      const elsewhere = (sl: Slot) => days.some((o) => o.slots.some((x) => x !== sl && x.group === sl.group));
      const cost = (sl: Slot) => (SMALL_MUSCLE_GROUPS.includes(sl.group) ? 0 : elsewhere(sl) ? 1 : 2) + (first(sl.group) ? 3 : 0);
      const out = [...d.slots].reverse().sort((a, b) => cost(a) - cost(b) || b.priority - a.priority || Number(a.category === "compose") - Number(b.category === "compose"))[0];
      d.slots.splice(d.slots.indexOf(out), 1);
    }
  }

  const rotation: Record<string, number> = {};
  const used: Set<string>[] = days.map(() => new Set());
  const missing = new Set<string>();

  function pick(group: string, category: SlotCategory, dayIdx: number, avoidPosition?: string | null): LibraryExercise | null {
    const candidates = filteredCandidates(library, group, category, excludeText, allowed, level, equipmentAt(trainingAccess, options.gymEquipment), options.keepText ?? null).filter((ex) => !used[dayIdx].has(ex.name));
    if (candidates.length === 0) return null;
    const pool = avoidPosition ? candidates.filter((x) => x.position !== avoidPosition) : candidates;
    const usable = pool.length > 0 ? pool : candidates;
    const key = `${group}:${category}`;
    const idx = (rotation[key] ?? 0) % usable.length;
    rotation[key] = (rotation[key] ?? 0) + 1;
    return usable[idx];
  }

  /** L'exercice du créneau ; sinon l'autre catégorie du même muscle, sinon le muscle qui prend sa place. */
  function fill(sl: Slot, dayIdx: number): { ex: LibraryExercise; category: SlotCategory } | null {
    const other: SlotCategory = sl.category === "compose" ? "isolation" : "compose";
    for (const group of [sl.group, ...(STAND_IN[sl.group] ?? [])]) {
      for (const category of [sl.category, other]) {
        const ex = pick(group, category, dayIdx);
        if (ex) return { ex, category };
      }
    }
    return null;
  }

  const weeklySetsByGroup: Record<string, number> = {};
  const outDays: GeneratedDay[] = days.map((d, dayIdx) => {
    const exercises: (GeneratedExercise & { category: SlotCategory })[] = [];
    // Composés d'abord (muscles prioritaires en tête), isolation ensuite.
    const ordered = [...d.slots].sort((a, b) => (a.category === b.category ? Number(first(b.group)) - Number(first(a.group)) || a.priority - b.priority : a.category === "compose" ? -1 : 1));
    for (const sl of ordered) {
      const got = fill(sl, dayIdx);
      if (got?.ex.muscle_group !== sl.group) missing.add(sl.group);
      if (!got) continue;
      const { ex, category } = got;
      used[dayIdx].add(ex.name);
      const n = sets.get(sl) ?? MIN_SETS_PER_SLOT;
      weeklySetsByGroup[ex.muscle_group] = (weeklySetsByGroup[ex.muscle_group] ?? 0) + n;
      exercises.push({
        name: ex.name,
        muscle_group: ex.muscle_group,
        muscle_subgroup: ex.muscle_subgroup,
        sets: String(n),
        is_direct: true,
        category,
        ...prescription(category, ex, level, timeLimited),
      });
    }
    // Un créneau composé rempli par une isolation passe à la fin.
    const inOrder = [...exercises.filter((e) => e.category === "compose"), ...exercises.filter((e) => e.category === "isolation")];
    return { dayLabel: dayLabelFor(d.label, level), exercises: inOrder.map((e) => ({ name: e.name, muscle_group: e.muscle_group, muscle_subgroup: e.muscle_subgroup, sets: e.sets, reps: e.reps, rir: e.rir, rest_seconds: e.rest_seconds, is_direct: e.is_direct })) };
  });

  if (timeLimited) {
    notes.push("Le temps de séance disponible limite le volume : les repos sont au bas de la fourchette et les séries sont réduites. Plus de temps ou une séance de plus permet de monter.");
  }
  if (missing.size > 0) {
    notes.push(`Rien de compatible pour : ${[...missing].join(", ")} (matériel ou précautions). Un autre muscle a pris la place.`);
  }
  if (options.gymEquipment == null && trainingAccess !== "domicile_minimal") {
    notes.push("Salle non confirmée : le matériel est supposé disponible. Choisis la salle du client (ou confirme son matériel) pour écarter ce qu'il n'a pas.");
  }
  if (injuryAvoidKeywords(injuries).length > 0) {
    notes.push("Des mouvements sollicitant la zone douloureuse déclarée ont été écartés par précaution. Ce n'est pas un diagnostic : un avis médical reste nécessaire.");
  }
  const ceiling = weeklySetsCeilingFor(level);
  for (const [g, n] of Object.entries(weeklySetsByGroup)) {
    if (n > ceiling) notes.push(`${g} dépasse ${ceiling} séries par semaine pour ce niveau, à vérifier.`);
  }

  return { days: outDays, level, recovery, weeklySetsByGroup, timeLimited, notes };
}

/** Récupération estimée à partir de la fiche client (sommeil, stress). */
export function recoveryFromIntake(intake: Pick<ClientIntake, "sleep_hours" | "sleep_quality" | "stress_level"> | null): RecoveryStatus {
  if (!intake) return "normal";
  return recoveryStatusFrom({ sleepHours: intake.sleep_hours, sleepQuality: intake.sleep_quality, stressLevel: intake.stress_level });
}

/** Bilan quotidien réduit à ce qui sert à estimer la récupération. */
export interface RecoveryLog {
  log_date: string;
  sleep_hours: number | null;
  sleep_rating: number | null;
  stress: string | null;
}

/** Au moins ce nombre de nuits renseignées sur la période pour parler de tendance (une nuit isolée ne compte jamais). */
const RECOVERY_MIN_NIGHTS = 5;

/**
 * Récupération estimée sur la TENDANCE des bilans récents (14 jours), pas sur
 * une nuit isolée ni sur la photo de l'onboarding. Sous 5 nuits renseignées,
 * on retombe sur la fiche d'onboarding. Jamais de l'âge ni du sexe.
 */
export function recoveryFromLogs(
  logs: RecoveryLog[],
  intake: Pick<ClientIntake, "sleep_hours" | "sleep_quality" | "stress_level"> | null
): RecoveryStatus {
  const nights = logs.filter((l) => l.sleep_hours != null).slice(0, 14);
  if (nights.length < RECOVERY_MIN_NIGHTS) return recoveryFromIntake(intake);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const sleepHours = mean(nights.map((l) => l.sleep_hours as number));
  const rated = nights.filter((l) => l.sleep_rating != null).map((l) => (l.sleep_rating as number) / 10);
  const sleepQuality = rated.length >= RECOVERY_MIN_NIGHTS ? mean(rated) : null;
  const stressLogged = logs.filter((l) => l.stress != null).slice(0, 14);
  const highShare = stressLogged.length >= RECOVERY_MIN_NIGHTS ? stressLogged.filter((l) => l.stress === "high").length / stressLogged.length : null;
  return recoveryStatusFrom({ sleepHours, sleepQuality, stressLevel: highShare == null ? null : highShare >= 0.4 ? 9 : highShare === 0 ? 3 : 5 });
}

/** Niveau d'entraînement à partir du quiz d'onboarding (« confirmé » = avancé). */
export function levelFromExperience(experience: "debutant" | "intermediaire" | "confirme" | null | undefined): TrainingLevel {
  if (experience === "debutant") return "debutant";
  if (experience === "confirme") return "avance";
  return "intermediaire";
}

// Remplace un exercice par le candidat suivant du même groupe/catégorie —
// utilisé par le bouton "remplacer" de l'éditeur pour itérer exercice par
// exercice sans tout régénérer. `excludeNames` évite de retomber sur un
// exercice déjà utilisé ailleurs dans la même séance. Les blessures
// déclarées écartent aussi les candidats, comme à la génération.
export function findSwapCandidate(
  current: { muscle_group: string; category: "compose" | "isolation" | null },
  library: LibraryExercise[],
  dislikedEquipment: string | null,
  exercisesProblematic: string | null,
  injuries: string | null,
  trainingAccess: ClientIntake["training_access"],
  excludeNames: string[],
  level: TrainingLevel = "intermediaire",
  gymEquipment: readonly string[] | null = null,
  keepText: string | null = null
): LibraryExercise | null {
  if (!current.category) return null;
  const excludeText = buildExcludeText(dislikedEquipment, exercisesProblematic, injuries);
  const allowed = allowedEquipmentTypes(trainingAccess);
  const candidates = filteredCandidates(library, current.muscle_group, current.category, excludeText, allowed, level, equipmentAt(trainingAccess, gymEquipment), keepText).filter(
    (ex) => !excludeNames.includes(ex.name)
  );
  return candidates[0] ?? null;
}

// ── Road map — une phase + objectifs dérivés des buts déclarés ──────────────

export interface RoadmapPayload {
  start_date: string;
  end_date: string;
  phases: Omit<RoadmapPhase, "id" | "roadmap_id">[];
  objectives: Omit<RoadmapObjective, "id" | "roadmap_id">[];
}

const PHASE_TYPE: Record<InferredPhase, string> = {
  deficit: "deficit",
  surplus: "masse",
  maintenance: "maintenance",
};

const PHASE_LABEL: Record<InferredPhase, string> = {
  deficit: "Perte de gras (déficit)",
  surplus: "Prise de muscle",
  maintenance: "Maintenance",
};

function isoPlusWeeks(date: Date, weeks: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + weeks * 7);
  return d.toISOString().split("T")[0];
}

export function buildRoadmapPayload(intake: ClientIntake, phase: InferredPhase, today = new Date()): RoadmapPayload {
  const startDate = today.toISOString().split("T")[0];
  const midDate = isoPlusWeeks(today, 12);
  const endDate = isoPlusWeeks(today, 52);

  const objectives: Omit<RoadmapObjective, "id" | "roadmap_id">[] = [];
  if (intake.goal_3_months) {
    objectives.push({
      type: "custom",
      label: intake.goal_3_months.slice(0, 80),
      target_date: midDate,
      target_value: null,
      target_unit: null,
      description: intake.goal_3_months,
      term: "short",
      is_achieved: false,
      achieved_at: null,
    });
  }
  if (intake.goal_12_months) {
    objectives.push({
      type: "custom",
      label: intake.goal_12_months.slice(0, 80),
      target_date: endDate,
      target_value: null,
      target_unit: null,
      description: intake.goal_12_months,
      term: "long",
      is_achieved: false,
      achieved_at: null,
    });
  }

  return {
    start_date: startDate,
    end_date: endDate,
    phases: [
      {
        type: PHASE_TYPE[phase],
        label: PHASE_LABEL[phase],
        start_date: startDate,
        end_date: endDate,
        notes: "Phase générée automatiquement depuis la fiche client, à ajuster.",
        position: 0,
      },
    ],
    objectives,
  };
}
