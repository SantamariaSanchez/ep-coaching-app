import { test } from "node:test";
import assert from "node:assert/strict";
import { computePhasePilot, WEIGHT_SENTENCES, type PhasePilotInput } from "@/lib/phase-pilot";
import { addDaysIso } from "@/lib/roadmap-weeks";
import { EN } from "@/lib/i18n-en";

const today = "2026-12-25";
const phase = (type: string, label: string, a: number, b: number) => ({ type, label, start_date: addDaysIso(today, a), end_date: addDaysIso(today, b) });
/** 1 pesée par jour pendant n jours, à x kg par semaine, avec le petit bruit d'une vraie pesée. */
const weights = (n: number, perWeek: number, from = 64) => Array.from({ length: n }, (_, i) => ({ date: addDaysIso(today, i - n + 1), kg: from + (perWeek * i) / 7 + (i % 2 ? 0.1 : -0.1) }));
const run = (more: Partial<PhasePilotInput>) => computePhasePilot({
  roadmap: { start_date: addDaysIso(today, -45), end_date: addDaysIso(today, 120) },
  phases: [phase("deficit", "Perte de gras", -45, 10), phase("maintenance", "Maintien", 11, 120)],
  objectives: [], today, weights: [], competitionDate: null, perspective: "self", ...more,
});

test("la phase en cours, sa semaine, et celle d'après", () => {
  const p = run({});
  assert.equal(p.status, "active");
  assert.deepEqual([p.phase?.label, p.phase?.week, p.phase?.weeks], ["Perte de gras", 7, 8]);
  assert.deepEqual(p.next, { label: "Maintien", startDate: addDaysIso(today, 11) });
  assert.equal(run({ today: addDaysIso(today, -60) }).status, "before");
  assert.equal(run({ today: addDaysIso(today, 200) }).status, "after");
});

test("le poids se dit en une phrase, sans pourcentage", () => {
  assert.deepEqual(run({ weights: weights(35, -0.52) }).weight, { text: "Tu perds {kg} kg par semaine, c'est le bon rythme.", kg: "0,5" });
  assert.match(run({ weights: weights(35, -1.2) }).weight!.text, /un peu rapide/);
  assert.match(run({ weights: weights(35, -0.15) }).weight!.text, /plus lent que prévu/);
  // Le poids monte pendant une perte de gras : on le dit, sans dire « raté ».
  assert.equal(run({ weights: weights(35, 0.4) }).weight!.text, "Tu prends {kg} kg par semaine.");
  assert.equal(run({ weights: weights(35, 0) }).weight!.text, "Ton poids est stable.");
  assert.equal(run({ weights: weights(35, -0.52), perspective: "coach" }).weight!.text, "-{kg} kg par semaine, c'est le bon rythme.");
});

test("trop peu de pesées : rien d'affirmé", () => {
  assert.equal(run({ weights: weights(6, -0.5) }).weight, null);
  assert.equal(run({}).weight, null);
});

test("une phase d'une semaine suit la vitesse de celle d'avant", () => {
  const p = run({ phases: [phase("deficit", "Perte de gras", -45, -3), phase("deload", "Deload", -2, 4)], weights: weights(35, -0.52) });
  assert.match(p.weight!.text, /bon rythme/);
});

test("compétition : l'objectif, sinon la phase, sinon le profil", () => {
  const day = addDaysIso(today, 40);
  assert.deepEqual(run({ objectives: [{ type: "competition", label: "Mon premier concours", target_date: day, is_achieved: false }] }).competition, { label: "Mon premier concours", days: 40 });
  assert.deepEqual(run({ competitionDate: day }).competition, { label: "Compétition", days: 40 });
  assert.equal(run({}).competition, null);
});

test("chaque phrase existe en anglais", () => {
  for (const s of WEIGHT_SENTENCES) assert.ok((EN as Record<string, string>)[s], s);
});
