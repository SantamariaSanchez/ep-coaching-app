import { test } from "node:test";
import assert from "node:assert/strict";


test("durée lisible et fin qui suit le début", async () => {
  const { durationLabel, shiftEnd } = await import("../agenda-engine");
  assert.equal(durationLabel(30), "30 min");
  assert.equal(durationLabel(90), "1h30");
  assert.equal(durationLabel(120), "2h");
  assert.equal(shiftEnd("05:29", "05:30", "06:00"), "06:01");
  assert.equal(shiftEnd("09:00", "10:30", "23:30"), "24:00");
  assert.equal(shiftEnd("10:00", "09:00", "11:00"), "09:00");
});
