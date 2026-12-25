import { test } from "node:test";
import assert from "node:assert/strict";
import { weeklyRecapLine } from "@/lib/weekly-recap-format";
import { countedDays } from "@/lib/weekly-review-helpers";

test("ce qui a été fait, en une phrase", () => {
  assert.equal(weeklyRecapLine({ sessions: 3, foodDays: 4 }), "3 séances faites et 4 jours de repas notés cette semaine.");
  assert.equal(weeklyRecapLine({ sessions: 1, foodDays: 1 }), "Une séance faite et un jour de repas noté cette semaine.");
});

test("un zéro ne se dit pas, et rien à raconter n'envoie rien", () => {
  assert.equal(weeklyRecapLine({ sessions: 0, foodDays: 2 }), "2 jours de repas notés cette semaine.");
  assert.equal(weeklyRecapLine({ sessions: 2, foodDays: 0 }), "2 séances faites cette semaine.");
  assert.equal(weeklyRecapLine({ sessions: 0, foodDays: 0 }), null);
});

test("ni score ni poids dans une notification", () => {
  for (let s = 0; s <= 7; s++) for (let f = 0; f <= 7; f++) {
    assert.doesNotMatch(weeklyRecapLine({ sessions: s, foodDays: f }) ?? "", /\/7|poids|kg|\b0\b/);
  }
});

test("les jours d'avant l'inscription ne comptent pas", () => {
  assert.deepEqual(countedDays("2026-12-21", "2026-12-25", "2026-12-24"), ["2026-12-24", "2026-12-25"]);
  assert.equal(countedDays("2026-12-21", "2026-12-25", null).length, 5);
  assert.equal(countedDays("2026-12-14", "2026-12-20", "2026-11-01").length, 7);
});
