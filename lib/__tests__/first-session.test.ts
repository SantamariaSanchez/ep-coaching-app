import assert from "node:assert/strict";
import { test } from "node:test";
import { WEEK_COUNTS, WEEK_PLACES, firstProgramDays, sampleSessions, sampleWeeks, sessionLines } from "@/lib/first-session";
import { withCatalogue } from "@/utils/exercise-library";

const library = withCatalogue([], new Set(["catalogue"]));

test("avant le compte, on voit une vraie séance, en salle et chez soi", () => {
  const { salle, maison } = sampleSessions();
  assert.ok(salle.length >= 3 && maison.length >= 3);
  for (const l of [...salle, ...maison]) assert.ok(l.name && l.how && Number(l.sets) > 0 && l.reps, l.name);
  assert.ok(!salle.some((l) => /sans charge|sac à dos|au sol/i.test(l.name)), "en salle, pas d'exercice au poids du corps");
});

test("la séance montrée à la fin des questions est celle du programme enregistré", () => {
  const a = { annees: "jamais", seances: "3", duree: "45", lieu: "salle" };
  const days = firstProgramDays(a, library);
  assert.equal(days.length, 3);
  assert.deepEqual(sessionLines(days[0]).map((l) => l.name), days[0].exercises.map((e) => e.name));
  assert.deepEqual(sessionLines(undefined), []);
});

test("sur l'accueil, chaque choix donne une vraie semaine", () => {
  const weeks = sampleWeeks();
  for (const place of WEEK_PLACES) for (const n of WEEK_COUNTS) {
    const w = weeks[`${place}-${n}`];
    assert.equal(w.length, Number(n), `${place} ${n}`);
    for (const d of w) { assert.ok(d.day); assert.ok(d.lines.length >= 3); for (const [name, dose] of d.lines) assert.match(dose, /^\d+ × \d+(-\d+)?$/, name); }
  }
});
