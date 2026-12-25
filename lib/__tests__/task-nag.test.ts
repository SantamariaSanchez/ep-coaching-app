import test from "node:test";
import assert from "node:assert/strict";
import { NAG_CHOICES, NAG_ONCE, isDaytime, nagDue, parisHour } from "../task-nag";

const at = (iso: string) => new Date(iso);

test("un rappel « une fois » n'est jamais renvoyé", () => {
  assert.equal(nagDue({ nag_minutes: NAG_ONCE, last_notified_at: "2026-12-20T09:00:00Z" }, at("2026-12-25T10:00:00Z")), false);
  assert.equal(NAG_CHOICES[0], NAG_ONCE);
});

test("aucune relance la nuit, même en retard de 3 jours", () => {
  // 02:30 à Paris, puis 21:00 à Paris.
  assert.equal(nagDue({ nag_minutes: 120, last_notified_at: "2026-12-22T09:00:00Z" }, at("2026-12-25T01:30:00Z")), false);
  assert.equal(isDaytime(at("2026-12-25T20:00:00Z")), false);
  assert.equal(isDaytime(at("2026-12-25T07:00:00Z")), true);
});

test("la relance part quand le délai est passé, en journée", () => {
  assert.equal(nagDue({ nag_minutes: 120, last_notified_at: "2026-12-25T09:00:00Z" }, at("2026-12-25T10:30:00Z")), false);
  assert.equal(nagDue({ nag_minutes: 120, last_notified_at: "2026-12-25T09:00:00Z" }, at("2026-12-25T11:00:00Z")), true);
});

test("l'heure de Paris suit l'heure d'été", () => {
  assert.equal(parisHour(at("2026-07-01T06:00:00Z")), 8);
  assert.equal(parisHour(at("2026-12-01T23:00:00Z")), 0);
});
