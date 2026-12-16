import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSetScheme, schemeMain, techniqueFromScheme, schemeSuffix, looksUnilateral } from "../set-scheme";
import { parseRepScheme } from "../set-targets";
import { techniqueForm } from "../live-session";

test("série construite : rest-pause, partielles, fourchette", () => {
  assert.deepEqual(parseSetScheme("5+2+1"), { main: "5", minis: [2, 1], partials: null });
  assert.deepEqual(parseSetScheme("6 + 2p"), { main: "6", minis: [], partials: 2 });
  assert.deepEqual(parseSetScheme("8-10 + 3 partielles"), { main: "8-10", minis: [], partials: 3 });
  assert.deepEqual(parseSetScheme("12+4+4+2p"), { main: "12", minis: [4, 4], partials: 2 });
  assert.equal(parseSetScheme("8-12"), null);
  assert.equal(parseSetScheme("6+2p+1"), null);
  assert.equal(parseSetScheme("abc+2"), null);
});

test("série construite : la cible principale reste lisible", () => {
  assert.equal(schemeMain("6+2p"), "6");
  assert.equal(schemeMain("10-12"), "10-12");
  assert.deepEqual(parseRepScheme("5+2+1", 1)?.[0], parseRepScheme("5", 1)?.[0]);
});

test("série construite : technique déduite en un geste", () => {
  assert.equal(techniqueFromScheme("6+2p", null), "partials");
  assert.equal(techniqueFromScheme("5+2+1", ""), "rest_pause");
  assert.equal(techniqueFromScheme("12+4+4+4", "myo_reps"), "myo_reps");
  assert.equal(techniqueFromScheme("8-10", "drop_set"), "drop_set");
  assert.equal(schemeSuffix(parseSetScheme("5+2+1")), " + 2 + 1");
  assert.equal(schemeSuffix(parseSetScheme("6+2p")), " + 2 part.");
});

test("séance : la structure programmée s'applique à chaque série avec ses cibles", () => {
  const f1 = techniqueForm("rest_pause", 0, 2, "5+2+1");
  assert.equal(f1.segments, "rest_pause");
  assert.deepEqual(f1.segmentTargets, [2, 1]);
  assert.equal(f1.defaultCount, 2);
  const p = techniqueForm("partials", 0, 3, "6+2p");
  assert.equal(p.partials, true);
  assert.equal(p.partialsTarget, 2);
  // Sans structure tapée : comportement d'avant (dernière série seulement).
  assert.equal(techniqueForm("rest_pause", 0, 2, "8").segments, null);
  assert.equal(techniqueForm("rest_pause", 1, 2, "8").segments, "rest_pause");
});

test("unilatéral : proposé d'après le nom", () => {
  assert.equal(looksUnilateral("Élévation latérale unilatérale"), true);
  assert.equal(looksUnilateral("Élévation latérale uni"), true);
  assert.equal(looksUnilateral("Squat bulgare"), true);
  assert.equal(looksUnilateral("Rowing haltère 1 bras"), true);
  assert.equal(looksUnilateral("Développé couché"), false);
  assert.equal(looksUnilateral("Curl unique"), false);
});
