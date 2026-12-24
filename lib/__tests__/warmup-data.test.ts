import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMovementPreps, warmupPlan, warmupTypes } from "../warmup-data";

test("la séance dit ce qu'on échauffe", () => {
  assert.deepEqual(warmupTypes("Haut du corps", []), ["haut"]);
  assert.deepEqual(warmupTypes("Fessiers et ischios", []), ["bas"]);
  assert.deepEqual(warmupTypes("Séance 2", ["Dos", "Quadriceps"]), ["haut", "bas"]);
  assert.deepEqual(warmupTypes("Séance libre", []), ["haut", "bas"]);
});

test("l'échauffement reste court, sans poids du corps", () => {
  for (const label of ["Haut du corps", "Jambes", "Corps entier"]) {
    const p = warmupPlan(label, []);
    assert.ok(p.light.length <= 2 && p.joints.length <= 4, label);
    assert.ok(!/poids du corps|squat|fente/i.test(p.light.join(" ")), label);
  }
});

test("la montée part de la série la plus lourde, pas de la dernière", () => {
  const [p] = buildMovementPreps([{ name: "Presse à cuisses", position: 0 }], { "presse à cuisses": { weight: 30 } }, { "presse à cuisses": [{ weight: 46 }, { weight: 30 }] });
  assert.deepEqual(p.ramps, [{ weightKg: 22.5, reps: 8 }, { weightKg: 32.5, reps: 5 }, { weightKg: 40, reps: 3 }]);
});

test("petite charge : pas 2 fois le même poids, jamais plus que la charge du jour", () => {
  const [p] = buildMovementPreps([{ name: "Curl", position: 0 }], { curl: { weight: 5 } });
  assert.deepEqual(p.ramps.map((r) => r.weightKg), [2.5]);
});

test("charge inconnue : aucune série inventée, 3 mouvements au plus", () => {
  const list = buildMovementPreps([3, 1, 2, 0].map((position) => ({ name: `M${position}`, position })), {});
  assert.deepEqual(list.map((m) => m.exerciseName), ["M0", "M1", "M2"]);
  assert.ok(list.every((m) => m.ramps.length === 0));
});
