import test from "node:test";
import assert from "node:assert/strict";
import { cleanMealTimes, planMealBlocks, usualMealTimes, type MealAgendaBlock } from "../meal-agenda";
import { missingNeeds } from "../diet-needs";

const b = (id: string, day: number, start: string, end: string, slot: string, more: Partial<MealAgendaBlock> = {}): MealAgendaBlock => ({ id, day_of_week: day, start_time: `${start}:00`, end_time: `${end}:00`, label: "Repas", icon: "repas", link_ref: slot, ...more });

test("une heure changée déplace le repas et garde sa durée", () => {
  const p = planMealBlocks([b("a", 1, "12:30", "13:15", "lunch")], [{ day: 1, slot: "lunch", time: "13:00" }]);
  assert.deepEqual(p, { move: [{ id: "a", day: 1, start: "13:00", end: "13:45" }], add: [], remove: [] });
});

test("la même heure ne touche à rien", () => {
  assert.deepEqual(planMealBlocks([b("a", 1, "12:30", "13:15", "lunch")], [{ day: 1, slot: "lunch", time: "12:30" }]), { move: [], add: [], remove: [] });
});

test("un repas absent de l'agenda est ajouté, et prévient comme les autres", () => {
  const p = planMealBlocks([b("a", 1, "08:00", "08:30", "breakfast", { notify: true })], [{ day: 1, slot: "breakfast", time: "08:00" }, { day: 1, slot: "afternoon", time: "16:00" }]);
  assert.equal(p.add.length, 1);
  assert.deepEqual([p.add[0].start, p.add[0].end, p.add[0].link_ref, p.add[0].notify], ["16:00", "16:15", "afternoon", true]);
});

test("un repas qui n'est plus dans la diète s'en va, sauf s'il porte une note", () => {
  const blocks = [b("a", 1, "10:30", "10:45", "morning"), b("c", 1, "16:00", "16:15", "afternoon", { notes: "chez maman" }), b("d", 2, "10:30", "10:45", "morning")];
  assert.deepEqual(planMealBlocks(blocks, [{ day: 1, slot: "lunch", time: "12:30" }]).remove, ["a"]);
});

test("un repas daté ou une séance ne bougent jamais", () => {
  const blocks = [b("a", 1, "12:30", "13:00", "lunch", { specific_date: "2026-12-28" }), b("s", 1, "18:00", "19:00", "", { label: "Séance : Haut", icon: "salle", link_ref: "Haut" })];
  const p = planMealBlocks(blocks, [{ day: 1, slot: "lunch", time: "13:00" }]);
  assert.deepEqual([p.move.length, p.add.length, p.remove.length], [0, 1, 0]);
});

test("une demande bancale est nettoyée", () => {
  assert.deepEqual(cleanMealTimes([{ day: 9, slot: "lunch", time: "12:30" }, { day: 1, slot: "x", time: "12:30" }, { day: 1, slot: "lunch", time: "25:00" }, { day: 1, slot: "lunch", time: "12:30" }]), [{ day: 1, slot: "lunch", time: "12:30" }]);
  assert.deepEqual(cleanMealTimes("oui"), []);
});

test("l'heure habituelle est la plus fréquente de la semaine", () => {
  assert.deepEqual(usualMealTimes([b("a", 1, "12:30", "13:00", "lunch"), b("c", 2, "13:00", "13:30", "lunch"), b("d", 3, "13:00", "13:30", "lunch")]), { lunch: "13:00" });
});

test("ce qui manque dans l'assiette se dit en familles", () => {
  const riz = { name: "Riz basmati", category: "Féculents" }, poulet = { name: "Poulet", category: "Viandes" };
  assert.deepEqual(missingNeeds("lunch", [riz, poulet]).map((n) => n.key), ["legume", "gras"]);
  assert.deepEqual(missingNeeds("preworkout", [riz]), []);
  assert.deepEqual(missingNeeds("intraworkout", []), []);
});
