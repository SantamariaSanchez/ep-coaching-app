import { test } from "node:test";
import assert from "node:assert/strict";
import { daysSince, isStaleScript, staleDaysFor, staleScripts } from "../script-staleness";

const now = new Date("2026-12-15T12:00:00Z");

test("4 jours sans tournage : à corriger", () => {
  assert.equal(isStaleScript({ status: "a_tourner", updated_at: "2026-12-11T12:00:00Z" }, now), true);
  assert.equal(isStaleScript({ status: "a_tourner", updated_at: "2026-12-12T13:00:00Z" }, now), false);
});

test("tourné ou publié : jamais à corriger", () => {
  assert.equal(isStaleScript({ status: "tourne", updated_at: "2026-10-01T00:00:00Z" }, now), false);
  assert.equal(isStaleScript({ status: "publie", updated_at: "2026-10-01T00:00:00Z" }, now), false);
});

test("date inconnue : pas de faux signal", () => {
  assert.equal(daysSince(null, now), null);
  assert.equal(isStaleScript({ status: "a_tourner", updated_at: null }, now), false);
});

test("les plus anciens d'abord", () => {
  const rows = [
    { id: "b", status: "a_tourner", updated_at: "2026-12-09T00:00:00Z" },
    { id: "a", status: "a_tourner", updated_at: "2026-11-01T00:00:00Z" },
    { id: "c", status: "a_tourner", updated_at: "2026-12-15T00:00:00Z" },
  ];
  assert.deepEqual(staleScripts(rows, now).map((r) => r.id), ["a", "b"]);
});

test("YouTube : 14 jours avant d'être à corriger, un reel reste à 4", () => {
  assert.equal(isStaleScript({ status: "a_tourner", platform: "youtube", updated_at: "2026-12-10T12:00:00Z" }, now), false);
  assert.equal(isStaleScript({ status: "a_tourner", platform: "youtube", updated_at: "2026-12-01T12:00:00Z" }, now), true);
  assert.equal(isStaleScript({ status: "a_tourner", platform: "instagram", updated_at: "2026-12-10T12:00:00Z" }, now), true);
  assert.equal(staleDaysFor("youtube"), 14);
  assert.equal(staleDaysFor(null), 4);
});
