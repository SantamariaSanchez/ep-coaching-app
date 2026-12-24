import { test } from "node:test";
import assert from "node:assert/strict";
import { metersBetween } from "../gym";

test("distance entre deux points", () => {
  const a = { lat: 45.9, lng: 6.12 };
  assert.equal(metersBetween(a, a), 0);
  // Un millième de degré de latitude : 111 m, partout sur Terre.
  assert.ok(Math.abs(metersBetween(a, { lat: 45.901, lng: 6.12 }) - 111.2) < 0.5);
  // En longitude, plus court à cette hauteur : 77 m.
  assert.ok(Math.abs(metersBetween(a, { lat: 45.9, lng: 6.121 }) - 77.4) < 0.5);
});
