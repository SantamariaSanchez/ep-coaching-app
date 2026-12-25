import test from "node:test";
import assert from "node:assert/strict";
import {
  EATING_RELATION_OPTIONS,
  EATING_STOP_MESSAGE,
  EATING_WATCH_MESSAGE,
  EATING_WATCH_PUBLIC,
  deficitAllowed,
  eatingCoachAlert,
  eatingSafetyLevel,
  parseEatingRelation,
} from "../eating-safety";

test("niveaux : actuel et incertain bloquent, passé prévient, non et inconnu passent", () => {
  assert.equal(eatingSafetyLevel("actuel"), "stop");
  assert.equal(eatingSafetyLevel("incertain"), "stop");
  assert.equal(eatingSafetyLevel("passe"), "watch");
  assert.equal(eatingSafetyLevel("non"), "clear");
  assert.equal(eatingSafetyLevel(null), "clear");
  assert.equal(eatingSafetyLevel(undefined), "clear");
});

test("aucun déficit chiffré au niveau stop", () => {
  assert.equal(deficitAllowed("stop"), false);
  assert.equal(deficitAllowed("watch"), true);
  assert.equal(deficitAllowed("clear"), true);
});

test("lecture des réponses : valeurs stockées et libellés du questionnaire", () => {
  for (const o of EATING_RELATION_OPTIONS) {
    assert.equal(parseEatingRelation(o.value), o.value);
    assert.equal(parseEatingRelation(o.label), o.value);
  }
  assert.equal(parseEatingRelation("n'importe quoi"), null);
  assert.equal(parseEatingRelation(42), null);
  assert.equal(parseEatingRelation(null), null);
});

test("messages : orientation vers un professionnel de santé, ni apparence ni tiret cadratin", () => {
  assert.match(EATING_STOP_MESSAGE, /professionnel de santé/);
  assert.match(EATING_STOP_MESSAGE, /3114/);
  for (const m of [EATING_STOP_MESSAGE, EATING_WATCH_MESSAGE, EATING_WATCH_PUBLIC]) {
    assert.doesNotMatch(m, /—/);
    assert.doesNotMatch(m, /apparence|physique|poids idéal/i);
  }
});

test("page publique : on ne dit jamais que la coach est prévenue", () => {
  assert.doesNotMatch(EATING_WATCH_PUBLIC, /coach/);
  assert.match(EATING_WATCH_PUBLIC, /médecin/);
});

test("alerte coach : seulement pour stop et watch", () => {
  assert.equal(eatingCoachAlert("clear", "Léa"), null);
  assert.match(eatingCoachAlert("stop", "Léa")!.title, /Léa/);
  assert.match(eatingCoachAlert("watch", "Léa")!.body, /culpabilise jamais/);
});

test("objectif enregistré soi-même : pas de déficit si la relation est signalée ou inconnue (règle 5)", async () => {
  const { selfServeDeficitBlocked } = await import("../eating-safety");
  const deficit = { phase: "deficit", calories_target: 1600, tdee: 2000 };
  const sousLaDepense = { phase: "maintenance", calories_target: 1500, tdee: 2000 };
  const maintenance = { phase: "maintenance", calories_target: 2000, tdee: 2000 };
  assert.equal(selfServeDeficitBlocked("actuel", deficit), true);
  assert.equal(selfServeDeficitBlocked("incertain", sousLaDepense), true);
  assert.equal(selfServeDeficitBlocked(null, deficit), true);
  assert.equal(selfServeDeficitBlocked("actuel", maintenance), false);
  assert.equal(selfServeDeficitBlocked("non", deficit), false);
  assert.equal(selfServeDeficitBlocked("passe", deficit), false);
});
