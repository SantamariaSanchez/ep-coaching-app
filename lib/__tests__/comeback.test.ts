import { test } from "node:test";
import assert from "node:assert/strict";
import { breakLength, comebackFor, comebackLoad, daysBetween } from "../comeback";
import { COACHING_KNOWLEDGE_PROMPT, COMEBACK_RULES } from "../coaching-knowledge";
import { MEMBER_QUESTIONS } from "../member-questions";
import { suggestSet } from "../set-targets";
import { buildMovementPreps } from "../warmup-data";

const set = (weight: number, reps = "10", rir: number | null = 2) => ({ weight, reps, rir });
const range = { min: 8, max: 12 };

test("2 semaines sans l'exercice : rien ne change", () => {
  assert.equal(daysBetween("2026-12-11", "2026-12-25"), 14);
  assert.equal(comebackFor([{ date: "2026-12-11", sets: [set(60)] }], "2026-12-25"), null);
  assert.equal(comebackFor([], "2026-12-25"), null);
});

test("un mois ou 3 mois sans l'exercice : on repart plus léger", () => {
  const month = comebackFor([{ date: "2026-11-25", sets: [set(60)] }], "2026-12-25")!;
  assert.equal(month.pct, 90);
  assert.equal(month.daysAway, 30);
  assert.equal(comebackFor([{ date: "2026-09-01", sets: [set(60)] }], "2026-12-25")!.pct, 80);
  const s = suggestSet({ range, prev: set(60, "12"), targetRir: 2, comeback: { ...month, before: set(60, "12") } })!;
  assert.deepEqual([s.weightKg, s.reps], [52.5, 12]);
  // Sans la pause, la même série aurait fait monter la charge.
  assert.equal(suggestSet({ range, prev: set(60, "12"), targetRir: 2 })!.weightKg, 62.5);
});

test("les 2 séances suivantes remontent, et seulement si ça s'est bien passé", () => {
  const second = comebackFor([{ date: "2026-12-22", sets: [set(52.5)] }, { date: "2026-11-20", sets: [set(60)] }], "2026-12-25")!;
  assert.deepEqual([second.pct, second.daysAway], [95, null]);
  assert.equal(suggestSet({ range, prev: set(52.5), targetRir: 2, comeback: { ...second, before: set(60) } })!.weightKg, 55);
  // Série ratée ou poussée jusqu'au bout : même charge, on ne remonte pas.
  assert.equal(suggestSet({ range, prev: set(52.5, "6", 1), targetRir: 2, comeback: { ...second, before: set(60) } })!.weightKg, 52.5);
  assert.equal(suggestSet({ range, prev: set(52.5, "10", 0), targetRir: 2, comeback: { ...second, before: set(60) } })!.weightKg, 52.5);
  const third = comebackFor([{ date: "2026-12-24", sets: [set(55)] }, { date: "2026-12-22", sets: [set(52.5)] }, { date: "2026-11-20", sets: [set(60)] }], "2026-12-25")!;
  assert.equal(third.pct, 100);
  assert.equal(suggestSet({ range, prev: set(55), targetRir: 2, comeback: { ...third, before: set(60) } })!.weightKg, 60);
  // 3 séances depuis la pause : la progression habituelle a repris.
  assert.equal(comebackFor([{ date: "2026-12-24", sets: [set(60)] }, { date: "2026-12-22", sets: [set(55)] }, { date: "2026-12-20", sets: [set(52.5)] }, { date: "2026-11-20", sets: [set(60)] }], "2026-12-25"), null);
});

test("machine assistée : enlever du poids rendrait l'exercice plus dur", () => {
  assert.equal(comebackFor([{ date: "2026-09-01", sets: [set(40)] }], "2026-12-25", "tractions assistées"), null);
});

test("charges qui existent en salle, jamais 0", () => {
  assert.equal(comebackLoad(60, 90), 52.5);
  assert.equal(comebackLoad(14, 90), 12);
  assert.equal(comebackLoad(6, 80), 4.5);
  assert.equal(comebackLoad(0.5, 80), 0.5);
  assert.equal(comebackLoad(37.5, 100), 37.5);
});

test("la durée se dit simplement", () => {
  assert.deepEqual(breakLength(30), { count: 4, unit: "semaines" });
  assert.deepEqual(breakLength(84), { count: 3, unit: "mois" });
  assert.deepEqual(breakLength(200), { count: 6, unit: "mois" });
});

test("l'échauffement monte vers la charge allégée", () => {
  const sets = { presse: [set(100)] };
  const usual = buildMovementPreps([{ name: "Presse", position: 0 }], {}, sets)[0].ramps.at(-1)!.weightKg;
  const back = buildMovementPreps([{ name: "Presse", position: 0 }], {}, sets, { presse: { pct: 80, daysAway: 100, before: sets.presse } })[0].ramps.at(-1)!.weightKg;
  assert.equal(usual, 85);
  assert.equal(back, 67.5);
});

test("la réponse donnée aux membres dit la même durée que la règle", () => {
  const a = MEMBER_QUESTIONS.find((q) => q.id === "semaine-ratee")!.a;
  assert.ok(a.includes(`${COMEBACK_RULES.steps.at(-1)!.afterDays / 7} semaines sans un exercice`));
  assert.ok(COACHING_KNOWLEDGE_PROMPT.includes("90 % de l'ancienne charge après 3 semaines"));
});
