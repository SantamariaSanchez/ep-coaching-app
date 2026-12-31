import assert from "node:assert/strict";
import test from "node:test";
import { skippedExercise } from "@/lib/skipped-exercise";

const ex = (...names: string[]) => names.map((name) => ({ name }));
const days = [
  { day_label: "Jambes", exercises: ex("Presse à cuisses", "Leg curl assis", "Hip thrust") },
  { day_label: "Haut", exercises: ex("Tirage vertical", "Curl") },
];
const legs = (...names: string[]) => ({ day_label: "Jambes", names });

test("passé 3 fois de suite : c'est celui-là", () => {
  assert.equal(skippedExercise(days, [legs("Presse à cuisses", "Hip thrust"), legs("Hip thrust", "Presse à cuisses"), legs("presse à cuisses ", "Hip thrust")]), "Leg curl assis");
});

test("2 fois, ou fait la dernière fois : on ne dit rien", () => {
  const skip = legs("Presse à cuisses", "Hip thrust");
  assert.equal(skippedExercise(days, [skip, skip]), null);
  assert.equal(skippedExercise(days, [legs("Presse à cuisses", "Leg curl assis", "Hip thrust"), skip, skip, skip]), null);
});

test("remplacé, séance vide ou autre jour : ça ne compte pas", () => {
  const skip = legs("Presse à cuisses", "Hip thrust");
  assert.equal(skippedExercise(days, [skip, skip, legs("Presse à cuisses", "Leg curl allongé", "Hip thrust")]), null);
  assert.equal(skippedExercise(days, [skip, skip, legs()]), null);
  assert.equal(skippedExercise(days, [skip, skip, { day_label: "Haut", names: ["Tirage vertical"] }, { day_label: null, names: ["Presse à cuisses"] }]), null);
});

test("prévu 2 jours : il faut l'avoir passé partout", () => {
  const both = [{ day_label: "A", exercises: ex("Presse à cuisses", "Curl") }, { day_label: "B", exercises: ex("Hip thrust", "Curl") }];
  const a = { day_label: "A", names: ["Presse à cuisses"] };
  assert.equal(skippedExercise(both, [a, { day_label: "B", names: ["Hip thrust", "Curl"] }, a, a]), null);
  assert.equal(skippedExercise(both, [a, { day_label: "B", names: ["Hip thrust"] }, a]), "Curl");
});
