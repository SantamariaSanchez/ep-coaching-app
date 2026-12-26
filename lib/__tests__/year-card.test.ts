import { test } from "node:test";
import assert from "node:assert/strict";
import { yearCard, yearCardFacts, yearToShow, type YearSession } from "../year-card";

const S = (session_date: string, ...sets: [string, number | null, number | null][]): YearSession => ({
  session_date,
  sets: sets.map(([exercise_name, weight_kg, reps_actual]) => ({ exercise_name, weight_kg, reps_actual })),
});

test("la carte se montre autour du nouvel an, avec la bonne année", () => {
  assert.equal(yearToShow("2026-12-14"), null);
  assert.equal(yearToShow("2026-12-15"), 2026);
  assert.equal(yearToShow("2027-01-15"), 2026);
  assert.equal(yearToShow("2027-01-16"), null);
});

test("ses séances, ses kilos, sa charge qui monte, son exercice le plus fait", () => {
  const card = yearCard(2026, [
    S("2025-12-30", ["Hip thrust", 10, 10]),
    S("2026-02-03", ["Hip thrust", 20, 10], ["Presse à cuisses", 60, 10]),
    S("2026-06-03", ["hip thrust ", 40, 10], ["Presse à cuisses", 60, 10]),
    S("2026-11-03", ["Presse à cuisses", 60, 10], ["Hip thrust", 100, null]),
    S("2026-12-03", ["Presse à cuisses", 50, 10], ["Hip thrust", 40, 10]),
  ]);
  assert.deepEqual(card, {
    year: 2026,
    sessions: 4,
    kilos: 3300,
    lift: { name: "Hip thrust", from: 20, to: 40 },
    favorite: { name: "Presse à cuisses", times: 4 },
  });
  assert.deepEqual(yearCardFacts(card!), [
    { big: "4", small: "séances notées" },
    { big: "3,3 tonnes", small: "soulevées" },
    { big: "De 20 à 40 kg", small: "Hip thrust" },
    { big: "4 fois", small: "Presse à cuisses" },
  ]);
});

test("trop peu de séances : pas de carte, donc jamais une petite année à montrer", () => {
  assert.equal(yearCard(2026, [S("2026-12-01", ["Squat", 20, 10]), S("2026-12-08", ["Squat", 20, 10])]), null);
});

test("au poids du corps, la carte ne parle ni de kilos ni d'un 0", () => {
  const card = yearCard(2026, ["01", "02", "03"].map((m) => S(`2026-${m}-04`, ["Pompes", null, 8])));
  assert.deepEqual(yearCardFacts(card!), [{ big: "3", small: "séances notées" }, { big: "3 fois", small: "Pompes" }]);
  assert.doesNotMatch(JSON.stringify(yearCardFacts(card!)), /"0/);
});

test("une autre machine ou un record sans lendemain n'est pas une progression", () => {
  const card = yearCard(2026, [
    S("2026-09-17", ["Élévations latérales", 12.5, 6], ["Tirage", 35, 6], ["Pec deck", 30, 8]),
    S("2026-10-26", ["Élévations latérales", 32.5, 6], ["Tirage", 70, 8], ["Pec deck", 40, 6]),
    S("2026-11-21", ["Élévations latérales", 55, 9], ["Tirage", 35, 7], ["Pec deck", 40, 7]),
  ]);
  assert.deepEqual(card?.lift, { name: "Pec deck", from: 30, to: 40 });
});
