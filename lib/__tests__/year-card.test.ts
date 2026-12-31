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

test("ses séances, puis ce qu'elle fait maintenant et pas au début", () => {
  const card = yearCard(2026, [
    S("2025-12-30", ["Hip thrust", 10, 10]),
    S("2026-02-03", ["Hip thrust", 20, 10], ["Presse à cuisses", 60, 8], ["Rowing", 30, 10]),
    S("2026-06-03", ["hip thrust ", 40, 10], ["Presse à cuisses", 60, 10], ["Rowing", 40, 10]),
    S("2026-11-03", ["Presse à cuisses", 60, 10], ["Hip thrust", 100, null]),
    S("2026-12-03", ["Presse à cuisses", 60, 12], ["Hip thrust", 40, 9], ["Rowing", 30, 11]),
  ]);
  assert.deepEqual(yearCardFacts(card!), [
    { big: "4", small: "séances notées" },
    { big: "+ 20 kg", small: "Hip thrust, de 20 à 40 kg" },
    { big: "+ 4 répétitions", small: "Presse à cuisses, toujours à 60 kg" },
  ]);
});

test("jamais de total de kilos soulevés", () => {
  const card = yearCard(2026, ["01", "02", "03"].map((m) => S(`2026-${m}-04`, ["Presse", 100, 10], ["Presse", 100, 10])));
  assert.deepEqual(yearCardFacts(card!), [{ big: "3", small: "séances notées" }, { big: "3 fois", small: "Presse" }]);
});

test("trop peu de séances : pas de carte, donc jamais une petite année à montrer", () => {
  assert.equal(yearCard(2026, [S("2026-12-01", ["Squat", 20, 10]), S("2026-12-08", ["Squat", 20, 10])]), null);
});

test("au poids du corps, ce sont les répétitions qui montent", () => {
  const reps = [6, 9, 12];
  const card = yearCard(2026, reps.map((r, i) => S(`2026-0${i + 1}-04`, ["Pompes", null, r])));
  assert.deepEqual(yearCardFacts(card!), [{ big: "3", small: "séances notées" }, { big: "+ 6 répétitions", small: "Pompes" }]);
});

test("une autre machine, un record sans lendemain ou plus lourd mais 2 fois moins n'est pas une progression", () => {
  const card = yearCard(2026, [
    S("2026-09-17", ["Élévations latérales", 12.5, 6], ["Tirage", 35, 6], ["Pec deck", 30, 8], ["Curl", 10, 12]),
    S("2026-10-26", ["Élévations latérales", 32.5, 6], ["Tirage", 70, 8], ["Pec deck", 40, 6], ["Curl", 10, 12]),
    S("2026-11-21", ["Élévations latérales", 55, 9], ["Tirage", 35, 7], ["Pec deck", 40, 7], ["Curl", 11, 5]),
  ]);
  assert.deepEqual(card?.progress.map((p) => p.name), ["Pec deck"]);
});
