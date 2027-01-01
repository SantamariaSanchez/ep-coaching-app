// Des réponses de l'arrivée vers les réglages de l'appli. Pur, testé dans
// lib/__tests__/onboarding-questions.test.ts : une réponse qui ne règle rien
// n'a pas sa place dans lib/onboarding-questions.ts.
import type { MemberPreferences } from "@/lib/personalization";
import type { NutritionPhase, TrainingLevel } from "@/lib/coaching-knowledge";
import type { EatingRelation } from "@/lib/eating-safety";
import { parseEatingRelation } from "@/lib/eating-safety";
import { computeNutritionTargets, type GeneratedNutritionTargets } from "@/lib/plan-generator";
import { DAYS, DEFAULT_STEPS, many, one, saysMaternity, type Answers } from "@/lib/onboarding-questions";
import { MATERNITY } from "@/lib/maternity";

export const num = (a: Answers, id: string): number | null => {
  const n = Number(one(a, id).replace(",", "."));
  return one(a, id).trim() && Number.isFinite(n) ? n : null;
};
const text = (a: Answers, id: string, max = 2000): string | null => one(a, id).trim().slice(0, max) || null;

const EXPERIENCE = { jamais: "debutant", moins_1: "debutant", "1_3": "intermediaire", plus_3: "confirme" } as const;
const TRACKS = { calories: "toujours", plan: "parfois", libre: "jamais" } as const;

export function preferencesFrom(a: Answers): Partial<MemberPreferences> {
  const n = num(a, "seances");
  return {
    experience_level: EXPERIENCE[one(a, "annees") as keyof typeof EXPERIENCE] ?? null,
    primary_goal: (one(a, "objectif") || null) as MemberPreferences["primary_goal"],
    training_frequency: n == null ? null : n >= 5 ? "5+" : n >= 3 ? "3-4" : "1-2",
    tracks_nutrition: TRACKS[one(a, "nourriture") as keyof typeof TRACKS] ?? null,
    biggest_obstacle: (one(a, "frein") || null) as MemberPreferences["biggest_obstacle"],
  };
}

/** Réponses « Mon appli » déduites : ses pratiques et ses années d'entraînement. */
export function appAnswersFrom(a: Answers): Record<string, unknown> {
  const goal = one(a, "objectif");
  return {
    pratique: saysMaternity(a) ? ["musculation", MATERNITY] : goal === "perte_poids" ? ["musculation", "perte_gras"] : ["musculation"],
    ...(one(a, "annees") ? { annees: one(a, "annees") } : {}),
    ...(many(a, "muscles").length ? { muscles_prioritaires: many(a, "muscles") } : {}),
  };
}

export function phaseFrom(goal: string): NutritionPhase {
  return goal === "perte_poids" ? "deficit" : goal === "prise_muscle" ? "surplus" : "maintenance";
}

const levelFrom = (a: Answers): TrainingLevel => (one(a, "annees") === "plus_3" ? "avance" : one(a, "annees") === "1_3" ? "intermediaire" : "debutant");

/** Calories et macros, ou null si le corps n'a pas été renseigné. Jamais de déficit quand la relation à la nourriture est signalée. */
export function targetsFrom(a: Answers): (GeneratedNutritionTargets & { relation: EatingRelation }) | null {
  const age = num(a, "age"), h = num(a, "taille"), w = num(a, "poids");
  const relation = parseEatingRelation(one(a, "relation"));
  // Ses besoins changent chaque mois : un chiffre calculé ici serait trop bas.
  if (saysMaternity(a)) return null;
  if (!age || !h || !w || !relation) return null;
  const target = computeNutritionTargets({
    gender: one(a, "sexe") === "Homme" ? "Homme" : "Femme", weightKg: w, heightCm: h, age,
    sessionsPerWeek: num(a, "seances") ?? 3, sessionDurationMin: num(a, "duree") ?? 60, stepsPerDay: num(a, "pas") ?? DEFAULT_STEPS,
    phase: phaseFrom(one(a, "objectif")), level: levelFrom(a), eatingRelation: relation,
  });
  // Une estimation : 1 450 se lit et se retient, 1 451 fait croire à une mesure.
  return { ...target, calories: Math.round(target.calories / 10) * 10, relation };
}

export const PAIN_ZONES = {
  genou: "douleur au genou", dos: "douleur en bas du dos", epaule: "douleur à l'épaule", hanche: "douleur à la hanche",
  poignet: "douleur au poignet", coude: "douleur au coude", cheville: "douleur à la cheville", nuque: "douleur à la nuque",
} as const;
export function painText(a: Answers): string | null {
  const zones = many(a, "douleurs");
  if (!zones.length) return null;
  if (zones.includes("aucune")) return "Aucune";
  const plus = text(a, "douleurs_plus");
  return zones.map((z) => (PAIN_ZONES as Record<string, string>)[z] ?? z).join(", ") + (plus ? `\n${plus}` : "");
}

export const programLevel = levelFrom;

/** Sa journée dans l'agenda : du réveil (8 h après le coucher) au coucher, nuit de travail comprise. */
export function dayWindowFrom(a: Answers): { agenda_day_start: number; agenda_day_end: number } | null {
  const m = /^(\d{2}):(\d{2})$/.exec(one(a, "coucher"));
  if (!m) return null;
  const bed = Number(m[1]) * 60 + Number(m[2]);
  return { agenda_day_start: (bed + 8 * 60) % 1440, agenda_day_end: bed === 0 ? 1440 : bed };
}

/** Colonnes de client_intake connues dès l'arrivée dans l'appli. */
export function basicIntakeFrom(a: Answers): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const put = (k: string, v: unknown) => { if (v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0)) out[k] = v; };
  put("gender", one(a, "sexe"));
  put("height_cm", num(a, "taille"));
  put("sessions_desired", num(a, "seances"));
  put("session_duration", one(a, "duree") ? `${one(a, "duree")} min` : null);
  put("training_access", one(a, "lieu"));
  put("injuries", painText(a));
  if (many(a, "souci").includes("oui")) put("health_issues", "Souci de santé signalé à l'arrivée");
  put("diet_type", one(a, "regime"));
  put("allergens", many(a, "allergies"));
  put("avg_daily_steps", num(a, "pas"));
  if (many(a, "jours").length) put("availability", availabilityText(a));
  return out;
}

export function availabilityText(a: Answers): string {
  const names = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  const days = DAYS.filter((d) => many(a, "jours").includes(d.value)).map((d) => names[Number(d.value) - 1]);
  const moments = many(a, "moment");
  const line = days.join(", ") + (moments.length ? ` : ${moments.join(", ")}` : "");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

const list = (a: Answers, id: string): string | null => many(a, id).join(", ") || null;

/** Le questionnaire de coaching vers la fiche que lit le coach. */
export function coachingIntakeFrom(a: Answers): Record<string, unknown> {
  const out = basicIntakeFrom(a);
  const put = (k: string, v: unknown) => { if (v !== null && v !== undefined && v !== "") out[k] = v; };
  put("date_of_birth", /^\d{4}-\d{2}-\d{2}$/.test(one(a, "naissance")) ? one(a, "naissance") : null);
  put("occupation", [text(a, "metier", 120), one(a, "posture") && one(a, "posture").toLowerCase()].filter(Boolean).join(", ").slice(0, 200));
  put("schedule_type", one(a, "horaires") === "fixe" ? "fixe" : one(a, "horaires") ? "variable" : null);
  put("work_hours", one(a, "horaires") === "decale" ? "Nuit ou horaires décalés" : null);
  put("goal_3_months", [list(a, "obj3_choix"), text(a, "obj3", 1500)].filter(Boolean).join("\n"));
  put("goal_12_months", text(a, "obj12"));
  put("sleep_hours", num(a, "sommeil_heures"));
  put("sleep_quality", num(a, "sommeil_qualite"));
  put("stress_level", num(a, "stress"));
  put("wearable_device", one(a, "montre") === "Non" ? "Aucune" : one(a, "montre"));
  put("health_issues", [list(a, "sante"), text(a, "sante_plus", 4000)].filter(Boolean).join("\n"));
  put("hormonal_contraceptive", one(a, "contraception") === "Je préfère passer" ? null : one(a, "contraception"));
  put("cycle_length_days", null);
  put("meals_current", num(a, "repas_actuel"));
  put("meals_ideal", num(a, "repas_ideal"));
  put("cheat_meals_per_week", num(a, "sorties"));
  put("typical_day", text(a, "journee_type", 5000));
  put("cheat_meal_impact", list(a, "lendemain"));
  put("liked_foods", text(a, "adore"));
  put("disliked_foods", text(a, "deteste"));
  put("plan_preference", one(a, "plan") === "fixe" ? "fixe" : ["flexible", "calories"].includes(one(a, "plan")) ? "flexible" : null);
  put("sessions_current", num(a, "seances_actuel"));
  put("gym_name", text(a, "nom_salle", 200));
  put("current_routine", text(a, "routine", 5000));
  put("exercises_that_work", text(a, "aime"));
  put("exercises_problematic", text(a, "evite"));
  put("cardio_preference", list(a, "cardio"));
  put("why_joined", text(a, "pourquoi"));
  put("why_hesitated", text(a, "hesitation"));
  // Ce qui n'a pas de colonne à lui, une ligne par sujet pour que le coach lise vite.
  const notes = [
    ["Déjà essayé", list(a, "essais")], ["A arrêté parce que", list(a, "arret")],
    ["Cycle", { regulier: "régulier", irregulier: "irrégulier", absent: "plus de règles depuis 3 mois ou plus, à orienter vers son médecin", menopause: "ménopausée", enceinte: "enceinte ou jeune maman, accord de sa sage-femme avant le programme" }[one(a, "cycle")] ?? null],
    ["Temps pour cuisiner", one(a, "cuisine") || null], ["Veut", { calories: "gérer ses calories", coach: "que tu choisisses sa diète" }[one(a, "plan")] ?? null],
    ["À la salle", one(a, "aise") || null], ["En cas de décrochage", one(a, "relance") || null], ["À savoir", text(a, "autre")],
  ].filter(([, v]) => v).map(([k, v]) => `${k} : ${v}`);
  put("additional_notes", notes.join("\n").slice(0, 5000));
  return out;
}

/** Ce que l'appli sait déjà d'une personne : ces questions ne sont pas reposées. */
export function knownAnswers(input: {
  fullName?: string | null;
  weight?: number | null;
  relation?: string | null;
  checkinDay?: number | null;
  intake?: Record<string, unknown> | null;
}): Answers {
  const i = input.intake ?? {};
  const out: Answers = {};
  const put = (k: string, v: unknown) => { if (v !== null && v !== undefined && String(v).trim() !== "") out[k] = String(v); };
  const [first, ...rest] = (input.fullName ?? "").trim().split(/\s+/);
  put("prenom", first);
  put("nom", rest.join(" "));
  put("poids", input.weight);
  put("relation", input.relation);
  put("checkin", input.checkinDay);
  put("naissance", i.date_of_birth);
  if (i.gender !== "Autre") put("sexe", i.gender);
  put("taille", i.height_cm);
  put("pas", i.avg_daily_steps);
  put("seances", i.sessions_desired);
  put("duree", String(i.session_duration ?? "").match(/^(30|45|60|75|90) min$/)?.[1]);
  put("lieu", i.training_access);
  put("regime", i.diet_type);
  return out;
}

/** Les muscles choisis en priorité, gardés dans « Mon appli ». */
export function priorityMusclesFrom(answers: Record<string, unknown> | null | undefined): string[] {
  const v = answers?.muscles_prioritaires;
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 2) : [];
}
