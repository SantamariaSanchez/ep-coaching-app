import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultQuietHours, isWithinQuietHours } from "../quiet-hours";

const at = (iso: string) => new Date(iso);

test("sans réglage ni agenda, silence de 22 h à 7 h", () => {
  assert.deepEqual(defaultQuietHours(null), { start: 22, end: 7 });
  assert.equal(isWithinQuietHours(null, null, at("2026-12-25T21:30:00Z")), true); // 22 h 30 à Paris
  assert.equal(isWithinQuietHours(null, null, at("2026-12-25T11:00:00Z")), false);
});

test("quelqu'un qui travaille la nuit : le silence suit son sommeil", () => {
  const awake = { start: 16 * 60, end: 8 * 60 }; // levée à 16 h, couchée à 8 h
  assert.deepEqual(defaultQuietHours(awake), { start: 8, end: 16 });
  assert.equal(isWithinQuietHours(null, null, at("2026-12-25T21:30:00Z"), { awake }), false); // son déjeuner, 22 h 30
  assert.equal(isWithinQuietHours(null, null, at("2026-12-25T11:00:00Z"), { awake }), true); // elle dort à midi
});

test("l'heure est celle de la personne, pas celle de Paris", () => {
  const now = at("2026-12-25T22:00:00Z"); // 23 h à Paris, 18 h en Guadeloupe
  assert.equal(isWithinQuietHours(null, null, now), true);
  assert.equal(isWithinQuietHours(null, null, now, { tz: "America/Guadeloupe" }), false);
  assert.equal(isWithinQuietHours(null, null, at("2026-12-25T08:00:00Z"), { tz: "America/Guadeloupe" }), true); // 4 h là-bas
});

test("son réglage passe avant, et la même heure 2 fois coupe le silence", () => {
  const awake = { start: 16 * 60, end: 8 * 60 };
  assert.equal(isWithinQuietHours(23, 6, at("2026-12-25T22:30:00Z"), { awake }), true);
  assert.equal(isWithinQuietHours(0, 0, at("2026-12-25T02:00:00Z"), { awake }), false);
});

test("un coucher à minuit pile donne un silence qui commence à 0 h", () => {
  assert.deepEqual(defaultQuietHours({ start: 7 * 60 + 30, end: 1440 }), { start: 0, end: 7 });
});
