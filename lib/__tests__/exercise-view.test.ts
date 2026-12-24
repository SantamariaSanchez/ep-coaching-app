import test from "node:test";
import assert from "node:assert/strict";
import { MOVEMENTS } from "../exercise-catalogue";
import { bestByMovement, demoSearchUrl, placeFrom, shownExercises, standIns } from "../exercise-view";

const LIST = MOVEMENTS.map((m) => ({ name: m.name, muscle_group: m.group, muscle_subgroup: m.zone, equipment: m.equipment, category: m.category as string }));
const names = (l: { name: string }[]) => l.map((e) => e.name);
const by = (n: string) => LIST.find((e) => e.name === n)!;

test("en salle, aucun exercice de maison", () => {
  const shown = names(shownExercises(LIST, null));
  assert.ok(shown.includes("Tirage vertical"));
  for (const n of ["Pompes", "Squat sans charge", "Développé haltères au sol"]) assert.ok(!shown.includes(n), n);
});

test("chez elle sans rien, seulement ce qui se fait sans matériel", () => {
  const shown = names(shownExercises(LIST, placeFrom("domicile_minimal")));
  assert.ok(shown.includes("Pompes"));
  for (const n of ["Tirage vertical", "Presse à cuisses"]) assert.ok(!shown.includes(n), n);
});

test("chez elle avec du matériel, les haltères sont là", () => {
  const shown = names(shownExercises(LIST, placeFrom("domicile_equipe")));
  assert.ok(shown.includes("Squat gobelet"));
  assert.ok(!shown.includes("Hack squat"));
});

test("en salle ou sans réponse, aucun filtre de matériel", () => {
  assert.equal(placeFrom("salle"), null);
  assert.equal(placeFrom(null), null);
});

test("machine prise : même muscle, la même zone d'abord", () => {
  const out = standIns(by("Tirage vertical"), shownExercises(LIST, null));
  assert.equal(out[0].muscle_subgroup, "Grand dorsal");
  assert.ok(out.every((e) => e.muscle_group === "Dos" && e.name !== "Tirage vertical"));
  assert.ok(out.length <= 3);
  assert.deepEqual(standIns(by("Tapis"), LIST), []);
});

test("la meilleure série regroupe les variantes et garde la plus lourde", () => {
  const best = bestByMovement([
    { exercise_name: "Tirage vertical prise serrée", weight_kg: 40, reps: 8 },
    { exercise_name: "Tirage vertical", weight_kg: 45, reps: 6 },
    { exercise_name: "Tirage vertical", weight_kg: 45, reps: 9 },
    { exercise_name: "Mon exercice à moi", weight_kg: 12, reps: null },
  ]);
  assert.deepEqual(best["Tirage vertical"], { kg: 45, reps: 9 });
  assert.deepEqual(best["Mon exercice à moi"], { kg: 12, reps: null });
});

test("le lien de démonstration cherche le nom exact", () => {
  assert.ok(demoSearchUrl("Leg curl assis").includes("Leg%20curl%20assis"));
});
