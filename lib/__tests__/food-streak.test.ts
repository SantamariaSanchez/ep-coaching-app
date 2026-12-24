import test from "node:test";
import assert from "node:assert/strict";
import { earnedBadges, foodFlame, nextBadge } from "../food-streak";

// Jeudi 24 décembre 2026.
const T = "2026-12-24";
const day = (n: number) => { const d = new Date(`${T}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const last = (n: number, from = 0) => Array.from({ length: n }, (_, i) => day(i + from));

test("compte les jours notés d'affilée", () => {
  assert.equal(foodFlame(last(4), T).current, 4);
  assert.equal(foodFlame([], T).current, 0);
});

test("aujourd'hui pas encore noté n'éteint pas la flamme", () => {
  const f = foodFlame(last(3, 1), T);
  assert.equal(f.current, 3);
  assert.equal(f.today, false);
});

test("un joker gagné sauve un seul jour oublié", () => {
  const f = foodFlame([...last(2), ...last(6, 3)], T);
  assert.equal(f.current, 8);
  assert.equal(f.week.find((d) => d.date === day(2))?.state, "joker");
  assert.equal(foodFlame([...last(2), ...last(6, 4)], T).current, 2);
});

test("sans joker, la série repart mais le badge reste", () => {
  const f = foodFlame([day(0), ...last(8, 10)], T);
  assert.equal(f.current, 1);
  assert.equal(f.best, 8);
  assert.deepEqual(earnedBadges(f.best).map((b) => b.days), [3, 7]);
  assert.equal(nextBadge(f.current)?.days, 3);
});

test("la semaine va du lundi au dimanche, les jours futurs à venir", () => {
  const w = foodFlame([T], T).week;
  assert.equal(w[0].date, "2026-12-21");
  assert.deepEqual(w.map((d) => d.state), ["vide", "vide", "vide", "fait", "avenir", "avenir", "avenir"]);
});
