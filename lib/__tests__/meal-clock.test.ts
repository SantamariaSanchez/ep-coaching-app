import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_WINDOW } from "../agenda-engine";
import { pickFocusMeal, slotAt, slotEnd } from "../diet-day";
import { mealsToRemind } from "../meal-reminders";
import { MEAL_SLOT_TIMES } from "../meal-slots";
import { usualTimes } from "../meal-times";

const night = { start: 16 * 60, end: 8 * 60 };
const slots = ["breakfast", "lunch", "afternoon", "dinner"];

test("une journée habituelle garde ses heures : rien ne change pour elle", () => {
  const clock = usualTimes(DEFAULT_WINDOW);
  assert.deepEqual(clock, MEAL_SLOT_TIMES);
  for (const h of ["06:00", "09:59", "10:00", "13:00", "14:30", "17:31", "21:00", "23:59"]) {
    assert.deepEqual(pickFocusMeal(slots, {}, h, clock), pickFocusMeal(slots, {}, h), h);
    assert.equal(slotAt(h, clock), slotAt(h), h);
  }
});

test("levée à 16 h, couchée à 8 h : ses repas tombent dans sa journée", () => {
  const clock = usualTimes(night);
  assert.ok(clock.breakfast >= "17:00" && clock.breakfast <= "19:00", clock.breakfast);
  assert.ok(clock.lunch >= "21:30" && clock.lunch <= "23:30", clock.lunch);
  assert.ok(clock.dinner >= "05:00" && clock.dinner <= "07:00", clock.dinner);
  // 20 h : le prochain repas est son déjeuner, pas le dîner de tout le monde.
  assert.equal(pickFocusMeal(slots, { afternoon: "mange", dinner: "mange", breakfast: "mange" }, "20:00", clock)?.slot, "lunch");
  assert.equal(slotAt("18:00", clock), "breakfast");
  assert.equal(slotAt("22:30", clock), "lunch");
  assert.equal(slotAt("06:30", clock), "dinner");
});

test("un repas posé à 14 h dans l'agenda n'est pas « pas coché » à 14 h 30", () => {
  assert.equal(slotEnd("lunch"), "14:30");
  assert.equal(slotEnd("lunch", { lunch: "14:00" }), "16:00");
  assert.equal(slotEnd("dinner", { dinner: "22:00" }), "23:59");
});

test("un rappel de repas ne réveille personne", () => {
  const ask = { planned: slots, blocks: [], date: "2026-12-25", level: "avance" as const };
  assert.deepEqual(mealsToRemind({ ...ask, minutes: 8 * 60 }), ["breakfast"]);
  assert.deepEqual(mealsToRemind({ ...ask, minutes: 8 * 60, window: night }), []);
  assert.deepEqual(mealsToRemind({ ...ask, minutes: 12 * 60 + 30, window: night }), []);
});
