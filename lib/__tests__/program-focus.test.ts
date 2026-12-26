import { test } from "node:test";
import assert from "node:assert/strict";
import { focusGap } from "../program-focus";

test("sa priorité a moins de séries qu'un muscle qu'elle n'a pas choisi", () => {
  assert.deepEqual(focusGap({ Fessiers: 4, Dos: 10, Quadriceps: 6 }, ["Fessiers"]), { muscle: "Fessiers", sets: 4, other: "Dos", otherSets: 10 });
  assert.deepEqual(focusGap({ Dos: 10, Quadriceps: 6 }, ["Fessiers"])?.sets, 0);
});

test("rien à dire quand la priorité se voit, ou presque", () => {
  assert.equal(focusGap({ Fessiers: 9, Dos: 10 }, ["Fessiers"]), null);
  assert.equal(focusGap({ Fessiers: 10, Quadriceps: 4, Dos: 6 }, ["Fessiers", "Quadriceps"]), null);
  assert.equal(focusGap({ Fessiers: 4, Dos: 10 }, []), null);
});

test("un programme à peine commencé n'est pas jugé", () => {
  assert.equal(focusGap({ Dos: 6 }, ["Fessiers"]), null);
});
