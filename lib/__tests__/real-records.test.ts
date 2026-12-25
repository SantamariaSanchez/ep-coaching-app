import { test } from "node:test";
import assert from "node:assert/strict";
import { beatsRecord, realRecords } from "../real-records";

const row = (exercise_name: string, weight_kg: number, achieved_at: string) => ({ exercise_name, weight_kg, achieved_at });

test("la première charge notée n'est pas un record", () => {
  assert.deepEqual(realRecords([row("Presse", 20, "2026-12-01"), row("Tirage", 15, "2026-12-01")]), []);
  assert.equal(beatsRecord(20, null), false);
});

test("la charge qui bat la précédente en est un, l'égalité non", () => {
  const rows = [row("Presse", 25, "2026-12-08"), row("Presse ", 20, "2026-12-01"), row("presse", 25, "2026-12-15")];
  assert.deepEqual(realRecords(rows).map((r) => [r.weight_kg, r.achieved_at]), [[25, "2026-12-08"]]);
  assert.equal(beatsRecord(25, 20), true);
  assert.equal(beatsRecord(20, 20), false);
});

test("le premier jour, plusieurs charges ne font pas un record", () => {
  assert.deepEqual(realRecords([row("Crunch", 35, "2026-12-01"), row("Crunch", 37.5, "2026-12-01")]), []);
});
