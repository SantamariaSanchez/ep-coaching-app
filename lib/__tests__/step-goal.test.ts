import { test } from "node:test";
import assert from "node:assert/strict";
import { averageSteps, startingStepGoal } from "../step-goal";
import { HABIT_RULES } from "../coaching-knowledge";

const log = (log_date: string, steps_actual: number) => ({ log_date, steps_actual });

test("l'objectif part de ce qu'elle marche déjà", () => {
  assert.equal(startingStepGoal(3500), 4500);
  assert.equal(startingStepGoal(500), 3000);
  assert.equal(startingStepGoal(6500), HABIT_RULES.stepsTarget);
  assert.equal(startingStepGoal(9400), 9000);
  assert.equal(startingStepGoal(16000), HABIT_RULES.stepsKeepMax);
  assert.equal(startingStepGoal(null), HABIT_RULES.stepsTarget);
});

test("moyenne : ni aujourd'hui, ni les jours non notés, ni 2 jours isolés", () => {
  const logs = [log("2026-12-25", 200), log("2026-12-24", 4000), log("2026-12-23", 0), log("2026-12-22", 6000), log("2026-12-20", 5000), log("2026-12-18", 5000), log("2026-11-01", 20000)];
  assert.equal(averageSteps(logs, "2026-12-25"), 5000);
  assert.equal(averageSteps(logs.slice(0, 4), "2026-12-25"), null);
});
