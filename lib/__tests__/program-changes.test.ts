import { test } from "node:test";
import assert from "node:assert/strict";
import { diffPrograms, isNewProgram, programSnapshot } from "../program-changes";

const day = (day_label: string, ...ex: [string, number, string, string?][]) => ({ day_label, exercises: ex.map(([name, sets, reps, notes]) => ({ name, sets, reps, notes: notes ?? null })) });
const before = programSnapshot([day("Bas", ["Squat", 3, "8-12"], ["Leg curl", 3, "10"]), day("Haut", ["Tirage vertical", 3, "10"])]);

test("rien n'a bougé : aucune ligne, même si la casse change", () => {
  assert.deepEqual(diffPrograms(before, before), []);
  assert.deepEqual(diffPrograms(before, before.map((l) => ({ ...l, name: l.name.toUpperCase() }))), []);
});

test("ajout, retrait, réglage et consigne", () => {
  const after = programSnapshot([day("Bas", ["Squat", 4, "8-12", "Descends plus bas"], ["Hip thrust", 3, "10"]), day("Haut", ["Tirage vertical", 3, "10"])]);
  assert.deepEqual(diffPrograms(before, after), [
    { kind: "reglage", day: "Bas", name: "Squat", from: "3 × 8-12", to: "4 × 8-12" },
    { kind: "consigne", day: "Bas", name: "Squat" },
    { kind: "ajout", day: "Bas", name: "Hip thrust", target: "3 × 10" },
    { kind: "retrait", day: "Bas", name: "Leg curl" },
  ]);
});

test("un exercice qui change de séance est déplacé, pas retiré puis ajouté", () => {
  const after = programSnapshot([day("Bas", ["Squat", 3, "8-12"]), day("Haut", ["Tirage vertical", 3, "10"], ["Leg curl", 3, "10"])]);
  assert.deepEqual(diffPrograms(before, after), [{ kind: "jour", name: "Leg curl", from: "Bas", to: "Haut" }]);
});

test("le même exercice ajouté un autre jour laisse l'ancien à sa place", () => {
  const after = programSnapshot([day("Haut", ["Squat", 3, "8-12"], ["Tirage vertical", 3, "10"]), day("Bas", ["Squat", 3, "8-12"], ["Leg curl", 3, "10"])]);
  assert.deepEqual(diffPrograms(before, after), [{ kind: "ajout", day: "Haut", name: "Squat", target: "3 × 8-12" }]);
});

test("un programme refait de zéro ne se montre pas en liste", () => {
  const other = programSnapshot([day("A", ["Presse", 3, "10"], ["Rowing", 3, "10"], ["Squat", 3, "8"])]);
  assert.equal(isNewProgram(before, other), true);
  assert.equal(isNewProgram(before, before), false);
});
