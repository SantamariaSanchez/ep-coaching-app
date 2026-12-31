import { test } from "node:test";
import assert from "node:assert/strict";
import { HABITS, bumpHabit, emptyDay, habitValue, isDayRespected } from "../business-habits";
import { foodFlame } from "../food-streak";

test("un appui sur + ajoute un pas rond, un appui sur - en retire un, jamais sous 0", () => {
  let day = emptyDay("2026-12-24");
  assert.equal(isDayRespected(day), false);
  day = bumpHabit(day, "contentMinutes", 1);
  assert.equal(day.contentMinutes, 30);
  assert.equal(isDayRespected(day), true);
  day = bumpHabit(day, "contentMinutes", -1);
  assert.equal(day.contentMinutes, null);
  assert.equal(bumpHabit(day, "contentMinutes", -1).contentMinutes, null);
  // Une ancienne saisie de 12 pages retombe sur un nombre rond.
  assert.equal(bumpHabit({ ...day, readingPages: 12 }, "readingPages", 1).readingPages, 15);
  assert.equal(bumpHabit({ ...day, readingPages: 12 }, "readingPages", -1).readingPages, 10);
});

test("relire ses objectifs se compte jusqu'à 3 fois : matin, midi, soir", () => {
  let day = emptyDay("2026-12-24");
  for (const n of [1, 2, 3, 3]) {
    day = bumpHabit(day, "goals", 1);
    assert.equal(habitValue(day, "goals"), n);
  }
  assert.equal(day.objectivesEvening, true);
  day = bumpHabit(day, "goals", -1);
  assert.deepEqual([day.objectivesMorning, day.objectivesMidday, day.objectivesEvening], [true, true, false]);
});

test("la flamme ne retombe pas à 0 le matin, avant le premier geste", () => {
  assert.equal(foodFlame(["2026-12-21", "2026-12-22", "2026-12-23"], "2026-12-24").current, 3);
});

test("chaque geste a un nom en français, sans mot anglais", () => {
  for (const h of HABITS) assert.ok(!/outreach|reflect|review|step/i.test(h.label), h.label);
});
