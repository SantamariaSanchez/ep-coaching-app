import { test } from "node:test";
import assert from "node:assert/strict";
import { fillEmptyLog, parseHealthDays } from "../health-ingest";

const T = "2026-12-24";

test("une journée complète est lue, arrondie", () => {
  const [d] = parseHealthDays([{ date: T, steps: 8421, sleep_min: 452, bedtime: "23:10", wake: "06:58", resting_hr: 54.4, hrv: 61.6, weight: 58.24 }], T)!;
  assert.deepEqual(d, { date: T, steps: 8421, sleepHours: 7.53, bedtime: "23:10", wake: "06:58", restingHr: 54, hrv: 62, weight: 58.2 });
});

test("une mesure absurde est ignorée, les autres passent", () => {
  const [d] = parseHealthDays([{ date: T, steps: 900000, sleep_min: 5, bedtime: "25:00", resting_hr: 400, weight: "58" }], T)!;
  assert.deepEqual(d, { date: T, steps: null, sleepHours: null, bedtime: null, wake: null, restingHr: null, hrv: null, weight: null });
});

test("date absente, future ou trop vieille : tout l'envoi est refusé", () => {
  for (const date of [undefined, "", "2027-01-15", "2026-10-01", "hier"]) assert.equal(parseHealthDays([{ date, steps: 10 }], T), null);
  assert.equal(parseHealthDays([], T), null);
  assert.equal(parseHealthDays(Array.from({ length: 8 }, () => ({ date: T })), T), null);
});

test("rien n'écrase une saisie, et le poids attend le feu vert", () => {
  const [d] = parseHealthDays([{ date: T, sleep_min: 480, bedtime: "23:00", wake: "07:00", resting_hr: 55, weight: 60 }], T)!;
  assert.deepEqual(fillEmptyLog({ sleep_hours: 6 }, d, false), { resting_hr: 55 });
  assert.deepEqual(fillEmptyLog(null, d, true), { sleep_hours: 8, bedtime_actual: "23:00", wake_time_actual: "07:00", resting_hr: 55, weight_morning: 60 });
});
