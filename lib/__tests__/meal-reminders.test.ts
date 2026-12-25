import test from "node:test";
import assert from "node:assert/strict";
import { mealsToRemind, type ReminderBlock } from "../meal-reminders";
import { MEAL_SLOT_TIMES, MEAL_SLOT_TITLES, timeToMinutes } from "../meal-slots";
import { blockTarget } from "../client-home";
import { selfPath } from "../home-paths";

const DATE = "2026-12-25"; // vendredi
const meal = (slot: string, time: string, more: Partial<ReminderBlock> = {}): ReminderBlock => ({ day_of_week: 5, start_time: `${time}:00`, label: "Repas", icon: "repas", link_ref: slot, ...more });
const at = (hhmm: string, blocks: ReminderBlock[], more = {}) => mealsToRemind({ planned: ["breakfast", "lunch", "lunch", "dinner"], blocks, date: DATE, minutes: timeToMinutes(hhmm), level: "avance", ...more });

test("le rappel suit l'heure de l'agenda, plus celle par défaut", () => {
  const agenda = [meal("breakfast", "05:00"), meal("lunch", "13:15"), meal("dinner", "20:00")];
  assert.deepEqual(at("05:00", agenda), ["breakfast"]);
  assert.deepEqual(at("08:00", agenda), []);
  assert.deepEqual(at("12:30", agenda), []);
  assert.deepEqual(at("13:15", agenda), ["lunch"]);
});

test("une cloche allumée sur un repas : l'agenda prévient déjà, rien en double", () => {
  const agenda = [meal("breakfast", "05:00", { notify: true }), meal("lunch", "12:30", { notify: false })];
  assert.deepEqual(at("05:00", agenda), []);
  assert.deepEqual(at("12:30", agenda), []);
});

test("un repas retiré ou déplacé aujourd'hui seulement est respecté", () => {
  const skipped = meal("lunch", "12:30", { skipped_dates: [DATE] });
  assert.deepEqual(at("12:30", [skipped]), []);
  assert.deepEqual(at("14:00", [skipped, meal("lunch", "14:00", { specific_date: DATE })]), ["lunch"]);
});

test("sans repas dans l'agenda, les heures habituelles, chacune dans un seul passage", () => {
  const seance: ReminderBlock = { day_of_week: 5, start_time: "18:00:00", label: "Séance : Pull", icon: "salle", notify: true };
  assert.deepEqual(at("12:30", [seance]), ["lunch"]);
  for (const time of ["12:30", "12:37", "12:38", "12:44"]) {
    let hits = 0;
    for (let m = 0; m < 24 * 60; m += 15) hits += mealsToRemind({ planned: ["lunch"], blocks: [meal("lunch", time)], date: DATE, minutes: m, level: "avance" }).length;
    assert.equal(hits, 1, time);
  }
});

test("un suivi léger ne reçoit pas un rappel par repas", () => {
  assert.deepEqual(at("08:00", [], { level: "standard" }), []);
  assert.deepEqual(at("12:30", [], { level: "standard" }), ["lunch"]);
  assert.deepEqual(at("12:30", [], { level: "simple" }), []);
});

test("chaque repas a sa phrase, sans « du collation »", () => {
  for (const slot of Object.keys(MEAL_SLOT_TIMES)) assert.ok(MEAL_SLOT_TITLES[slot], slot);
  assert.ok(!Object.values(MEAL_SLOT_TITLES).some((t) => /du (collation|boisson)/.test(t)));
});

test("le rappel d'un bloc ouvre ce dont il parle", () => {
  assert.equal(blockTarget(meal("lunch", "12:30")).href, "/dashboard/client/nutrition?repas=lunch");
  assert.equal(selfPath(blockTarget(meal("lunch", "12:30")).href), "/dashboard/coach/moi/nutrition?repas=lunch");
  assert.equal(blockTarget({ icon: "salle", label: "Séance", start_time: "18:00" }).href, "/dashboard/client/program");
  assert.equal(blockTarget({ icon: null, label: "Lecture", start_time: "22:30" }).href, "/dashboard/client/agenda");
});
