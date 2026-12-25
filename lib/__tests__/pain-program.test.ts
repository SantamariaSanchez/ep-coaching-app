import test from "node:test";
import assert from "node:assert/strict";
import { exercisesOn, painZonesIn, programBeforePain, withoutExercises, withPainZones } from "@/lib/pain-program";
import { MOVEMENTS } from "@/lib/exercise-catalogue";
import type { ProgramWithDays } from "@/utils/programs";

const ex = (name: string, superset: string | null = null) => ({ id: name, day_id: "d", name, sets: 3, reps: "8-12", rir: 2, rest_seconds: 180, notes: null, position: 0, muscle_group: null, muscle_subgroup: null, is_direct: true, superset_group: superset });
const program = {
  id: "p", client_id: "c", name: "Mon programme", type: null, frequency: 2, created_at: "", is_active: true,
  days: [
    { id: "a", program_id: "p", day_label: "Jambes", position: 0, weekday: 1, exercises: [ex("Fente bulgare", "1"), ex("Leg curl assis", "1"), ex("Hip thrust")] },
    { id: "b", program_id: "p", day_label: "Haut", position: 1, weekday: 4, exercises: [ex("Tirage vertical"), ex("Développé horizontal")] },
  ],
} as unknown as ProgramWithDays;

test("mal au genou : les exercices qui appuient dessus partent, rien ne les remplace", () => {
  assert.deepEqual(exercisesOn(program, ["genou"]), ["Fente bulgare"]);
  const out = withoutExercises(program, ["Fente bulgare"])!;
  assert.deepEqual(out.days.map((d) => d.exercises.map((e) => e.name)), [["Leg curl assis", "Hip thrust"], ["Tirage vertical", "Développé horizontal"]]);
  assert.equal(out.days[0].exercises[0].superset_group, null);
  assert.equal(programBeforePain(out.name), "Mon programme");
  assert.equal(programBeforePain("Mon programme"), null);
});

test("rien à retirer, ou plus rien après : le programme ne bouge pas", () => {
  assert.equal(withoutExercises(program, ["Curl"]), null);
  assert.equal(withoutExercises({ ...program, days: [{ ...program.days[0], exercises: [ex("Fente bulgare")] }] } as ProgramWithDays, ["Fente bulgare"]), null);
});

test("chaque zone écarte au moins un mouvement du catalogue", () => {
  const all = { ...program, days: [{ ...program.days[0], exercises: MOVEMENTS.map((m) => ex(m.name)) }] } as unknown as ProgramWithDays;
  for (const z of ["genou", "dos", "epaule", "hanche", "poignet", "coude", "cheville", "nuque"] as const) assert.ok(exercisesOn(all, [z]).length, z);
});

test("changer les zones garde ce qu'elle a écrit avec ses mots", () => {
  assert.deepEqual(painZonesIn("douleur au genou, douleur à la nuque\nDepuis 2 ans, en descente"), ["genou", "nuque"]);
  assert.equal(withPainZones("douleur au genou\nDepuis 2 ans, en descente", ["dos"]), "douleur en bas du dos\nDepuis 2 ans, en descente");
  assert.equal(withPainZones("Aucune", ["genou"]), "douleur au genou");
  assert.equal(withPainZones("douleur au genou", []), null);
  assert.equal(withPainZones(null, []), null);
});
