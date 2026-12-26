import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("la semaine montre ce qui est fait, jamais une note", () => {
  const src = read("components/ui/WeeklyReview.tsx");
  assert.doesNotMatch(src, /sessionsPlanned|daysElapsed|avgHabit/);
  assert.doesNotMatch(src, /<small> %<\/small>/);
});

test("relation difficile avec la nourriture : « Ma semaine » n'affiche ni poids ni repas comptés", () => {
  const src = read("lib/semaine-page.tsx");
  assert.match(src, /quiet = eatingSafetyLevel\(eating\) === "stop"/);
  assert.match(src, /nutrition: !quiet && /);
  assert.match(src, /poids: !quiet && /);
});
