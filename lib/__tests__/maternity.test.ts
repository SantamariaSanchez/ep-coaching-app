import test from "node:test";
import assert from "node:assert/strict";
import { isMaternity, lowersCalories } from "@/lib/maternity";
import { APP_QUESTIONS, canContinue, COACHING_QUESTIONS, visibleFields, visibleQuestions, type Answers } from "@/lib/onboarding-questions";
import { appAnswersFrom, targetsFrom } from "@/lib/onboarding-map";
import { MEMBER_QUESTIONS, modulesFromAnswers } from "@/lib/app-setup";

const her: Answers = { sexe: "Femme", age: "29", taille: "165", poids: "62", seances: "3", duree: "60", objectif: "perte_poids", annees: "jamais", relation: "non" };
const corps = APP_QUESTIONS.find((q) => q.id === "corps")!;

test("enceinte ou jeune maman : aucun chiffre, même si elle veut perdre du gras", () => {
  assert.ok(targetsFrom(her));
  assert.equal(targetsFrom({ ...her, maternite: ["oui"] }), null);
  assert.equal(targetsFrom({ ...her, cycle: "enceinte" }), null);
});

test("1 geste suffit : ses chiffres ne sont plus demandés, et elle peut continuer", () => {
  const a: Answers = { sexe: "Femme", maternite: ["oui"] };
  assert.deepEqual(visibleFields(corps, a).map((f) => f.id), ["sexe", "maternite"]);
  assert.ok(canContinue(corps, a));
  assert.ok(!visibleQuestions(APP_QUESTIONS, { ...her, maternite: ["oui"] }).some((q) => q.id === "relation"));
});

test("un homme ne voit pas la question, et une vieille réponse ne le bloque pas", () => {
  assert.ok(!visibleFields(corps, { sexe: "Homme" }).some((f) => f.id === "maternite"));
  assert.ok(targetsFrom({ ...her, sexe: "Homme", maternite: ["oui"] }));
});

test("sa pratique le garde, et ouvre les séances adaptées", () => {
  const answers = appAnswersFrom({ ...her, maternite: ["oui"] });
  assert.ok(isMaternity(answers));
  assert.ok(!(answers.pratique as string[]).includes("perte_gras"));
  assert.equal(modulesFromAnswers(MEMBER_QUESTIONS, answers).perf_maternite, true);
  assert.ok(!isMaternity(appAnswersFrom(her)));
  assert.ok(!isMaternity(null));
});

test("la question du coaching le propose aussi", () => {
  const cycle = COACHING_QUESTIONS.find((q) => q.id === "cycle")!;
  assert.ok(cycle.fields[0].options!.some((o) => o.value === "enceinte"));
});

test("un objectif sous la dépense baisse les calories, quel que soit son nom", () => {
  assert.ok(lowersCalories({ phase: "deficit", calories_target: 2100, tdee: 2100 }));
  assert.ok(lowersCalories({ phase: "maintenance", calories_target: 1500, tdee: 2100 }));
  assert.ok(!lowersCalories({ phase: "maintenance", calories_target: 2080, tdee: 2100 }));
  assert.ok(!lowersCalories({ phase: "surplus", calories_target: 2400, tdee: 2100 }));
});
