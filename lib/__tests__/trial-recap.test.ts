import { test } from "node:test";
import assert from "node:assert/strict";
import { trialRecap, trialRecapLines } from "../trial-recap";

const L = (exercise_name: string, weight_kg: number | null, achieved_at: string) => ({ exercise_name, weight_kg, achieved_at });

test("fin des 60 jours : ses séances, et la charge qui a le plus monté", () => {
  const recap = trialRecap(14, [
    L("Presse à cuisses", 60, "2026-11-02"), L("Presse à cuisses", 40, "2026-10-28"),
    L("Tirage vertical", 20, "2026-10-28"), L("tirage vertical ", 32.5, "2026-12-10"),
    L("Gainage", null, "2026-11-01"),
  ]);
  assert.deepEqual(recap?.lift, { name: "Tirage vertical", from: 20, to: 32.5 });
  assert.deepEqual(trialRecapLines(recap), ["T'as fait 14 séances.", "Tirage vertical : de 20 à 32,5 kg."]);
});

test("rien de noté : on ne dit rien, jamais un 0 ni une charge qui a pas bougé", () => {
  assert.equal(trialRecap(0, []), null);
  assert.deepEqual(trialRecapLines(null), []);
  assert.equal(trialRecap(0, [L("Presse à cuisses", 40, "2026-10-28")]), null);
  assert.deepEqual(trialRecapLines(trialRecap(1, [L("Presse à cuisses", 40, "2026-10-28"), L("Presse à cuisses", 35, "2026-11-28")])), ["T'as fait ta première séance."]);
});

test("une charge multipliée par plus de 3 vient d'une autre machine : on ne la fête pas", () => {
  assert.equal(trialRecap(2, [L("Élévations latérales", 12.5, "2026-09-17"), L("Élévations latérales", 55, "2026-11-03")])?.lift, null);
});
