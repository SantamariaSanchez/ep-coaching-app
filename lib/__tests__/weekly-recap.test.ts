import { test } from "node:test";
import assert from "node:assert/strict";
import { weeklyRecapLine } from "@/lib/weekly-recap-format";
import { countedDays, yearPace } from "@/lib/weekly-review-helpers";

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

test("moins de séances que prévu : ce que ça fait sur un an, et rien d'autre", () => {
  assert.deepEqual(yearPace({ sessionsDone: 2, sessionsPlanned: 3, isCurrentWeek: false }), { perWeek: 2, perYear: 104 });
  assert.deepEqual(yearPace({ sessionsDone: 1, sessionsPlanned: 2, isCurrentWeek: false }), { perWeek: 1, perYear: 52 });
  // Tout est fait, semaine en cours, aucune séance ou aucun programme : pas de phrase.
  assert.equal(yearPace({ sessionsDone: 3, sessionsPlanned: 3, isCurrentWeek: false }), null);
  assert.equal(yearPace({ sessionsDone: 1, sessionsPlanned: 3, isCurrentWeek: true }), null);
  assert.equal(yearPace({ sessionsDone: 0, sessionsPlanned: 3, isCurrentWeek: false }), null);
  assert.equal(yearPace({ sessionsDone: 2, sessionsPlanned: null, isCurrentWeek: false }), null);
});
