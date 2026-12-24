import test from "node:test";
import assert from "node:assert/strict";
import { daysToInput, emptyDay, groupRepeats, timesPerWeek, upgradeDays } from "../../components/program-builder/sheet-model";

const day = (label: string, weekdays: number[]) => {
  const d = emptyDay(label, 1, weekdays);
  d.rows[0] = { ...d.rows[0], name: "Tirage vertical", sets: "3", reps: "8-12" };
  return d;
};

test("une séance placée 2 fois est enregistrée 2 fois, dans l'ordre de la semaine", () => {
  const out = daysToInput([day("Push", [1, 4]), day("Pull", [2, 5]), day("Legs", [3])]);
  assert.deepEqual(out.map((d) => [d.day_label, d.weekday]), [["Push", 1], ["Pull", 2], ["Legs", 3], ["Push", 4], ["Pull", 5]]);
});

test("à la réouverture, les copies identiques redeviennent une séance", () => {
  const out = daysToInput([day("Push", [1, 4]), day("Pull", [])]);
  const back = groupRepeats(out);
  assert.deepEqual(back.map((b) => [b.day.day_label, b.weekdays]), [["Push", [1, 4]], ["Pull", []]]);
});

test("2 séances du même nom mais différentes restent séparées", () => {
  const out = daysToInput([day("Push", [1]), { ...day("Push", [4]), notes: "Lourd" }]);
  assert.equal(groupRepeats(out).length, 2);
});

test("un brouillon d'avant garde son jour", () => {
  const { weekdays: _, ...old } = day("Push", []);
  const [d] = upgradeDays([{ ...old, weekday: 3 } as never]);
  assert.deepEqual(d.weekdays, [3]);
  assert.equal(timesPerWeek(d), 1);
});
