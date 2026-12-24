import { test } from "node:test";
import assert from "node:assert/strict";
import { buildLighterProgram, fullProgramName, lighterChoices, spreadWeekdays } from "../lighter-program";
import { estimateMinutes } from "../program-week";
import type { ProgramWithDays } from "@/utils/programs";

const D: [string, number, [string, string, number][]][] = [
  ["Push", 2, [["Développé incliné smith", "Pectoraux", 2], ["Pec deck", "Pectoraux", 3], ["Élévations latérales machine", "Épaules", 4], ["Extension triceps poulie haute", "Triceps", 3]]],
  ["Pull", 3, [["Tirage vertical neutre", "Dos", 2], ["Rowing haltères", "Dos", 2], ["Curl pupitre", "Biceps", 3], ["Crunch poulie haute", "Abdominaux", 3]]],
  ["Legs", 4, [["Hack squat", "Quadriceps", 2], ["Leg extension", "Quadriceps", 3], ["Leg curl allongé", "Ischio-jambiers", 3], ["Hip thrust machine", "Fessiers", 1], ["Mollets assis", "Mollets", 4]]],
  ["Upper", 6, [["Développé épaules machine neutre", "Épaules", 2], ["Tirage assis buste soutenu neutre", "Dos", 2]]],
  ["Legs 2", 7, [["Presse pieds bas linéaire", "Quadriceps", 2], ["Soulevé de terre jambes tendues barre", "Ischio-jambiers", 2]]],
];
const program = {
  id: "p", name: "Ma prog", type: "Custom",
  days: D.map(([l, w, ex], i) => ({ id: l, day_label: l, weekday: w, position: i, exercises: ex.map(([name, muscle_group, sets], j) => ({ id: `${i}${j}`, name, muscle_group, sets, reps: "8-10", rir: 1, rest_seconds: 120, position: j, is_direct: true, superset_group: "A" })) })),
} as unknown as ProgramWithDays;

test("deux séances : tous les grands muscles à chaque séance, seulement ses exercices", () => {
  const p = buildLighterProgram(program, 2);
  assert.equal(p.days.length, 2);
  const own = new Set(D.flatMap(([, , ex]) => ex.map((e) => e[0])));
  for (const d of p.days) {
    const g = new Set(d.exercises.map((e) => e.muscle_group));
    for (const m of ["Quadriceps", "Dos", "Pectoraux", "Ischio-jambiers"]) assert.ok(g.has(m), `${d.day_label} sans ${m}`);
    assert.equal(new Set(d.exercises.map((e) => e.name)).size, d.exercises.length);
    for (const e of d.exercises) {
      assert.ok(own.has(e.name));
      assert.ok(e.sets! >= 2 && e.sets! <= 3);
      assert.equal(e.superset_group, null);
    }
    assert.ok((estimateMinutes(d.exercises as never) ?? 0) <= 65);
  }
});
test("les jours restent parmi les siens, bien espacés", () => {
  const w = spreadWeekdays([2, 3, 4, 6, 7], 2);
  assert.ok([3, 4].includes(w[1]! - w[0]!));
  assert.deepEqual(spreadWeekdays([null, null, null], 2), [null, null]);
});
test("nom : version allégée reconnue, et refaire une version ne l'empile pas", () => {
  const p = buildLighterProgram(program, 3);
  assert.equal(fullProgramName(p.name), "Ma prog");
  assert.equal(fullProgramName("Ma prog"), null);
  assert.equal(buildLighterProgram({ ...program, name: p.name }, 2).name, "Ma prog, version 2 séances");
  assert.deepEqual(lighterChoices(5), [2, 3]);
  assert.deepEqual(lighterChoices(2), []);
});
